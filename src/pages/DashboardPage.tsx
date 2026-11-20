import { useMemo, useState } from 'react';
import type { RouteKey } from '@/app/routes';
import { useStore } from '@/store/AppStore';
import { useForms } from '@/features/FormsHost';
import { Badge, Button, Card, CardHeader, EmptyState, PageHeader, ProgressBar, StatCard, useFeedback } from '@/components/ui';
import { BarChart, HBarList } from '@/components/charts/Charts';
import { Icon } from '@/components/icons';
import { PaymentDialog } from '@/features/finance/TransactionForm';
import { addDays, addMonths, diffDays, monthKey, monthLabel, monthRange, minToTime, relativeDay, timeToMin, todayISO } from '@/lib/dates';
import { integer, money, moneyCompact, percent } from '@/lib/format';
import { APPOINTMENT_STATUS, txStatusInfo } from '@/lib/labels';
import { byId, lastMonths, monthSummary, monthlyTotals, openAmounts, serviceRanking } from '@/lib/metrics';
import type { Transaction } from '@/types';

export function DashboardPage({ onNavigate }: { onNavigate: (key: RouteKey) => void }) {
  const { data, markTransactionPaid } = useStore();
  const forms = useForms();
  const { toast } = useFeedback();
  const [paying, setPaying] = useState<Transaction | null>(null);
  const today = todayISO();
  const current = monthKey(today);
  const clients = byId(data.clients);
  const services = byId(data.services);

  const summary = useMemo(() => monthSummary(data.transactions, current), [data.transactions, current]);
  const months = lastMonths(current, 6);
  const series = useMemo(() => monthlyTotals(data.transactions, months), [data.transactions, months.join()]);
  const { start, end } = monthRange(current);
  // Cada pendência entra uma única vez: "overdue" é parte do total, nunca algo a somar.
  const receivable = useMemo(() => openAmounts(data.transactions, 'receita', end, today), [data.transactions, end, today]);
  const payable = useMemo(() => openAmounts(data.transactions, 'despesa', end, today), [data.transactions, end, today]);
  const ranking = useMemo(() => serviceRanking(data.appointments, data.services, start, end).slice(0, 5), [data.appointments, data.services, start, end]);

  const todayAppts = data.appointments
    .filter((a) => a.date === today && a.status !== 'cancelado')
    .sort((a, b) => a.start.localeCompare(b.start));
  const doneToday = todayAppts.filter((a) => a.status === 'concluido').length;

  const upcomingBills = data.transactions
    .filter((t) => t.status === 'pendente' && t.dueDate <= addDays(today, 7))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 6);
  const overdueCount = data.transactions.filter((t) => t.status === 'pendente' && t.dueDate < today).length;

  const activeClients = data.clients.filter((c) => c.status === 'ativo').length;
  const newThisMonth = data.clients.filter((c) => monthKey(c.createdAt) === current).length;

  // Comparação justa: mesmo período do mês anterior (até o mesmo dia).
  const dayOfMonth = Number(today.slice(8, 10));
  const prevSamePeriod = data.transactions
    .filter((t) => t.type === 'receita' && t.status === 'pago' && t.paidDate && monthKey(t.paidDate) === addMonths(current, -1) && Number(t.paidDate.slice(8, 10)) <= dayOfMonth)
    .reduce((s, t) => s + t.amountCents, 0);
  const growth = prevSamePeriod ? summary.incomePaid / prevSamePeriod - 1 : 0;

  const goal = data.settings.monthlyGoalCents;
  const daysInMonth = diffDays(end, start) + 1;
  const projected = Math.round((summary.incomePaid / Math.max(1, dayOfMonth)) * daysInMonth);
  const firstName = data.settings.ownerName.split(' ')[0];
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const nextAppt = todayAppts.find((a) => (a.status === 'agendado' || a.status === 'confirmado') && timeToMin(a.start) + a.durationMin > nowMin);

  return (
    <div className="page">
      <PageHeader
        title={`Olá, ${firstName}`}
        description={
          todayAppts.length
            ? `Hoje você tem ${todayAppts.length} ${todayAppts.length === 1 ? 'atendimento' : 'atendimentos'}${nextAppt ? `. O próximo é às ${nextAppt.start}.` : '.'}`
            : 'Nenhum atendimento marcado para hoje.'
        }
        actions={<Button variant="primary" icon="plus" onClick={() => forms.openAppointment({ date: today })}>Novo agendamento</Button>}
      />

      {overdueCount > 0 && (
        <button type="button" className="alert-strip" onClick={() => onNavigate('financeiro')}>
          <Icon name="alert" size={18} />
          <span>
            {overdueCount === 1 ? 'Há 1 conta vencida' : `Há ${overdueCount} contas vencidas`} sem baixa
            {payable.overdue ? ` · ${money(payable.overdue)} a pagar` : ''}
            {receivable.overdue ? ` · ${money(receivable.overdue)} a receber` : ''}
          </span>
          <span className="alert-strip__go">Ver no Financeiro <Icon name="chevronRight" size={16} /></span>
        </button>
      )}

      <div className="stats">
        <StatCard
          label={`Faturamento de ${monthLabel(current, true).split(' ')[0]}`}
          value={money(summary.incomePaid)}
          icon="financeiro"
          tone="accent"
          hint={
            prevSamePeriod ? (
              <span className={growth >= 0 ? 'text-ok' : 'text-bad'}>
                <Icon name={growth >= 0 ? 'arrowUp' : 'arrowDown'} size={14} /> {percent(Math.abs(growth))} vs. mesmo período do mês anterior
              </span>
            ) : 'Recebido no mês'
          }
          onClick={() => onNavigate('financeiro')}
        />
        <StatCard
          label="A receber"
          value={money(receivable.total)}
          icon="clock"
          tone={receivable.overdue ? 'warn' : 'neutral'}
          hint={receivable.overdue ? `Inclui ${money(receivable.overdue)} em atraso` : 'Pendentes até o fim do mês'}
          onClick={() => onNavigate('financeiro')}
        />
        <StatCard
          label="Atendimentos hoje"
          value={integer(todayAppts.length)}
          icon="agenda"
          tone="info"
          hint={`${doneToday} concluídos · ${todayAppts.length - doneToday} a fazer`}
          onClick={() => onNavigate('agenda')}
        />
        <StatCard
          label="Clientes ativos"
          value={integer(activeClients)}
          icon="clientes"
          tone="ok"
          hint={newThisMonth ? `${newThisMonth} ${newThisMonth === 1 ? 'novo' : 'novos'} este mês` : 'Nenhum cadastro novo no mês'}
          onClick={() => onNavigate('clientes')}
        />
      </div>

      <div className="grid-2-1">
        <Card>
          <CardHeader title="Receitas e despesas" subtitle="Valores recebidos e pagos nos últimos 6 meses" />
          <BarChart
            ariaLabel="Gráfico de barras com receitas e despesas por mês"
            labels={series.map((s) => monthLabel(s.key))}
            series={[
              { label: 'Receitas', values: series.map((s) => s.income), color: '--chart-income' },
              { label: 'Despesas', values: series.map((s) => s.expense), color: '--chart-expense' },
            ]}
            format={money}
            formatAxis={moneyCompact}
          />
        </Card>
        <Card className="goal-card">
          <CardHeader title="Meta do mês" subtitle={monthLabel(current, true)} actions={<Button size="sm" variant="ghost" onClick={() => onNavigate('configuracoes')}>Ajustar</Button>} />
          <div className="goal">
            <div className="goal__numbers">
              <strong>{money(summary.incomePaid)}</strong>
              <span>de {money(goal)}</span>
            </div>
            <ProgressBar value={summary.incomePaid} max={goal} label="Progresso da meta" />
            <dl className="goal__facts">
              <div><dt>Atingido</dt><dd>{percent(goal ? summary.incomePaid / goal : 0)}</dd></div>
              <div><dt>Falta</dt><dd>{money(Math.max(0, goal - summary.incomePaid))}</dd></div>
              <div><dt>Projeção do mês</dt><dd className={projected >= goal ? 'text-ok' : ''}>{money(projected)}</dd></div>
            </dl>
            <p className="muted small">Projeção pelo ritmo médio diário até hoje ({dayOfMonth} de {daysInMonth} dias).</p>
          </div>
        </Card>
      </div>

      <div className="grid-2">
        <Card>
          <CardHeader title="Agenda de hoje" subtitle={`${todayAppts.length} ${todayAppts.length === 1 ? 'horário' : 'horários'}`} actions={<Button size="sm" variant="ghost" onClick={() => onNavigate('agenda')}>Abrir agenda</Button>} />
          {todayAppts.length ? (
            <ul className="timeline">
              {todayAppts.map((a) => {
                const st = APPOINTMENT_STATUS[a.status];
                const s = services.get(a.serviceId);
                const isNext = nextAppt?.id === a.id;
                return (
                  <li key={a.id}>
                    <button type="button" className={`timeline__item ${isNext ? 'is-next' : ''}`} onClick={() => forms.openAppointmentDetail(a.id)}>
                      <span className="timeline__time">
                        {a.start}
                        <small>{minToTime(timeToMin(a.start) + a.durationMin)}</small>
                      </span>
                      <span className={`timeline__bar svc--${s?.color ?? 'c1'}`} />
                      <span className="timeline__body">
                        <strong>{clients.get(a.clientId)?.name ?? 'Cliente removido'}</strong>
                        <span>{s?.name}</span>
                      </span>
                      <Badge tone={st.tone}>{isNext ? 'Próximo' : st.label}</Badge>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon="agenda" title="Dia livre" description="Nenhum horário marcado para hoje." action={<Button icon="plus" onClick={() => forms.openAppointment({ date: today })}>Agendar</Button>} />
          )}
        </Card>

        <Card>
          <CardHeader title="Contas dos próximos 7 dias" subtitle="Inclui vencidas sem baixa" actions={<Button size="sm" variant="ghost" onClick={() => onNavigate('financeiro')}>Ver todas</Button>} />
          {upcomingBills.length ? (
            <ul className="bill-list">
              {upcomingBills.map((t) => {
                const st = txStatusInfo(t.status, t.dueDate, today);
                return (
                  <li key={t.id} className="bill">
                    <span className={`bill__icon bill__icon--${t.type}`}>
                      <Icon name={t.type === 'receita' ? 'arrowDown' : 'arrowUp'} size={16} />
                    </span>
                    <span className="bill__body">
                      <strong>{t.description}</strong>
                      <span>
                        {relativeDay(t.dueDate, today)} · <Badge tone={st.tone}>{st.label}</Badge>
                      </span>
                    </span>
                    <span className={`bill__amount ${t.type === 'receita' ? 'text-ok' : ''}`}>{t.type === 'despesa' ? '−' : '+'}{money(t.amountCents)}</span>
                    <Button size="sm" onClick={() => setPaying(t)}>{t.type === 'receita' ? 'Receber' : 'Pagar'}</Button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon="check" title="Tudo em dia" description="Nenhuma conta vence nos próximos 7 dias." />
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title="Serviços que mais faturaram no mês" subtitle={`Atendimentos concluídos em ${monthLabel(current, true)}`} actions={<Button size="sm" variant="ghost" onClick={() => onNavigate('relatorios')}>Relatórios</Button>} />
        {ranking.length ? (
          <HBarList
            format={money}
            rows={ranking.map((r) => ({
              label: r.service.name,
              value: r.revenue,
              detail: `${r.count} ${r.count === 1 ? 'atendimento' : 'atendimentos'} · margem ${money(r.margin)}`,
              color: `--svc-${r.service.color}`,
            }))}
          />
        ) : (
          <EmptyState icon="relatorios" title="Sem atendimentos concluídos no mês" />
        )}
      </Card>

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
