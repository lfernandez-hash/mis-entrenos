import { describe, expect, it } from 'vitest';
import { descanso, numeroEs, objetivo, rir } from './formato';

describe('formato', () => {
  it('objetivo', () => {
    expect(objetivo({ series: 3, min: 6, max: 8, unidad: 'reps', por_lado: false })).toBe('3 × 6-8');
    expect(objetivo({ series: 4, min: 5, max: 5, unidad: 'reps', por_lado: false })).toBe('4 × 5');
    expect(objetivo({ series: 2, min: 30, max: 40, unidad: 'seg', por_lado: true })).toBe('2 × 30-40 s por lado');
    expect(objetivo({ series: 1, min: 25, max: 35, unidad: 'min', por_lado: false })).toBe('1 × 25-35 min');
  });

  it('RIR', () => {
    expect(rir({ rir_min: 1, rir_max: 2 })).toBe('RIR 1-2');
    expect(rir({ rir_min: 2, rir_max: 2 })).toBe('RIR 2');
    expect(rir({ rir_min: null, rir_max: null })).toBeNull();
  });

  it('descanso', () => {
    expect(descanso(150)).toBe('2:30');
    expect(descanso(60)).toBe('1:00');
    expect(descanso(45)).toBe('45 s');
    expect(descanso(0)).toBeNull();
  });

  it('decimales con coma', () => {
    expect(numeroEs(62.5)).toBe('62,5');
  });
});
