import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/types';
import { buildDemoData } from '@/data/demo';
import { belongsToMonthView, closedMonthsAverage, monthlyTotals, openAmounts, periodSummary, type MonthTotals } from './metrics';

const TODAY = '2026-11-20';

function tx(partial: Partial<Transaction> & Pick<Transaction, 'id' | 'type' | 'amountCents' | 'dueDate' | 'status'>): Transaction {
  return { description: partial.id, category: 'Teste', ...partial };
}

const FIXTURE: Transaction[] = [
  tx({ id: 'vencida-no-mes', type: 'receita', amountCents: 26_000, dueDate: '2026-11-05', status: 'pendente' }),
  tx({ id: 'vence-no-mes', type: 'receita', amountCents: 30_000, dueDate: '2026-11-27', status: 'pendente' }),
  tx({ id: 'vencida-mes-anterior', type: 'receita', amountCents: 10_000, dueDate: '2026-10-15', status: 'pendente' }),
  tx({ id: 'proximo-mes', type: 'receita', amountCents: 50_000, dueDate: '2026-12-03', status: 'pendente' }),
  tx({ id: 'ja-recebida', type: 'receita', amountCents: 99_999, dueDate: '2026-11-10', paidDate: '2026-11-10', status: 'pago', method: 'pix' }),
  tx({ id: 'conta-a-pagar', type: 'despesa', amountCents: 8_000, dueDate: '2026-11-18', status: 'pendente' }),
];

describe('openAmounts: valores em aberto contados uma única vez', () => {
  it('soma cada pendência uma vez (auditoria: o Painel contava duas vezes o que venceu no mês)', () => {
    const r = openAmounts(FIXTURE, 'receita', '2026-11-30', TODAY);
    expect(r.total).toBe(26_000 + 30_000 + 10_000);
    expect(r.overdue).toBe(26_000 + 10_000);
    expect(r.count).toBe(3);
    expect(r.overdueCount).toBe(2);
    // O cálculo antigo (pendentes do mês + vencidas) dava 92.000: 26.000 contados duas vezes.
    expect(r.total).not.toBe(92_000);
  });

  it('não mistura receitas e despesas nem inclui o que já foi pago', () => {
    expect(openAmounts(FIXTURE, 'despesa', '2026-11-30', TODAY)).toEqual({ total: 8_000, overdue: 8_000, count: 1, overdueCount: 1 });
  });

  it('com os dados de demonstração, o total é a soma de lançamentos distintos', () => {
    const demo = buildDemoData(TODAY);
    const r = openAmounts(demo.transactions, 'receita', '2026-11-30', TODAY);
    const distinct = new Map(demo.transactions.filter((t) => t.type === 'receita' && t.status === 'pendente' && t.dueDate <= '2026-11-30').map((t) => [t.id, t.amountCents]));
    expect(r.total).toBe([...distinct.values()].reduce((a, b) => a + b, 0));
    expect(r.overdue).toBeLessThanOrEqual(r.total);
  });
});

describe('belongsToMonthView: o que aparece em cada mês do Financeiro', () => {
  it('no mês atual inclui pendências vencidas de meses anteriores', () => {
    const ids = FIXTURE.filter((t) => belongsToMonthView(t, '2026-11', '2026-11')).map((t) => t.id);
    expect(ids).toEqual(['vencida-no-mes', 'vence-no-mes', 'vencida-mes-anterior', 'ja-recebida', 'conta-a-pagar']);
  });

  it('em outro mês mostra só o que vence (ou foi pago) naquele mês', () => {
    expect(FIXTURE.filter((t) => belongsToMonthView(t, '2026-10', '2026-11')).map((t) => t.id)).toEqual(['vencida-mes-anterior']);
    expect(FIXTURE.filter((t) => belongsToMonthView(t, '2026-12', '2026-11')).map((t) => t.id)).toEqual(['proximo-mes']);
  });

  it('o total "A receber" do mês atual bate com a lista e com o Painel', () => {
    const fromList = FIXTURE.filter((t) => t.type === 'receita' && t.status === 'pendente' && belongsToMonthView(t, '2026-11', '2026-11')).reduce((s, t) => s + t.amountCents, 0);
    expect(fromList).toBe(openAmounts(FIXTURE, 'receita', '2026-11-30', TODAY).total);
  });
});

describe('periodSummary', () => {
  it('separa realizado (pago) de previsto (pendente com vencimento no período)', () => {
    const s = periodSummary(FIXTURE, '2026-11-01', '2026-11-30');
    expect(s).toEqual({ incomePaid: 99_999, expensePaid: 0, receivable: 56_000, payable: 8_000 });
  });
});

describe('closedMonthsAverage: média só com meses fechados', () => {
  const totals: MonthTotals[] = [
    { key: '2026-06', income: 0, expense: 0, balance: 0 },
    { key: '2026-07', income: 0, expense: 0, balance: 0 },
    { key: '2026-08', income: 100, expense: 40, balance: 60 },
    { key: '2026-09', income: 300, expense: 400, balance: -100 },
    { key: '2026-10', income: 200, expense: 50, balance: 150 },
    { key: '2026-11', income: 50, expense: 10, balance: 40 },
  ];

  it('ignora o mês corrente (parcial) e os meses antes do primeiro movimento', () => {
    const r = closedMonthsAverage(totals, '2026-11', (t) => t.income);
    expect(r).toEqual({ average: 200, months: 3 });
    // O cálculo antigo dividia 650 por 4 meses (incluindo o mês parcial): 162,5.
  });

  it('funciona com resultado negativo', () => {
    expect(closedMonthsAverage(totals, '2026-11', (t) => t.balance)).toEqual({ average: Math.round(110 / 3), months: 3 });
  });

  it('sem meses fechados com movimento, devolve zero meses', () => {
    expect(closedMonthsAverage(totals.slice(0, 2), '2026-08', (t) => t.income)).toEqual({ average: 0, months: 0 });
    expect(closedMonthsAverage([{ key: '2026-11', income: 10, expense: 0, balance: 10 }], '2026-11', (t) => t.income)).toEqual({ average: 0, months: 0 });
  });
});

describe('monthlyTotals', () => {
  it('mantém resultado negativo (despesas maiores que receitas)', () => {
    const r = monthlyTotals(
      [
        tx({ id: 'a', type: 'receita', amountCents: 1_000, dueDate: '2026-10-02', paidDate: '2026-10-02', status: 'pago' }),
        tx({ id: 'b', type: 'despesa', amountCents: 5_000, dueDate: '2026-10-03', paidDate: '2026-10-03', status: 'pago' }),
      ],
      ['2026-10'],
    );
    expect(r[0]?.balance).toBe(-4_000);
  });
});
