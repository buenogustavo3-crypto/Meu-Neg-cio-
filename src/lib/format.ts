import type { PaymentMethod } from '@/types';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const brlCompact = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
});
const intFmt = new Intl.NumberFormat('pt-BR');

/** Centavos -> "R$ 1.234,56" */
export function money(cents: number): string {
  return brl.format(cents / 100);
}

/** Centavos -> "R$ 12,3 mil" (para eixos de gráfico). */
export function moneyCompact(cents: number): string {
  return brlCompact.format(cents / 100);
}

export function integer(n: number): string {
  return intFmt.format(n);
}

export function percent(ratio: number, digits = 0): string {
  if (!Number.isFinite(ratio)) return '—';
  return `${(ratio * 100).toFixed(digits).replace('.', ',')}%`;
}

/** Até 11 dígitos de reais (R$ 99.999.999.999,99): bem abaixo do limite seguro de inteiros do JavaScript. */
const MAX_INTEGER_DIGITS = 11;
/** Grupos de milhar no padrão brasileiro: "1.500", "1.234.567". */
const THOUSANDS = /^\d{1,3}(\.\d{3})+$/;

/**
 * Converte texto digitado em centavos, no padrão brasileiro.
 * - Vírgula é o separador decimal: "1.234,56", "12,5", ",5".
 * - Ponto separando grupos de 3 dígitos é milhar: "1.500" é mil e quinhentos reais.
 * - Ponto seguido de 1 ou 2 dígitos é aceito como decimal ("80.5"), para quem digita no padrão americano.
 * O cálculo é feito com inteiros (sem erro de ponto flutuante).
 * Devolve null quando o texto é inválido ou ambíguo: a função nunca adivinha.
 */
export function parseMoney(input: string): number | null {
  const clean = input.replace(/\s/g, '').replace(/^R\$/i, '');
  if (!clean || !/^[\d.,]+$/.test(clean)) return null;

  let intPart: string;
  let decPart = '';
  const pieces = clean.split(',');
  if (pieces.length > 2) return null;

  if (pieces.length === 2) {
    intPart = pieces[0] ?? '';
    decPart = pieces[1] ?? '';
    if (!/^\d{0,2}$/.test(decPart)) return null;
    if (intPart.includes('.')) {
      if (!THOUSANDS.test(intPart)) return null;
      intPart = intPart.replace(/\./g, '');
    }
  } else if (clean.includes('.')) {
    if (THOUSANDS.test(clean)) {
      intPart = clean.replace(/\./g, '');
    } else {
      const decimal = /^(\d+)\.(\d{1,2})$/.exec(clean);
      if (!decimal) return null;
      intPart = decimal[1] ?? '';
      decPart = decimal[2] ?? '';
    }
  } else {
    intPart = clean;
  }

  if (!intPart && !decPart) return null;
  if (intPart.replace(/^0+(?=\d)/, '').length > MAX_INTEGER_DIGITS) return null;
  return Number(intPart || '0') * 100 + Number(`${decPart}00`.slice(0, 2));
}

/** Centavos -> "1.234,56" para preencher campos de formulário (cálculo com inteiros). */
export function centsToInput(cents: number): string {
  const abs = Math.abs(Math.trunc(cents));
  const reais = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${cents < 0 ? '-' : ''}${reais},${String(abs % 100).padStart(2, '0')}`;
}

export function maskPhone(value: string): string {
  const d = value.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function maskDocument(value: string): string {
  const d = value.replace(/\D/g, '').slice(0, 14);
  if (d.length <= 11) {
    return d
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return d
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

export function duration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  pix: 'Pix',
  dinheiro: 'Dinheiro',
  cartao_credito: 'Cartão de crédito',
  cartao_debito: 'Cartão de débito',
  transferencia: 'Transferência',
  boleto: 'Boleto',
};

/** Normaliza texto para busca sem acentos e sem diferenciar maiúsculas. */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function matches(query: string, ...fields: (string | undefined)[]): boolean {
  const q = normalize(query.trim());
  if (!q) return true;
  return fields.some((f) => f && normalize(f).includes(q));
}

/** Monta CSV com separador ";" (padrão do Excel em português). */
export function toCSV(rows: (string | number)[][]): string {
  return rows
    .map((r) =>
      r
        .map((cell) => {
          const s = String(cell);
          return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(';'),
    )
    .join('\n');
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
