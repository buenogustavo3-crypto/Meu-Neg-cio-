import type { Page } from '@playwright/test';

export const DATA_KEY = 'meu-negocio:dados:v1';

export interface StoredTransaction {
  id: string;
  type: 'receita' | 'despesa';
  status: 'pago' | 'pendente';
  amountCents: number;
  dueDate: string;
  paidDate?: string;
  method?: string;
  appointmentId?: string;
  description: string;
  category?: string;
}

export interface StoredAppointment {
  id: string;
  clientId: string;
  date: string;
  start: string;
  priceCents: number;
  status: string;
  transactionId?: string;
}

export interface StoredData {
  schemaVersion: number;
  meta?: { origin: string };
  clients: Array<{ id: string; name: string }>;
  appointments: StoredAppointment[];
  transactions: StoredTransaction[];
}

export async function readData(page: Page): Promise<StoredData> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), DATA_KEY);
}

export async function writeRaw(page: Page, raw: string): Promise<void> {
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [DATA_KEY, raw] as const);
}

/** Data de hoje no navegador, no formato AAAA-MM-DD. */
export async function browserToday(page: Page): Promise<string> {
  return page.evaluate(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
}

export async function formatMoney(page: Page, cents: number): Promise<string> {
  return page.evaluate((c) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(c / 100), cents);
}

export function lastDayOfMonth(isoDate: string): string {
  const [y, m] = isoDate.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${isoDate.slice(0, 7)}-${String(last).padStart(2, '0')}`;
}
