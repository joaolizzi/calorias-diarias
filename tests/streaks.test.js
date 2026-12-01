import { describe, it, expect } from 'vitest';
import { computeStreak, isKcalOnTarget, isWaterOnTarget, kcalDayState, totalsByDay } from '../src/lib/streaks.js';

const days = ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01'];

describe('computeStreak', () => {
  it('não zera enquanto hoje está em andamento', () => {
    const hits = { '2026-11-28': true, '2026-11-29': true, '2026-11-30': true };
    expect(computeStreak(days, (d) => hits[d])).toEqual({ count: 3, todayDone: false });
  });

  it('soma hoje quando já bateu a meta', () => {
    expect(computeStreak(days, () => true)).toEqual({ count: 4, todayDone: true });
  });

  it('para no primeiro dia que falhou', () => {
    expect(computeStreak(days, (d) => d !== '2026-11-29')).toEqual({ count: 2, todayDone: true });
  });

  it('lista vazia', () => {
    expect(computeStreak([], () => true)).toEqual({ count: 0, todayDone: false });
  });
});

describe('meta de calorias por objetivo', () => {
  it('perder peso: passar da meta não conta', () => {
    expect(isKcalOnTarget(2400, 2000, 'lose')).toBe(false);
    expect(isKcalOnTarget(1900, 2000, 'lose')).toBe(true);
  });

  it('ganhar massa: ficar muito abaixo não conta', () => {
    expect(isKcalOnTarget(1700, 2000, 'gain')).toBe(false);
    expect(isKcalOnTarget(2300, 2000, 'gain')).toBe(true);
  });

  it('dia sem registro nunca conta', () => {
    expect(isKcalOnTarget(0, 2000, 'maintain')).toBe(false);
    expect(kcalDayState(0, 2000, 'maintain')).toBe('none');
    expect(kcalDayState(3000, 2000, 'maintain')).toBe('miss');
  });

  it('sem objetivo usa a faixa padrão (90% a 115%)', () => {
    expect(isKcalOnTarget(2250, 2000)).toBe(true);
    expect(isKcalOnTarget(2400, 2000)).toBe(false);
  });
});

it('água conta a partir da meta', () => {
  expect(isWaterOnTarget(2000, 2000)).toBe(true);
  expect(isWaterOnTarget(1999, 2000)).toBe(false);
  expect(isWaterOnTarget(5000, 0)).toBe(false);
});

it('totalsByDay soma por dia', () => {
  expect(totalsByDay([{ day: 'a', ml: 200 }, { day: 'a', ml: 300 }, { day: 'b', ml: '100' }, {}], 'ml')).toEqual({ a: 500, b: 100 });
});
