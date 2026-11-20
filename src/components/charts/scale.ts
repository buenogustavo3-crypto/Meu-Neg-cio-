/**
 * Escala vertical dos gráficos: marcas "redondas", sempre incluindo o zero,
 * e com suporte a valores negativos (prejuízo aparece abaixo da linha do zero).
 */
export interface Scale {
  ticks: number[];
  min: number;
  max: number;
}

const tidy = (v: number) => (Math.abs(v) < 1e-9 ? 0 : Number(v.toPrecision(12)));

export function niceScale(minValue: number, maxValue: number, count = 4): Scale {
  const lo = Math.min(0, minValue);
  const hi = Math.max(0, maxValue);
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi === lo) return { ticks: [0, 1], min: 0, max: 1 };
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw * (1 - 1e-9)) ?? raw;
  const first = Math.floor(lo / step + 1e-9);
  const last = Math.ceil(hi / step - 1e-9);
  const ticks: number[] = [];
  for (let i = first; i <= last; i++) ticks.push(tidy(i * step));
  return { ticks, min: ticks[0] ?? 0, max: ticks[ticks.length - 1] ?? 1 };
}

/** Posição vertical (em pixels) de um valor dentro da área de desenho. */
export function scaleY(value: number, scale: Scale, top: number, height: number): number {
  return top + height - ((value - scale.min) / (scale.max - scale.min)) * height;
}
