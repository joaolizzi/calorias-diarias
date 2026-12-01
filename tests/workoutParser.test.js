import { describe, it, expect } from 'vitest';
import { parseWorkoutText } from '../src/lib/workoutParser.js';

describe('parseWorkoutText', () => {
  it('lê dias, nomes, séries e repetições', () => {
    const days = parseWorkoutText(`SEGUNDA - PUSH (22 séries)
1. Supino inclinado máquina - 3 x 8-12
2. Tríceps corda 3x10 (descanso 60s)
TERÇA-FEIRA: Pull
Puxada alta 4 × 6 a 8`);

    expect(days.monday.name).toBe('PUSH');
    expect(days.monday.exercises).toHaveLength(2);
    expect(days.monday.exercises[0].name).toBe('Supino inclinado máquina');
    expect(days.monday.exercises[0].sets).toHaveLength(3);
    expect(days.monday.exercises[0].sets[0].reps).toBe('8-12');
    expect(days.monday.restSeconds).toBe(60);

    expect(days.tuesday.name).toBe('Pull');
    expect(days.tuesday.exercises[0].sets).toHaveLength(4);
    expect(days.tuesday.exercises[0].sets[0].reps).toBe('6-8');
  });

  it('trata dia de descanso como vazio e aceita acentos ausentes', () => {
    const days = parseWorkoutText(`QUINTA - DESCANSO
SABADO - Pernas
Agachamento livre 5x5 80kg`);
    expect(days.thursday.name).toBe('');
    expect(days.thursday.exercises).toHaveLength(0);
    const squat = days.saturday.exercises[0];
    expect(squat.name).toBe('Agachamento livre');
    expect(squat.sets).toHaveLength(5);
    expect(squat.sets[0]).toEqual({ kg: '80', reps: '5' });
  });

  it('arredonda o descanso para a opção mais próxima', () => {
    const days = parseWorkoutText(`DOMINGO - Full
Remada 3x12 descanso 2 min`);
    expect(days.sunday.restSeconds).toBe(120);
  });

  it('retorna null quando não há séries x repetições (cai para a IA)', () => {
    expect(parseWorkoutText('Segunda\nSupino\nRemada')).toBeNull();
    expect(parseWorkoutText('')).toBeNull();
    expect(parseWorkoutText('Supino 3x10')).toBeNull(); // sem dia definido
  });
});
