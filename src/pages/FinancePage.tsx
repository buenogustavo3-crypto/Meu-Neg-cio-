import { useMemo, useState } from 'react';
import type { Transaction, TxType } from '@/types';
import { useStore } from '@/store/AppStore';
import { useForms } from '@/features/FormsHost';
import { PaymentDialog } from '@/features/finance/TransactionForm';
import { Badge, Button, Card, CardHeader, Chip, EmptyState, PageHeader, SearchInput, Select, StatCard, useFeedback } from '@/components/ui';
import { DonutChart } from '@/components/charts/Charts';
import { Icon } from '@/components/icons';
import { addMonths, formatDate, inRange, monthKey, monthLabel, monthRange, todayISO } from '@/lib/dates';
import { capitalize, matches, money, PAYMENT_METHODS } from '@/lib/format';
import { txStatusInfo } from '@/lib/labels';
import { byId, expensesByCategory, periodSummary } from '@/lib/metrics';

type TypeFilter = 'todos' | TxType;
type StatusFilter = 'todos' | 'pago' | 'pendente' | 'vencido';

export function FinancePage() {
  const { data, remove, markTransactionPaid } = useStore();
  const forms = useForms();
  const { toast, confirm } = useFeedback();
  const today = todayISO();
  const currentKey = monthKey(today);
  const [month, setMonth] = useState(currentKey);
  const [type, setType] = useState<TypeFilter>('todos');
  const [status, setStatus] = useState<StatusFilter>('todos');
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [paying, setPaying] = useState<Transaction | null>(null);

  const { start, end } = monthRange(month);
  const clients = byId(data.clients);
  const summary = useMemo(() => periodSummary(data.transactions, start, end, today), [data.transactions, start, end, today]);
  const expenseCats = useMemo(() => expensesByCategory(data.transactions, start, end), [data.transactions, start, end]);

  /** Pertence ao mês: pagos pela data do pagamento, pendentes pelo vencimento. No mês atual, inclui vencidos antigos. */
  const inMonth = (t: Transaction) =>
    (t.status === 'pago' && t.paidDate && inRange(t.paidDate, start, end)) ||
    (t.status === 'pendente' && inRange(t.dueDate, start, end)) ||
    (t.status === 'pendente' && month === currentKey && t.dueDate < start);

  const monthTx = useMemo(() => data.transactions.filter(inMonth), [data.transactions, start, end, month, currentKey]);

  const list = monthTx
    .filter((t) => {
      if (type !== 'todos' && t.type !== type) return false;
      if (status === 'pago' && t.status !== 'pago') return false;
      if (status === 'pendente' && t.status !== 'pendente') return false;
      if (status === 'vencido' && !(t.status === 'pendente' && t.dueDate < today)) return false;
      if (category && t.category !== category) return false;
      return matches(query, t.description, t.category, t.clientId ? clients.get(t.clientId)?.name : undefined);
    })
    .sort((a, b) => (b.paidDate ?? b.dueDate).localeCompare(a.paidDate ?? a.dueDate));

  const totalIn = list.filter((t) => t.type === 'receita').reduce((s, t) => s + t.amountCents, 0);
  const totalOut = list.filter((t) => t.type === 'despesa').reduce((s, t) => s + t.amountCents, 0);
  const overdueInMonth = monthTx.filter((t) => t.status === 'pendente' && t.dueDate < today).length;

  const categories = Array.from(new Set(monthTx.filter((t) => type === 'todos' || t.type === type).map((t) => t.category))).sort();

  async function del(t: Transaction) {
    const ok = await confirm({
      title: 'Excluir lançamento?',
      body: (
        <p>
          “{t.description}” de {money(t.amountCents)} será apagado.
          {t.appointmentId ? ' O agendamento ligado a ele continua na agenda.' : ''}
        </p>
      ),
      confirmLabel: 'Excluir',
      tone: 'danger',
    });
    if (ok) {
      remove('transactions', t.id);
      toast('Lançamento excluído.', 'info');
    }
  }

  return (
    <div className="page">
      <PageHeader
        title="Financeiro"
        description="Regime de caixa: entradas e saídas contam na data em que foram pagas."
        actions={
          <>
            <Button icon="arrowUp" onClick={() => forms.openTransaction(undefined, { type: 'despesa', status: 'pendente' })}>Nova despesa</Button>
            <Button variant="primary" icon="arrowDown" onClick={() => forms.openTransaction(undefined, { type: 'receita' })}>Nova receita</Button>
          </>
        }
      />

      <div className="period-nav period-nav--lead">
        <Button iconOnly icon="chevronLeft" onClick={() => setMonth(addMonths(month, -1))}>Mês anterior</Button>
        <strong className="period-nav__month" aria-live="polite">{capitalize(monthLabel(month, true))}</strong>
        <Button iconOnly icon="chevronRight" onClick={() => setMonth(addMonths(month, 1))}>Próximo mês</Button>
        {month !== currentKey && <Button size="sm" variant="ghost" onClick={() => setMonth(currentKey)}>Voltar ao mês atual</Button>}
      </div>

      <div className="stats stats--5">
        <StatCard label="Recebido" value={money(summary.incomePaid)} icon="arrowDown" tone="ok" />
        <StatCard label="Pago" value={money(summary.expensePaid)} icon="arrowUp" tone="bad" />
        <StatCard
          label="Saldo do mês"
          value={money(summary.incomePaid - summary.expensePaid)}
          icon="financeiro"
          tone={summary.incomePaid - summary.expensePaid >= 0 ? 'accent' : 'bad'}
          hint={summary.incomePaid ? `Sobra de ${Math.round(((summary.incomePaid - summary.expensePaid) / summary.incomePaid) * 100)}% do que entrou` : undefined}
        />
        <StatCard label="A receber" value={money(summary.receivable)} icon="clock" hint="Pendentes com vencimento no mês" />
        <StatCard label="A pagar" value={money(summary.payable)} icon="clock" tone={overdueInMonth ? 'warn' : 'neutral'} hint={overdueInMonth ? `${overdueInMonth} vencido(s) sem baixa` : 'Pendentes com vencimento no mês'} />
      </div>

      <div className="grid-2-1 grid--top">
        <div className="stack">
          <div className="toolbar">
            <div className="toolbar__row">
              <div className="chips" role="group" aria-label="Tipo">
                <Chip active={type === 'todos'} onClick={() => { setType('todos'); setCategory(''); }}>Tudo</Chip>
                <Chip active={type === 'receita'} onClick={() => { setType('receita'); setCategory(''); }}>Receitas</Chip>
                <Chip active={type === 'despesa'} onClick={() => { setType('despesa'); setCategory(''); }}>Despesas</Chip>
              </div>
              <div className="chips" role="group" aria-label="Situação">
                <Chip active={status === 'todos'} onClick={() => setStatus('todos')}>Todas</Chip>
                <Chip active={status === 'pago'} onClick={() => setStatus('pago')}>Pagas</Chip>
                <Chip active={status === 'pendente'} onClick={() => setStatus('pendente')}>Pendentes</Chip>
                <Chip active={status === 'vencido'} onClick={() => setStatus('vencido')} count={overdueInMonth || undefined}>Vencidas</Chip>
              </div>
            </div>
            <div className="toolbar__row">
              <SearchInput value={query} onChange={setQuery} placeholder="Buscar descrição, categoria ou cliente" label="Buscar lançamentos" />
              <Select label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)} options={categories.map((c) => ({ value: c, label: c }))} placeholder="Todas" fieldClass="field--inline" />
            </div>
          </div>

          {list.length ? (
            <div className="table-card">
              <div className="rows rows--tx" role="table" aria-label="Lançamentos do mês">
                <div className="rows__head" role="row">
                  <span role="columnheader">Data</span>
                  <span role="columnheader">Descrição</span>
                  <span role="columnheader">Situação</span>
                  <span role="columnheader" className="num">Valor</span>
                  <span role="columnheader"><span className="sr-only">Ações</span></span>
                </div>
                {list.map((t) => {
                  const st = txStatusInfo(t.status, t.dueDate, today);
                  return (
                    <div key={t.id} role="row" className="rows__row rows__row--static">
                      <span role="cell" className="cell-date">
                        {formatDate(t.paidDate ?? t.dueDate)}
                        <small>{t.status === 'pago' ? 'pago' : 'vence'}</small>
                      </span>
                      <span role="cell" className="cell-desc">
                        <strong>{t.description}</strong>
                        <small>
                          {t.category}
                          {t.method ? ` · ${PAYMENT_METHODS[t.method]}` : ''}
                          {t.status === 'pago' && t.paidDate !== t.dueDate ? ` · venc. ${formatDate(t.dueDate)}` : ''}
                        </small>
                      </span>
                      <span role="cell"><Badge tone={st.tone}>{st.label}</Badge></span>
                      <span role="cell" className={`num strong ${t.type === 'receita' ? 'text-ok' : ''}`}>
                        {t.type === 'receita' ? '+' : '−'}{money(t.amountCents)}
                      </span>
                      <span role="cell" className="cell-actions">
                        {t.status === 'pendente' && (
                          <Button size="sm" onClick={() => setPaying(t)}>{t.type === 'receita' ? 'Receber' : 'Pagar'}</Button>
                        )}
                        <Button size="sm" variant="ghost" iconOnly icon="edit" onClick={() => forms.openTransaction(t)}>Editar lançamento</Button>
                        <Button size="sm" variant="ghost" iconOnly icon="trash" onClick={() => del(t)}>Excluir lançamento</Button>
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="rows__total">
                <span>{list.length} {list.length === 1 ? 'lançamento' : 'lançamentos'}</span>
                <span>Entradas <b className="text-ok">{money(totalIn)}</b></span>
                <span>Saídas <b>{money(totalOut)}</b></span>
                <span>Resultado <b className={totalIn - totalOut < 0 ? 'text-bad' : ''}>{money(totalIn - totalOut)}</b></span>
              </div>
            </div>
          ) : (
            <EmptyState icon="financeiro" title="Nenhum lançamento com esses filtros" description="Mude o mês ou os filtros para ver outros lançamentos." />
          )}
        </div>

        <Card>
          <CardHeader title="Para onde foi o dinheiro" subtitle={`Despesas pagas em ${monthLabel(month, true)}`} />
          {expenseCats.length ? (
            <DonutChart data={expenseCats} format={money} centerLabel="Total pago" ariaLabel="Despesas por categoria" />
          ) : (
            <EmptyState icon="info" title="Sem despesas pagas no mês" />
          )}
          <div className="notice notice--info small">
            <Icon name="lock" size={16} />
            <p>Cobranças por Pix, boleto e cartão via Asaas chegam numa próxima fase. Por enquanto, os lançamentos são registros manuais.</p>
          </div>
        </Card>
      </div>

      {paying && (
        <PaymentDialog
          title={paying.type === 'receita' ? 'Registrar recebimento' : 'Registrar pagamento'}
          amountLabel={`${money(paying.amountCents)} · ${paying.description}`}
          confirmLabel={paying.type === 'receita' ? 'Confirmar recebimento' : 'Confirmar pagamento'}
          onClose={() => setPaying(null)}
          onConfirm={(method) => {
            markTransactionPaid(paying.id, method);
            toast(paying.type === 'receita' ? 'Recebimento registrado.' : 'Pagamento registrado.');
          }}
        />
      )}
    </div>
  );
}
