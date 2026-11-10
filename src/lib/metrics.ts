/**
 * Cálculos de negócio (funções puras, fáceis de testar e de reaproveitar no backend).
 * O financeiro usa regime de caixa: receita e despesa contam na data em que foram pagas.
 */
import type { Appointment, Client, ID, Service, Transaction } from '@/types';
import { addMonths, inRange, monthKey, monthRange } from './dates';

export interface MonthTotals {
  key: string;
  income: number;
  expense: number;
  balance: number;
}

export function monthlyTotals(transactions: Transaction[], keys: string[]): MonthTotals[] {
  const map = new Map<string, MonthTotals>(keys.map((k) => [k, { key: k, income: 0, expense: 0, balance: 0 }]));
  for (const t of transactions) {
    if (t.status !== 'pago' || !t.paidDate) continue;
    const row = map.get(monthKey(t.paidDate));
    if (!row) continue;
    if (t.type === 'receita') row.income += t.amountCents;
    else row.expense += t.amountCents;
  }
  return keys.map((k) => {
    const r = map.get(k)!;
    return { ...r, balance: r.income - r.expense };
  });
}

export function lastMonths(currentKey: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addMonths(currentKey, i - count + 1));
}

export interface PeriodSummary {
  incomePaid: number;
  expensePaid: number;
  receivable: number;
  payable: number;
  overdueReceivable: number;
  overduePayable: number;
}

export function periodSummary(transactions: Transaction[], start: string, end: string, today: string): PeriodSummary {
  const s: PeriodSummary = { incomePaid: 0, expensePaid: 0, receivable: 0, payable: 0, overdueReceivable: 0, overduePayable: 0 };
  for (const t of transactions) {
    if (t.status === 'pago' && t.paidDate && inRange(t.paidDate, start, end)) {
      if (t.type === 'receita') s.incomePaid += t.amountCents;
      else s.expensePaid += t.amountCents;
    }
    if (t.status === 'pendente' && inRange(t.dueDate, start, end)) {
      if (t.type === 'receita') s.receivable += t.amountCents;
      else s.payable += t.amountCents;
    }
    if (t.status === 'pendente' && t.dueDate < today) {
      if (t.type === 'receita') s.overdueReceivable += t.amountCents;
      else s.overduePayable += t.amountCents;
    }
  }
  return s;
}

export function monthSummary(transactions: Transaction[], key: string, today: string): PeriodSummary {
  const { start, end } = monthRange(key);
  return periodSummary(transactions, start, end, today);
}

export interface ClientStats {
  visits: number;
  totalCents: number;
  lastVisit?: string;
  nextVisit?: Appointment;
  noShows: number;
}

export function clientStats(clientId: ID, appointments: Appointment[], transactions: Transaction[], today: string): ClientStats {
  const own = appointments.filter((a) => a.clientId === clientId);
  const done = own.filter((a) => a.status === 'concluido').sort((a, b) => (a.date < b.date ? 1 : -1));
  const next = own
    .filter((a) => a.date >= today && (a.status === 'agendado' || a.status === 'confirmado'))
    .sort((a, b) => (a.date + a.start < b.date + b.start ? -1 : 1))[0];
  const totalCents = transactions
    .filter((t) => t.clientId === clientId && t.type === 'receita' && t.status === 'pago')
    .reduce((sum, t) => sum + t.amountCents, 0);
  return {
    visits: done.length,
    totalCents,
    lastVisit: done[0]?.date,
    nextVisit: next,
    noShows: own.filter((a) => a.status === 'faltou').length,
  };
}

export function byId<T extends { id: ID }>(list: T[]): Map<ID, T> {
  return new Map(list.map((x) => [x.id, x]));
}

export interface ServiceRanking {
  service: Service;
  count: number;
  revenue: number;
  margin: number;
}

export function serviceRanking(appointments: Appointment[], services: Service[], start: string, end: string): ServiceRanking[] {
  const map = byId(services);
  const acc = new Map<ID, ServiceRanking>();
  for (const a of appointments) {
    if (a.status !== 'concluido' || !inRange(a.date, start, end)) continue;
    const s = map.get(a.serviceId);
    if (!s) continue;
    const row = acc.get(s.id) ?? { service: s, count: 0, revenue: 0, margin: 0 };
    row.count += 1;
    row.revenue += a.priceCents;
    row.margin += a.priceCents - s.costCents;
    acc.set(s.id, row);
  }
  return [...acc.values()].sort((a, b) => b.revenue - a.revenue);
}

export interface AttendanceStats {
  total: number;
  done: number;
  canceled: number;
  noShow: number;
  rate: number;
}

export function attendance(appointments: Appointment[], start: string, end: string, today: string): AttendanceStats {
  const past = appointments.filter((a) => inRange(a.date, start, end) && a.date <= today);
  const done = past.filter((a) => a.status === 'concluido').length;
  const canceled = past.filter((a) => a.status === 'cancelado').length;
  const noShow = past.filter((a) => a.status === 'faltou').length;
  const base = done + noShow;
  return { total: past.length, done, canceled, noShow, rate: base ? done / base : 0 };
}

export function newClientsByMonth(clients: Client[], keys: string[]): number[] {
  return keys.map((k) => clients.filter((c) => monthKey(c.createdAt) === k).length);
}

export function expensesByCategory(transactions: Transaction[], start: string, end: string): Array<{ label: string; value: number }> {
  const acc = new Map<string, number>();
  for (const t of transactions) {
    if (t.type !== 'despesa' || t.status !== 'pago' || !t.paidDate || !inRange(t.paidDate, start, end)) continue;
    acc.set(t.category, (acc.get(t.category) ?? 0) + t.amountCents);
  }
  return [...acc.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

/** Horários sobrepostos no mesmo dia (ignora cancelados e faltas). */
export function findConflicts(appointments: Appointment[], candidate: Pick<Appointment, 'id' | 'date' | 'start' | 'durationMin'>): Appointment[] {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const s = toMin(candidate.start);
  const e = s + candidate.durationMin;
  return appointments.filter((a) => {
    if (a.id === candidate.id || a.date !== candidate.date) return false;
    if (a.status === 'cancelado' || a.status === 'faltou') return false;
    const as = toMin(a.start);
    const ae = as + a.durationMin;
    return s < ae && as < e;
  });
}

export function fillTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? `{${k}}`);
}
