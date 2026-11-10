/**
 * Gráficos em SVG puro, sem bibliotecas: leves, acessíveis e fáceis de manter.
 * Cores vêm dos tokens CSS (var(--chart-*)), então funcionam no tema claro e escuro.
 */
import { useId, useState, type ReactNode } from 'react';
import { useElementWidth } from '@/hooks/useLayout';

export interface Series {
  label: string;
  values: number[];
  /** Nome de token CSS, ex.: "--chart-1" */
  color: string;
}

/** Arredonda o topo do eixo para um número "bonito" e devolve as marcas. */
function niceScale(max: number, ticks = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / ticks;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const top = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) out.push(v);
  return out;
}

interface ChartBaseProps {
  labels: string[];
  series: Series[];
  height?: number;
  format: (v: number) => string;
  formatAxis?: (v: number) => string;
  ariaLabel: string;
}

function Legend({ series }: { series: Series[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="chart-legend">
      {series.map((s) => (
        <li key={s.label}>
          <span className="chart-legend__dot" style={{ background: `var(${s.color})` }} />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

function Tooltip({ x, width, title, rows }: { x: number; width: number; title: string; rows: ReactNode[] }) {
  const left = Math.min(Math.max(x, 70), width - 70);
  return (
    <div className="chart-tip" style={{ left }}>
      <strong>{title}</strong>
      {rows}
    </div>
  );
}

const PAD = { top: 12, right: 8, bottom: 26, left: 56 };

export function BarChart({ labels, series, height = 240, format, formatAxis = format, ariaLabel }: ChartBaseProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(0, ...series.flatMap((s) => s.values));
  const ticks = niceScale(max);
  const top = ticks[ticks.length - 1];
  const innerW = width - PAD.left - PAD.right;
  const innerH = height - PAD.top - PAD.bottom;
  const band = innerW / Math.max(1, labels.length);
  const groupW = Math.min(band * 0.72, 22 * series.length + 8);
  const barW = (groupW - (series.length - 1) * 3) / series.length;
  const y = (v: number) => PAD.top + innerH - (v / top) * innerH;
  const showEvery = band < 34 ? Math.ceil(34 / band) : 1;

  return (
    <div className="chart" ref={ref}>
      <svg width={width} height={height} role="img" aria-label={ariaLabel}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text x={PAD.left - 8} y={y(t)} className="chart-axis" textAnchor="end" dominantBaseline="middle">{formatAxis(t)}</text>
          </g>
        ))}
        {labels.map((label, i) => {
          const gx = PAD.left + band * i + (band - groupW) / 2;
          return (
            <g key={label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(i)}>
              <rect x={PAD.left + band * i} y={PAD.top} width={band} height={innerH} fill="transparent" className={hover === i ? 'chart-band is-on' : 'chart-band'} />
              {series.map((s, k) => {
                const v = s.values[i] ?? 0;
                const h = Math.max(v > 0 ? 2 : 0, (v / top) * innerH);
                return <rect key={s.label} x={gx + k * (barW + 3)} y={PAD.top + innerH - h} width={barW} height={h} rx={Math.min(4, barW / 2)} fill={`var(${s.color})`} />;
              })}
              {i % showEvery === 0 && (
                <text x={PAD.left + band * i + band / 2} y={height - 8} className="chart-axis" textAnchor="middle">{label}</text>
              )}
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <Tooltip
          x={PAD.left + band * hover + band / 2}
          width={width}
          title={labels[hover]}
          rows={series.map((s) => (
            <span key={s.label} className="chart-tip__row">
              <i style={{ background: `var(${s.color})` }} />
              {s.label}: <b>{format(s.values[hover] ?? 0)}</b>
            </span>
          ))}
        />
      )}
      <Legend series={series} />
    </div>
  );
}

export function AreaChart({ labels, series, height = 240, format, formatAxis = format, ariaLabel }: ChartBaseProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const gid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(0, ...series.flatMap((s) => s.values));
  const ticks = niceScale(max);
  const top = ticks[ticks.length - 1];
  const innerW = width - PAD.left - PAD.right;
  const innerH = height - PAD.top - PAD.bottom;
  const step = labels.length > 1 ? innerW / (labels.length - 1) : 0;
  const x = (i: number) => PAD.left + step * i;
  const y = (v: number) => PAD.top + innerH - (v / top) * innerH;
  const showEvery = step < 40 ? Math.ceil(40 / Math.max(step, 1)) : 1;

  const onMove = (clientX: number, rect: DOMRect) => {
    const rel = clientX - rect.left - PAD.left;
    const i = Math.round(rel / Math.max(step, 1));
    setHover(Math.max(0, Math.min(labels.length - 1, i)));
  };

  return (
    <div className="chart" ref={ref}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={ariaLabel}
        onMouseMove={(e) => onMove(e.clientX, e.currentTarget.getBoundingClientRect())}
        onMouseLeave={() => setHover(null)}
        onTouchStart={(e) => onMove(e.touches[0].clientX, e.currentTarget.getBoundingClientRect())}
      >
        <defs>
          {series.map((s, k) => (
            <linearGradient key={s.label} id={`${gid}-${k}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={`var(${s.color})`} stopOpacity={0.28} />
              <stop offset="100%" stopColor={`var(${s.color})`} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text x={PAD.left - 8} y={y(t)} className="chart-axis" textAnchor="end" dominantBaseline="middle">{formatAxis(t)}</text>
          </g>
        ))}
        {series.map((s, k) => {
          const pts = s.values.map((v, i) => `${x(i)},${y(v)}`);
          const area = `M${x(0)},${y(0)} L${pts.join(' L')} L${x(s.values.length - 1)},${y(0)} Z`;
          const last = s.values.length - 1;
          return (
            <g key={s.label}>
              {k === 0 && <path d={area} fill={`url(#${gid}-${k})`} />}
              <polyline points={pts.join(' ')} fill="none" stroke={`var(${s.color})`} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={k > 0 ? '5 4' : undefined} />
              <circle cx={x(last)} cy={y(s.values[last] ?? 0)} r={4} fill={`var(${s.color})`} stroke="var(--surface)" strokeWidth={2} />
            </g>
          );
        })}
        {labels.map((label, i) =>
          i % showEvery === 0 || i === labels.length - 1 ? (
            <text key={label} x={x(i)} y={height - 8} className="chart-axis" textAnchor={i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle'}>{label}</text>
          ) : null,
        )}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} className="chart-cursor" />
            {series.map((s) => (
              <circle key={s.label} cx={x(hover)} cy={y(s.values[hover] ?? 0)} r={4} fill={`var(${s.color})`} stroke="var(--surface)" strokeWidth={2} />
            ))}
          </g>
        )}
      </svg>
      {hover !== null && (
        <Tooltip
          x={x(hover)}
          width={width}
          title={labels[hover]}
          rows={series.map((s) => (
            <span key={s.label} className="chart-tip__row">
              <i style={{ background: `var(${s.color})` }} />
              {s.label}: <b>{format(s.values[hover] ?? 0)}</b>
            </span>
          ))}
        />
      )}
      <Legend series={series} />
    </div>
  );
}

interface DonutProps {
  data: Array<{ label: string; value: number }>;
  format: (v: number) => string;
  centerLabel: string;
  ariaLabel: string;
}

const DONUT_COLORS = ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5', '--chart-6'];

export function DonutChart({ data, format, centerLabel, ariaLabel }: DonutProps) {
  const [active, setActive] = useState<number | null>(null);
  const top = data.slice(0, 5);
  const rest = data.slice(5).reduce((s, d) => s + d.value, 0);
  const items = rest > 0 ? [...top, { label: 'Outros', value: rest }] : top;
  const total = items.reduce((s, d) => s + d.value, 0);
  const size = 168;
  const r = 64;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="donut">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={ariaLabel} className="donut__svg">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={20} />
        {total > 0 &&
          items.map((d, i) => {
            const len = (d.value / total) * c;
            const seg = (
              <circle
                key={d.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={`var(${DONUT_COLORS[i % DONUT_COLORS.length]})`}
                strokeWidth={active === i ? 24 : 20}
                strokeDasharray={`${Math.max(0, len - 2)} ${c}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
              />
            );
            offset += len;
            return seg;
          })}
        <text x={size / 2} y={size / 2 - 6} textAnchor="middle" className="donut__value">
          {format(active !== null ? items[active].value : total)}
        </text>
        <text x={size / 2} y={size / 2 + 14} textAnchor="middle" className="donut__label">
          {active !== null ? items[active].label : centerLabel}
        </text>
      </svg>
      <ul className="donut__legend">
        {items.map((d, i) => (
          <li key={d.label} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} className={active === i ? 'is-on' : ''}>
            <span className="chart-legend__dot" style={{ background: `var(${DONUT_COLORS[i % DONUT_COLORS.length]})` }} />
            <span className="donut__name">{d.label}</span>
            <span className="donut__amount">{format(d.value)}</span>
            <span className="donut__pct">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface HBarProps {
  rows: Array<{ label: string; value: number; detail?: string; color?: string }>;
  format: (v: number) => string;
}

export function HBarList({ rows, format }: HBarProps) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="hbars">
      {rows.map((r) => (
        <li key={r.label} className="hbars__row">
          <div className="hbars__top">
            <span className="hbars__label">{r.label}</span>
            <span className="hbars__value">{format(r.value)}</span>
          </div>
          <div className="hbars__track">
            <span className="hbars__bar" style={{ width: `${(r.value / max) * 100}%`, background: r.color ? `var(${r.color})` : undefined }} />
          </div>
          {r.detail && <span className="hbars__detail">{r.detail}</span>}
        </li>
      ))}
    </ul>
  );
}
