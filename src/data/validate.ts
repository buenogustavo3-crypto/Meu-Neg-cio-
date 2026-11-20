/**
 * Validação rigorosa do conjunto de dados (backups, dados salvos no navegador e, no futuro, importações).
 * Nada é gravado sem passar por aqui. Sem dependências externas, para não aumentar o projeto.
 */
import type { AppData } from '@/types';
import { CURRENT_SCHEMA_VERSION } from './migrations';

export type ValidationResult = { ok: true; data: AppData } | { ok: false; errors: string[] };

type Check = (value: unknown) => string | null;
type Shape = Record<string, Check>;

const MAX_ERRORS = 15;
/** R$ 99.999.999.999,99 em centavos. */
const MAX_CENTS = 9_999_999_999_999;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const show = (v: unknown) => (typeof v === 'string' ? `"${v.slice(0, 30)}"` : JSON.stringify(v)?.slice(0, 30) ?? String(v));

const text =
  (opts: { required?: boolean; max?: number } = {}): Check =>
  (v) => {
    if (typeof v !== 'string') return 'deve ser um texto';
    if (opts.required && !v.trim()) return 'não pode ficar vazio';
    if (v.length > (opts.max ?? 5_000)) return `tem mais de ${opts.max ?? 5_000} caracteres`;
    return null;
  };
const optional =
  (check: Check): Check =>
  (v) =>
    v === undefined || v === null ? null : check(v);
const integer =
  (min: number, max: number): Check =>
  (v) =>
    typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? null : `deve ser um número inteiro entre ${min} e ${max} (recebido: ${show(v)})`;
const oneOf =
  (values: readonly unknown[]): Check =>
  (v) =>
    values.includes(v) ? null : `valor não reconhecido: ${show(v)}`;
const boolean: Check = (v) => (typeof v === 'boolean' ? null : 'deve ser verdadeiro ou falso');
const textList =
  (opts: { nonEmpty?: boolean } = {}): Check =>
  (v) => {
    if (!Array.isArray(v) || !v.every((x) => typeof x === 'string')) return 'deve ser uma lista de textos';
    return opts.nonEmpty && v.length === 0 ? 'precisa ter pelo menos um item' : null;
  };

export function isIsoDate(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}
const isoDate: Check = (v) => (isIsoDate(v) ? null : `deve ser uma data no formato AAAA-MM-DD (recebido: ${show(v)})`);
const time: Check = (v) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? null : `deve ser um horário HH:MM (recebido: ${show(v)})`);
const dateTime: Check = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? null : 'deve ser uma data e hora válida');
const id = text({ required: true, max: 100 });

