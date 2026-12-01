import { generateGemini } from '../server/gemini-rest.js';
import { send, authenticate, consumeAiQuota, extractJson, aiErrorResponse, validateImagePart } from '../server/http.js';

// Limites de tamanho das entradas enviadas ao prompt.
const MAX_SEARCH_CHARS = 200;
const MAX_PARSE_CHARS = 1_000;
const MAX_WORKOUT_CHARS = 8_000;
const MAX_SUMMARY_CHARS = 1_500;

const clamp = (value, min, max, fallback = null) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const integer = (value, min, max, fallback = null) => {
  const n = clamp(value, min, max, fallback);
  return n == null ? fallback : Math.round(n);
};
const round1 = (value) => Math.round(Number(value) * 10) / 10;
const confidence = (value) => ['high', 'medium', 'low'].includes(value) ? value : 'medium';

function nutritionRules() {
  return `Contexto: alimentação no Brasil. Use referências plausíveis compatíveis com TBCA/TACO. Diferencie cru, cozido, grelhado, assado, frito e empanado quando isso alterar valores. Preserve gramas/ml explícitos. Para unidades caseiras, converta para massa plausível e marque quantityEstimated=true. Não invente óleo, manteiga, molhos ou ingredientes não mencionados. Para marcas/suplementos sem rótulo exato, use estimativa típica e confiança menor. Nomes em pt-BR.`;
}

function promptSearch(query) {
  return `Você é um assistente nutricional brasileiro. ${nutritionRules()}\nRetorne SOMENTE JSON válido no formato {"items":[{"name":string,"kcalPer100g":number,"proteinPer100g":number,"carbsPer100g":number,"fatPer100g":number,"portion_suggestion_g":number,"confidence":"high"|"medium"|"low"}]}. Máximo 3 itens. Busca: ${JSON.stringify(query)}`;
}

function promptParse(query, meal) {
  return `Você transforma uma descrição de refeição em alimentos estruturados. ${nutritionRules()}\nRetorne SOMENTE JSON válido no formato {"items":[{"name":string,"grams":number,"kcalPer100g":number,"proteinPer100g":number,"carbsPer100g":number,"fatPer100g":number,"meal":"breakfast"|"lunch"|"dinner"|"snack","quantityEstimated":boolean,"confidence":"high"|"medium"|"low"}]}. Separe alimentos quando possível. Não calcule kcal total; forneça kcalPer100g e grams. Refeição padrão: ${meal}. Descrição: ${JSON.stringify(query)}`;
}

function promptInsight(payload) {
  const p = payload || {};
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(p.day)) ? p.day : 'hoje';
  const kcalConsumed = integer(p.kcalConsumed, 0, 20_000, 0);
  const kcalGoal = integer(p.kcalGoal, 0, 10_000, 0);
  const waterConsumed = integer(p.waterConsumed, 0, 20_000, 0);
  const waterGoal = integer(p.waterGoal, 0, 10_000, 0);
  const mealSummary = String(p.mealSummary || '').trim().slice(0, MAX_SUMMARY_CHARS);
  return `Gere um insight nutricional curto, útil e não alarmista em pt-BR. Retorne SOMENTE JSON válido {"title":string,"body":string}. Não faça diagnóstico médico. Dia: ${day}. Calorias: ${kcalConsumed}/${kcalGoal}. Água: ${waterConsumed}/${waterGoal} ml. Refeições: ${mealSummary || 'sem registros'}.`;
}

function promptWorkout(text) {
  return `Você organiza fichas de treino de academia. Leia o treino abaixo (texto ou imagem) e devolva SOMENTE JSON válido, sem markdown, neste formato:
{"days":{"monday":{"name":"PUSH","restSeconds":90,"exercises":[{"name":"Supino inclinado máquina","notes":"","sets":3,"reps":"8-12","kg":""}]},"tuesday":{...},"wednesday":{...},"thursday":{...},"friday":{...},"saturday":{...},"sunday":{...}}}
Regras:
- Segunda=monday, Terça=tuesday, Quarta=wednesday, Quinta=thursday, Sexta=friday, Sábado=saturday, Domingo=sunday. Se o treino usar letras (A, B, C...) em vez de dias, distribua a partir de segunda.
- "name" do dia: o rótulo escrito (ex.: PUSH, Pernas). Dia de descanso ou ausente: {"name":"","restSeconds":90,"exercises":[]}.
- Em "3 x 8-12": sets=3 (número de séries) e reps="8-12" (texto). Sem indicação, sets=3 e reps="".
- Texto entre parênteses vai para "notes"; tire do "name". Copie o nome do exercício como está escrito, em pt-BR.
- Não invente, não junte e não pule exercícios. Mantenha a ordem.
Treino:
${text}`;
}

