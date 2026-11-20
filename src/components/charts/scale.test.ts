import { describe, expect, it } from 'vitest';
import { niceScale, scaleY } from './scale';

function evenlySpaced(ticks: number[]): boolean {
  const step = (ticks[1] ?? 0) - (ticks[0] ?? 0);
  return ticks.every((t, i) => i === 0 || Math.abs(t - (ticks[i - 1] ?? 0) - step) < 1e-6);
}

describe('niceScale', () => {
  it('sem dados, usa uma escala mínima válida', () => {
    expect(niceScale(0, 0)).toEqual({ ticks: [0, 1], min: 0, max: 1 });
  });

  it('só positivos: começa no zero e cobre o maior valor', () => {
    const s = niceScale(0, 1_467_700);
    expect(s.min).toBe(0);
    expect(s.max).toBeGreaterThanOrEqual(1_467_700);
    expect(evenlySpaced(s.ticks)).toBe(true);
  });

  it('com prejuízo: cobre o valor negativo e mantém o zero (auditoria: negativo virava zero)', () => {
    const s = niceScale(-3_830_451, 1_467_700);
    expect(s.min).toBeLessThanOrEqual(-3_830_451);
    expect(s.max).toBeGreaterThanOrEqual(1_467_700);
    expect(s.ticks).toContain(0);
    expect(evenlySpaced(s.ticks)).toBe(true);
    expect(s.ticks.length).toBeLessThanOrEqual(8);
  });

  it('só negativos: o zero fica no topo', () => {
    const s = niceScale(-500, -100);
    expect(s.max).toBe(0);
    expect(s.min).toBeLessThanOrEqual(-500);
  });

  it('marcas sem ruído de ponto flutuante', () => {
    const s = niceScale(0, 0.3);
    expect(s.ticks.every((t) => Number(t.toFixed(10)) === t)).toBe(true);
  });
});

describe('scaleY', () => {
  it('valores negativos ficam abaixo da linha do zero', () => {
    const s = niceScale(-1_000, 1_000);
    const zero = scaleY(0, s, 10, 200);
    expect(scaleY(-500, s, 10, 200)).toBeGreaterThan(zero);
    expect(scaleY(500, s, 10, 200)).toBeLessThan(zero);
    expect(scaleY(s.max, s, 10, 200)).toBe(10);
    expect(scaleY(s.min, s, 10, 200)).toBe(210);
  });
});
