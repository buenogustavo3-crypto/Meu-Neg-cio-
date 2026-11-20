import { useMemo, useState } from 'react';
import { useStore } from '@/store/AppStore';
import { Avatar, Button, Card, CardHeader, EmptyState, PageHeader, Segmented, StatCard, copyText, useFeedback } from '@/components/ui';
import { AreaChart, BarChart, DonutChart, HBarList } from '@/components/charts/Charts';
import { inRange, monthKey, monthLabel, monthRange, todayISO, weekday, weekdayName } from '@/lib/dates';
import { integer, money, moneyCompact, PAYMENT_METHODS, percent, toCSV } from '@/lib/format';
import { attendance, byId, closedMonthsAverage, lastMonths, monthlyTotals, newClientsByMonth, serviceRanking } from '@/lib/metrics';
import type { PaymentMethod } from '@/types';

type Period = '3' | '6' | '12';

export function ReportsPage() {
  const { data } = useStore();
  const { toast } = useFeedback();
  const [period, setPeriod] = useState<Period>('6');
  const today = todayISO();
  const current = monthKey(today);
  const months = lastMonths(current, Number(period));
  const firstMonth = months[0] ?? current;
  const start = monthRange(firstMonth).start;
  const end = today;

  const totals = useMemo(() => monthlyTotals(data.transactions, months), [data.transactions, months.join()]);
  const income = totals.reduce((s, t) => s + t.income, 0);
  const expense = totals.reduce((s, t) => s + t.expense, 0);
  // Média só com meses fechados: o mês corrente ainda está em andamento e puxaria a média para baixo.
  const avgIncome = closedMonthsAverage(totals, current, (t) => t.income);
  const att = useMemo(() => attendance(data.appointments, start, end, today), [data.appointments, start, end, today]);
  const ranking = useMemo(() => serviceRanking(data.appointments, data.services, start, end), [data.appointments, data.services, start, end]);
  const serviceRevenue = ranking.reduce((s, r) => s + r.revenue, 0);
  const ticket = att.done ? Math.round(serviceRevenue / att.done) : 0;
  const newClients = newClientsByMonth(data.clients, months);

  const apptsPerMonth = months.map((k) => {
    const { start: s, end: e } = monthRange(k);
    return data.appointments.filter((a) => a.status === 'concluido' && inRange(a.date, s, e)).length;
  });

  const byWeekday = useMemo(() => {
    const counts = Array(7).fill(0) as number[];
    data.appointments.forEach((a) => {
      if (a.status === 'concluido' && inRange(a.date, start, end)) {
        const day = weekday(a.date);
        counts[day] = (counts[day] ?? 0) + 1;
      }
    });
    return [1, 2, 3, 4, 5, 6, 0].map((d) => ({ label: weekdayName(d), value: counts[d] ?? 0 })).filter((r) => r.value > 0);
  }, [data.appointments, start, end]);

  const methods = useMemo(() => {
    const acc = new Map<PaymentMethod, number>();
    data.transactions.forEach((t) => {
      if (t.type === 'receita' && t.status === 'pago' && t.method && t.paidDate && inRange(t.paidDate, start, end)) {
        acc.set(t.method, (acc.get(t.method) ?? 0) + t.amountCents);
      }
    });
    return [...acc.entries()].map(([m, value]) => ({ label: PAYMENT_METHODS[m], value })).sort((a, b) => b.value - a.value);
  }, [data.transactions, start, end]);

  const topClients = useMemo(() => {
    const clients = byId(data.clients);
    const acc = new Map<string, { total: number; visits: number }>();
    data.transactions.forEach((t) => {
      if (t.type === 'receita' && t.status === 'pago' && t.clientId && t.paidDate && inRange(t.paidDate, start, end)) {
        const row = acc.get(t.clientId) ?? { total: 0, visits: 0 };
        row.total += t.amountCents;
        if (t.appointmentId) row.visits += 1;
        acc.set(t.clientId, row);
      }
    });
    return [...acc.entries()]
      .map(([id, v]) => ({ client: clients.get(id), ...v }))
      .filter((r) => r.client)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [data.clients, data.transactions, start, end]);

  const firstWithData = totals.findIndex((t) => t.income > 0 || t.expense > 0);
  const missingHistory = firstWithData > 0;

  async function copyCsv() {
    const rows: (string | number)[][] = [
      ['Mês', 'Receitas (R$)', 'Despesas (R$)', 'Resultado (R$)', 'Atendimentos concluídos', 'Novos clientes'],
      ...totals.map((t, i) => [
        monthLabel(t.key, true),
        (t.income / 100).toFixed(2).replace('.', ','),
        (t.expense / 100).toFixed(2).replace('.', ','),
        (t.balance / 100).toFixed(2).replace('.', ','),
        apptsPerMonth[i] ?? 0,
        newClients[i] ?? 0,
      ]),
    ];
    const ok = await copyText(toCSV(rows));
    toast(ok ? 'Tabela copiada. Cole numa planilha (Excel, Google Planilhas).' : 'Não foi possível copiar.', ok ? 'ok' : 'bad');
  }

  return (
    <div className="page">
      <PageHeader
        title="Relatórios"
        description={`De ${monthLabel(firstMonth, true)} até hoje`}
        actions={
          <>
            <Segmented
              label="Período"
              value={period}
              onChange={setPeriod}
              size="sm"
              options={[
                { value: '3', label: '3 meses' },
                { value: '6', label: '6 meses' },
                { value: '12', label: '12 meses' },
              ]}
            />
            <Button icon="copy" onClick={copyCsv}>Copiar tabela</Button>
          </>
        }
      />

      {missingHistory && (
        <p className="notice notice--info small">
          Os dados de demonstração começam em {monthLabel(months[firstWithData] ?? firstMonth, true)}. Os meses anteriores aparecem zerados.
        </p>
      )}

      <div className="stats stats--3">
        <StatCard label="Faturamento" value={money(income)} icon="arrowDown" tone="ok" hint={avgIncome.months ? `Média de ${money(avgIncome.average)} por mês fechado (${avgIncome.months} ${avgIncome.months === 1 ? 'mês' : 'meses'})` : 'Ainda sem mês fechado no período'} />
        <StatCard label="Resultado (receitas − despesas)" value={money(income - expense)} icon="financeiro" tone={income - expense >= 0 ? 'accent' : 'bad'} hint={income ? `Margem de ${percent((income - expense) / income)}` : undefined} />
        <StatCard label="Atendimentos concluídos" value={integer(att.done)} icon="agenda" tone="info" hint={`Ticket médio de ${money(ticket)}`} />
        <StatCard label="Comparecimento" value={percent(att.rate)} icon="check" tone={att.rate >= 0.9 ? 'ok' : 'warn'} hint={`${att.noShow} faltas · ${att.canceled} cancelamentos`} />
        <StatCard label="Novos clientes" value={integer(newClients.reduce((s, n) => s + n, 0))} icon="clientes" tone="neutral" hint="Cadastrados no período" />
        <StatCard label="Despesas" value={money(expense)} icon="arrowUp" tone="bad" hint={income ? `${percent(expense / income)} do faturamento` : undefined} />
      </div>

      <Card>
        <CardHeader title="Faturamento e resultado por mês" subtitle="Linha contínua: receitas recebidas · tracejada: resultado após despesas (abaixo de zero é prejuízo)" />
        <AreaChart
          ariaLabel="Gráfico de linha com faturamento e resultado mensal"
          labels={totals.map((t) => monthLabel(t.key))}
          series={[
            { label: 'Receitas', values: totals.map((t) => t.income), color: '--chart-income' },
            { label: 'Resultado', values: totals.map((t) => t.balance), color: '--chart-2' },
          ]}
          format={money}
          formatAxis={moneyCompact}
          height={260}
        />
      </Card>

      <div className="grid-2">
        <Card>
          <CardHeader title="Receita por serviço" subtitle="Atendimentos concluídos no período" />
          {ranking.length ? (
            <HBarList
              format={money}
              rows={ranking.slice(0, 8).map((r) => ({
                label: r.service.name,
                value: r.revenue,
                detail: `${r.count}× · ${percent(serviceRevenue ? r.revenue / serviceRevenue : 0)} do total · margem ${money(r.margin)}`,
                color: `--svc-${r.service.color}`,
              }))}
            />
          ) : (
            <EmptyState title="Sem atendimentos concluídos no período" />
          )}
        </Card>
        <Card>
          <CardHeader title="Atendimentos por mês" subtitle="Concluídos" />
          <BarChart
            ariaLabel="Gráfico de barras com atendimentos concluídos por mês"
            labels={months.map((k) => monthLabel(k))}
            series={[{ label: 'Atendimentos', values: apptsPerMonth, color: '--chart-income' }]}
            format={(v) => `${integer(v)} atendimentos`}
            formatAxis={(v) => integer(v)}
            height={220}
          />
        </Card>
      </div>

      <div className="grid-3">
        <Card>
          <CardHeader title="Melhores clientes" subtitle="Por valor pago no período" />
          {topClients.length ? (
            <ol className="rank">
              {topClients.map((r, i) => (
                <li key={r.client!.id}>
                  <span className="rank__pos">{i + 1}</span>
                  <Avatar name={r.client!.name} size="sm" />
                  <span className="rank__name">
                    {r.client!.name}
                    <small>{r.visits} {r.visits === 1 ? 'atendimento' : 'atendimentos'}</small>
                  </span>
                  <strong className="num">{money(r.total)}</strong>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState title="Sem recebimentos no período" />
          )}
        </Card>
        <Card>
          <CardHeader title="Dias mais movimentados" subtitle="Atendimentos concluídos" />
          {byWeekday.length ? <HBarList format={(v) => `${integer(v)}`} rows={byWeekday} /> : <EmptyState title="Sem dados no período" />}
        </Card>
        <Card>
          <CardHeader title="Formas de pagamento" subtitle="Receitas recebidas" />
          {methods.length ? <DonutChart data={methods} format={moneyCompact} centerLabel="Recebido" ariaLabel="Receitas por forma de pagamento" /> : <EmptyState title="Sem recebimentos no período" />}
        </Card>
      </div>

      <Card>
        <CardHeader title="Resumo mensal" subtitle="Use “Copiar tabela” para levar estes números a uma planilha" />
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Mês</th>
                <th className="num">Receitas</th>
                <th className="num">Despesas</th>
                <th className="num">Resultado</th>
                <th className="num">Atendimentos</th>
                <th className="num">Novos clientes</th>
              </tr>
            </thead>
            <tbody>
              {totals.map((t, i) => (
                <tr key={t.key} className={t.key === current ? 'is-current' : ''}>
                  <td>{monthLabel(t.key, true)}{t.key === current ? ' (parcial)' : ''}</td>
                  <td className="num">{money(t.income)}</td>
                  <td className="num">{money(t.expense)}</td>
                  <td className={`num strong ${t.balance < 0 ? 'text-bad' : ''}`}>{money(t.balance)}</td>
                  <td className="num">{apptsPerMonth[i] ?? 0}</td>
                  <td className="num">{newClients[i] ?? 0}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total</td>
                <td className="num">{money(income)}</td>
                <td className="num">{money(expense)}</td>
                <td className="num strong">{money(income - expense)}</td>
                <td className="num">{apptsPerMonth.reduce((s, n) => s + n, 0)}</td>
                <td className="num">{newClients.reduce((s, n) => s + n, 0)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>
    </div>
  );
}