function shapeSearch(parsed) {
  if (!Array.isArray(parsed?.items)) return [];
  return parsed.items.map((item) => {
    const name = String(item?.name || '').trim().slice(0, 120);
    const kcalPer100g = integer(item?.kcalPer100g, 0, 900);
    if (!name || kcalPer100g == null) return null;
    return {
      name,
      kcalPer100g,
      portionSuggestionG: integer(item?.portion_suggestion_g, 1, 2000),
      proteinPer100g: round1(clamp(item?.proteinPer100g, 0, 100, 0)),
      carbsPer100g: round1(clamp(item?.carbsPer100g, 0, 100, 0)),
      fatPer100g: round1(clamp(item?.fatPer100g, 0, 100, 0)),
      confidence: confidence(item?.confidence),
    };
  }).filter(Boolean).slice(0, 3);
}

function shapeParse(parsed, defaultMeal) {
  if (!Array.isArray(parsed?.items)) return [];
  const meals = new Set(['breakfast', 'lunch', 'dinner', 'snack']);
  return parsed.items.map((item) => {
    const name = String(item?.name || '').trim().slice(0, 120);
    const grams = integer(item?.grams, 1, 3000);
    const kcalPer100g = clamp(item?.kcalPer100g, 0, 900);
    const meal = meals.has(item?.meal) ? item.meal : defaultMeal;
    if (!name || grams == null || kcalPer100g == null) return null;
    const proteinPer100g = round1(clamp(item?.proteinPer100g, 0, 100, 0));
    const carbsPer100g = round1(clamp(item?.carbsPer100g, 0, 100, 0));
    const fatPer100g = round1(clamp(item?.fatPer100g, 0, 100, 0));
    return {
      name,
      grams,
      kcal: Math.round((grams * kcalPer100g) / 100),
      meal,
      kcalPer100g: Math.round(kcalPer100g),
      proteinPer100g,
      carbsPer100g,
      fatPer100g,
      protein: round1((grams * proteinPer100g) / 100),
      carbs: round1((grams * carbsPer100g) / 100),
      fat: round1((grams * fatPer100g) / 100),
      quantityEstimated: Boolean(item?.quantityEstimated),
      confidence: confidence(item?.confidence),
    };
  }).filter(Boolean).slice(0, 10);
}

function shapeInsight(parsed) {
  const title = String(parsed?.title || '').trim().slice(0, 70);
  const body = String(parsed?.body || '').trim().slice(0, 500);
  return title && body ? { title, body } : null;
}

// Aceita "sets": 3 + "reps": "8-12" (formato atual) ou uma lista de séries (formato antigo).
function shapeSets(exercise) {
  const text = (value) => String(value ?? '').trim().slice(0, 30);
  if (Array.isArray(exercise?.sets)) return exercise.sets.slice(0, 12).map((set) => ({ kg: text(set?.kg), reps: text(set?.reps), done: false }));
  const count = Math.min(12, Math.max(1, Math.round(Number(exercise?.sets)) || 3));
  return Array.from({ length: count }, () => ({ kg: text(exercise?.kg), reps: text(exercise?.reps), done: false }));
}

