import { describe, it, expect } from 'vitest';
import { validateImagePart, extractJson, aiErrorResponse, MAX_IMAGE_BASE64_CHARS } from '../server/http.js';

describe('validateImagePart', () => {
  it('aceita jpeg/png/webp e normaliza image/jpg', () => {
    expect(validateImagePart({ mimeType: 'image/jpg', data: 'QUJD' })).toEqual({ mimeType: 'image/jpeg', data: 'QUJD' });
  });
  it('recusa formato, base64 inválido e tamanho excessivo', () => {
    expect(validateImagePart({ mimeType: 'application/pdf', data: 'QUJD' }).error).toBeTruthy();
    expect(validateImagePart({ mimeType: 'image/png', data: 'a$b' }).error).toBeTruthy();
    expect(validateImagePart({ mimeType: 'image/png', data: 'A'.repeat(MAX_IMAGE_BASE64_CHARS + 1) }).status).toBe(413);
    expect(validateImagePart(null).error).toBeTruthy();
  });
});

describe('extractJson', () => {
  it('lê JSON puro, em bloco de código ou cercado de texto', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
    expect(extractJson('```json\n{"a":2}\n```')).toEqual({ a: 2 });
    expect(extractJson('Claro! {"a":3} espero ter ajudado')).toEqual({ a: 3 });
    expect(extractJson('nada aqui')).toBeNull();
  });
});

describe('aiErrorResponse', () => {
  it('não vaza mensagem técnica para o cliente', () => {
    expect(aiErrorResponse({ status: 400, message: 'API key invalid' }, 'Falha')).toEqual({ status: 502, error: 'Falha' });
  });
  it('mapeia indisponibilidade temporária para 503', () => {
    expect(aiErrorResponse({ code: 'AI_TEMPORARILY_UNAVAILABLE', publicMessage: 'Tente de novo' }, 'x')).toEqual({ status: 503, error: 'Tente de novo' });
  });
});
