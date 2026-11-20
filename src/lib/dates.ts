/** Utilitários de data trabalhando com strings ISO locais ("AAAA-MM-DD"), sem fuso. */

export function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Ano, mês (1-12) e dia de uma data "AAAA-MM-DD". */
function splitDate(iso: string): [number, number, number] {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number);
  return [y, m, d];
}

export function parseISO(iso: string): Date {
  const [y, m, d] = splitDate(iso);
  return new Date(y, m - 1, d);
}

export function todayISO(): string {
  return toISO(new Date());
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseISO(a).getTime() - parseISO(b).getTime()) / 86_400_000);
}

export function weekday(iso: string): number {
  return parseISO(iso).getDay();
}

/** Segunda-feira da semana que contém a data. */
export function startOfWeek(iso: string): string {
  const wd = weekday(iso);
  return addDays(iso, wd === 0 ? -6 : 1 - wd);
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function addMonths(key: string, n: number): string {
  const [y, m] = splitDate(key);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthRange(key: string): { start: string; end: string } {
  const start = `${key}-01`;
  const end = addDays(`${addMonths(key, 1)}-01`, -1);
  return { start, end };
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MONTHS_LONG = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const WEEKDAYS_LONG = [
  'Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado',
];

export function monthLabel(key: string, long = false): string {
  const [y, m] = splitDate(key);
  return long ? `${MONTHS_LONG[m - 1] ?? ''} de ${y}` : `${MONTHS[m - 1] ?? ''}/${String(y).slice(2)}`;
}

export function weekdayShort(iso: string): string {
  return WEEKDAYS[weekday(iso)] ?? '';
}

/** Nome do dia da semana (0 = domingo). */
export function weekdayName(day: number): string {
  return WEEKDAYS_LONG[day] ?? '';
}

/** "12/03" ou "12/03/2026" */
export function formatDate(iso: string | undefined, withYear = false): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return withYear ? `${d}/${m}/${y}` : `${d}/${m}`;
}

/** "terça, 12 de março" */
export function formatDateLong(iso: string): string {
  const d = parseISO(iso);
  const day = weekdayName(d.getDay()).split('-')[0] ?? '';
  return `${day.toLowerCase()}, ${d.getDate()} de ${MONTHS_LONG[d.getMonth()] ?? ''}`;
}

export function relativeDay(iso: string, today = todayISO()): string {
  const diff = diffDays(iso, today);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Amanhã';
  if (diff === -1) return 'Ontem';
  return formatDate(iso);
}

export function timeToMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function minToTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function nowMinutes(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

export function inRange(iso: string, start: string, end: string): boolean {
  return iso >= start && iso <= end;
}