function shapeWorkout(parsed) {
  const keys = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  if (!parsed?.days || typeof parsed.days !== 'object') return null;
  const days = {};
  for (const key of keys) {
    const day = parsed.days[key] || {};
    days[key] = {
      name: String(day?.name || '').trim().slice(0, 80),
      restSeconds: [45, 60, 90, 120, 180].includes(Number(day?.restSeconds)) ? Number(day.restSeconds) : 90,
      exercises: Array.isArray(day?.exercises) ? day.exercises.slice(0, 40).map((exercise) => ({
        name: String(exercise?.name || '').trim().slice(0, 120),
        muscle: String(exercise?.muscle || 'Geral').trim().slice(0, 60),
        equipment: String(exercise?.equipment || 'Diversos').trim().slice(0, 80),
        notes: String(exercise?.notes || '').trim().slice(0, 400),
        sets: shapeSets(exercise),
      })).filter((exercise) => exercise.name) : [],
    };
  }
  return days;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'Método não permitido' });

  const auth = await authenticate(req);
  if (auth.error) return send(res, auth.status, { ok: false, error: auth.error });

  const intent = String(req.body?.intent || '').trim();
  if (!['search', 'parse', 'insight', 'workout_import'].includes(intent)) return send(res, 400, { ok: false, error: 'Intent inválido' });

  let prompt;
  let defaultMeal = 'snack';
  let parts = null;

  if (intent === 'search') {
    const query = String(req.body?.q || '').trim();
    if (query.length < 2) return send(res, 400, { ok: false, error: 'Busca muito curta' });
    if (query.length > MAX_SEARCH_CHARS) return send(res, 400, { ok: false, error: 'Busca muito longa' });
    prompt = promptSearch(query);
  } else if (intent === 'parse') {
    const query = String(req.body?.q || '').trim();
    if (query.length < 3) return send(res, 400, { ok: false, error: 'Descrição muito curta' });
    if (query.length > MAX_PARSE_CHARS) return send(res, 400, { ok: false, error: `Descrição muito longa (máx. ${MAX_PARSE_CHARS} caracteres)` });
    defaultMeal = ['breakfast', 'lunch', 'dinner', 'snack'].includes(req.body?.meal) ? req.body.meal : 'snack';
    prompt = promptParse(query, defaultMeal);
  } else if (intent === 'insight') {
    prompt = promptInsight(req.body?.payload);
  } else {
    const text = String(req.body?.text || '').trim();
    const rawImage = req.body?.image;
    if (!text && !rawImage) return send(res, 400, { ok: false, error: 'Envie texto ou imagem do treino' });
    if (text.length > MAX_WORKOUT_CHARS) return send(res, 400, { ok: false, error: `Treino muito longo (máx. ${MAX_WORKOUT_CHARS} caracteres)` });
    prompt = promptWorkout(text || 'O treino está na imagem enviada.');
    parts = [{ text: prompt }];
    if (rawImage) {
      const image = validateImagePart(rawImage);
      if (image.error) return send(res, image.status || 400, { ok: false, error: image.error });
      parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
    }
  }

  const blocked = await consumeAiQuota(auth, { burstKey: intent, burstMax: 30 });
  if (blocked) return send(res, blocked.status, { ok: false, error: blocked.error });

  try {
    const result = await generateGemini({ parts: parts || [{ text: prompt }], timeoutMs: 25_000, temperature: 0.1 });
    const parsed = extractJson(result.text);
    if (!parsed) return send(res, 502, { ok: false, error: 'A IA respondeu em um formato inválido' });

    let data;
    if (intent === 'search') data = shapeSearch(parsed);
    else if (intent === 'parse') data = shapeParse(parsed, defaultMeal);
    else if (intent === 'insight') data = shapeInsight(parsed);
    else data = shapeWorkout(parsed);

    if ((intent === 'search' || intent === 'parse') && !data.length) return send(res, 502, { ok: false, error: 'A IA não identificou alimentos válidos' });
    if (intent === 'insight' && !data) return send(res, 502, { ok: false, error: 'A IA não gerou um insight válido' });
    if (intent === 'workout_import' && !data) return send(res, 502, { ok: false, error: 'Não consegui identificar um treino válido' });

    return send(res, 200, { ok: true, data, model: result.model });
  } catch (error) {
    const { status, error: message } = aiErrorResponse(error, 'Falha na IA. Tente novamente.');
    console.error(`[gemini] intent=${intent} user=${auth.user.id} status=${status} ${error?.message || ''}`);
    return send(res, status, { ok: false, error: message });
  }
}