const SHAPES: Record<'clients' | 'services' | 'appointments' | 'transactions', Shape> = {
  clients: {
    id,
    name: text({ required: true, max: 200 }),
    phone: text({ max: 40 }),
    email: optional(text({ max: 200 })),
    birthDate: optional(isoDate),
    notes: optional(text({ max: 5_000 })),
    tags: textList(),
    status: oneOf(['ativo', 'inativo']),
    createdAt: isoDate,
  },
  services: {
    id,
    name: text({ required: true, max: 200 }),
    category: text({ required: true, max: 100 }),
    description: optional(text({ max: 2_000 })),
    durationMin: integer(5, 1_440),
    priceCents: integer(0, MAX_CENTS),
    costCents: integer(0, MAX_CENTS),
    active: boolean,
    color: oneOf(['c1', 'c2', 'c3', 'c4', 'c5', 'c6']),
  },
  appointments: {
    id,
    clientId: id,
    serviceId: id,
    date: isoDate,
    start: time,
    durationMin: integer(5, 1_440),
    priceCents: integer(0, MAX_CENTS),
    status: oneOf(['agendado', 'confirmado', 'concluido', 'cancelado', 'faltou']),
    notes: optional(text({ max: 5_000 })),
    transactionId: optional(id),
  },
  transactions: {
    id,
    type: oneOf(['receita', 'despesa']),
    description: text({ required: true, max: 300 }),
    category: text({ required: true, max: 100 }),
    amountCents: integer(0, MAX_CENTS),
    dueDate: isoDate,
    paidDate: optional(isoDate),
    status: oneOf(['pago', 'pendente']),
    method: optional(oneOf(['pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'transferencia', 'boleto'])),
    clientId: optional(id),
    appointmentId: optional(id),
    notes: optional(text({ max: 5_000 })),
  },
};

const LABELS = { clients: 'clientes', services: 'serviços', appointments: 'agendamentos', transactions: 'lançamentos' } as const;

const SETTINGS: Shape = {
  businessName: text({ required: true, max: 120 }),
  ownerName: text({ max: 120 }),
  segment: text({ max: 120 }),
  document: text({ max: 30 }),
  phone: text({ max: 40 }),
  email: text({ max: 200 }),
  address: text({ max: 300 }),
  city: text({ max: 120 }),
  slotMinutes: oneOf([15, 30, 60]),
  theme: oneOf(['system', 'light', 'dark']),
  monthlyGoalCents: integer(0, MAX_CENTS),
  incomeCategories: textList({ nonEmpty: true }),
  expenseCategories: textList({ nonEmpty: true }),
  reminderTemplate: text({ max: 1_000 }),
};

export function validateAppData(value: unknown): ValidationResult {
  const errors: string[] = [];
  let hidden = 0;
  const add = (path: string, message: string) => {
    if (errors.length < MAX_ERRORS) errors.push(`${path}: ${message}`);
    else hidden++;
  };
  const checkShape = (path: string, obj: unknown, shape: Shape) => {
    if (!isObject(obj)) return add(path, 'deveria ser um registro');
    for (const [key, check] of Object.entries(shape)) {
      const problem = check(obj[key]);
      if (problem) add(`${path} › ${key}`, problem);
    }
  };

  if (!isObject(value)) return { ok: false, errors: ['O conteúdo não é um conjunto de dados do Meu Negócio.'] };
  if (value.schemaVersion !== CURRENT_SCHEMA_VERSION) add('versão', `esperada ${CURRENT_SCHEMA_VERSION}, recebida ${show(value.schemaVersion)}`);

  if (!isObject(value.meta)) add('meta', 'informações de origem ausentes');
  else {
    const originProblem = oneOf(['demo', 'proprio'])(value.meta.origin);
    if (originProblem) add('meta › origin', originProblem);
    const createdProblem = dateTime(value.meta.createdAt);
    if (createdProblem) add('meta › createdAt', createdProblem);
  }

  for (const key of ['clients', 'services', 'appointments', 'transactions'] as const) {
    const list = value[key];
    const label = LABELS[key];
    if (!Array.isArray(list)) {
      add(label, 'deveria ser uma lista');
      continue;
    }
    const seen = new Set<unknown>();
    list.forEach((item, i) => {
      checkShape(`${label} › item ${i + 1}`, item, SHAPES[key]);
      const itemId = isObject(item) ? item.id : undefined;
      if (seen.has(itemId)) add(`${label} › item ${i + 1}`, `identificador repetido (${show(itemId)})`);
      seen.add(itemId);
      if (key === 'transactions' && isObject(item) && item.status === 'pago' && !item.paidDate) add(`${label} › item ${i + 1}`, 'pago sem data de pagamento');
    });
  }

  if (!isObject(value.settings)) add('configurações', 'ausentes');
  else {
    checkShape('configurações', value.settings, SETTINGS);
    const hours = value.settings.hours;
    if (!isObject(hours)) add('configurações › horários', 'ausentes');
    else {
      for (let day = 0; day <= 6; day++) {
        checkShape(`configurações › horários › dia ${day}`, hours[String(day)], { open: boolean, start: time, end: time });
      }
    }
  }

  if (hidden) errors.push(`… e mais ${hidden} problema(s).`);
  return errors.length ? { ok: false, errors } : { ok: true, data: value as unknown as AppData };
}
