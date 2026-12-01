import { generateGemini } from '../server/gemini-rest.js';
import { send, authenticate, consumeAiQuota, extractJson, aiErrorResponse, validateImagePart } from '../server/http.js';

function number(value, min, max, fallback = null) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

function shapeItems(parsed, defaultMeal) {
  if (!Array.isArray(parsed?.items)) return [];
  const meals = new Set(['breakfast', 'lunch', 'dinner', 'snack']);
  return parsed.items.map((item) => {
    const name = String(item?.name || '').trim().slice(0, 120);
    const grams = Math.round(number(item?.grams, 1, 2500, 0));
    const kcalPer100g = number(item?.kcalPer100g, 0, 900, null);
    const proteinPer100g = number(item?.proteinPer100g, 0, 100, 0);
    const carbsPer100g = number(item?.carbsPer100g, 0, 100, 0);
    const fatPer100g = number(item?.fatPer100g, 0, 100, 0);
    if (!name || !grams || kcalPer100g == null) return null;
    const meal = meals.has(item?.meal) ? item.meal : defaultMeal;
    return {
      name,
      grams,
      kcal: Math.round((grams * kcalPer100g) / 100),
      protein: Math.round((grams * proteinPer100g) / 10) / 10,
      carbs: Math.round((grams * carbsPer100g) / 10) / 10,
      fat: Math.round((grams * fatPer100g) / 10) / 10,
      confidence: Math.round(number(item?.confidence, 0, 100, 50)),
      meal,
    };
  }).filter(Boolean).slice(0, 10);
}

function promptFor(meal) {
  return `Analise a foto como assistente nutricional brasileiro. Identifique SOMENTE alimentos visíveis. Retorne SOMENTE JSON válido no formato {"items":[{"name":string,"grams":number,"kcalPer100g":number,"proteinPer100g":number,"carbsPer100g":number,"fatPer100g":number,"confidence":number,"meal":"breakfast"|"lunch"|"dinner"|"snack"}]}. Regras: nomes em pt-BR; máximo 10 itens; não invente marca, variedade ou ingredientes escondidos; não presuma óleo/manteiga invisível; estime grams pela porção aparente; use valores por 100 g plausíveis e compatíveis com alimentos brasileiros; confidence entre 0 e 100; use ${meal} quando a refeição não puder ser inferida.`;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'Método não permitido' });

  const auth = await authenticate(req);
  if (auth.error) return send(res, auth.status, { ok: false, error: auth.error });

  const meal = String(req.body?.meal || 'snack');
  if (!['breakfast', 'lunch', 'dinner', 'snack'].includes(meal)) return send(res, 400, { ok: false, error: 'Refeição inválida' });

  const dataUrl = req.body?.image;
  const match = typeof dataUrl === 'string' && dataUrl.match(/^data:(image\/[a-z]+);base64,(.+)$/i);
  if (!match) return send(res, 400, { ok: false, error: 'Imagem inválida' });
  const image = validateImagePart({ mimeType: match[1], data: match[2] });
  if (image.error) return send(res, image.status || 400, { ok: false, error: image.error });

  const blocked = await consumeAiQuota(auth, { burstKey: 'food-image', burstMax: 10 });
  if (blocked) return send(res, blocked.status, { ok: false, error: blocked.error });

  try {
    const result = await generateGemini({
      parts: [
        { text: promptFor(meal) },
        { inlineData: { mimeType: image.mimeType, data: image.data } },
      ],
      timeoutMs: 30_000,
      temperature: 0.1,
    });
    const parsed = extractJson(result.text);
    const items = shapeItems(parsed, meal);
    if (!items.length) return send(res, 502, { ok: false, error: 'Não consegui identificar alimentos visíveis na imagem' });
    return send(res, 200, { ok: true, data: items, model: result.model });
  } catch (error) {
    const { status, error: message } = aiErrorResponse(error, 'Falha ao analisar a imagem. Tente novamente.');
    console.error(`[food-image] user=${auth.user.id} status=${status} ${error?.message || ''}`);
    return send(res, status, { ok: false, error: message });
  }
}
