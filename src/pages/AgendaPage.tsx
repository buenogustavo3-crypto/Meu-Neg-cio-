import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import type { Appointment, Weekday } from '@/types';
import { useStore } from '@/store/AppStore';
import { useForms } from '@/features/FormsHost';
import { Badge, Button, Chip, EmptyState, PageHeader, SearchInput, Segmented } from '@/components/ui';
import { Icon } from '@/components/icons';
import { useMediaQuery } from '@/hooks/useLayout';
import { addDays, formatDate, formatDateLong, minToTime, nowMinutes, parseISO, startOfWeek, timeToMin, todayISO, weekday, weekdayShort } from '@/lib/dates';
import { capitalize, duration, matches, money } from '@/lib/format';
import { APPOINTMENT_STATUS } from '@/lib/labels';
import { byId } from '@/lib/metrics';

type View = 'semana' | 'dia' | 'lista';
type Filter = 'todos' | 'abertos' | 'concluidos' | 'cancelados';

const HOUR_PX = 60;

export function AgendaPage() {
  const { data } = useStore();
  const forms = useForms();
  const isWide = useMediaQuery('(min-width: 900px)');
  const today = todayISO();
  const [view, setView] = useState<View>(isWide ? 'semana' : 'dia');
  const [anchor, setAnchor] = useState(today);
  const [filter, setFilter] = useState<Filter>('todos');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isWide && view === 'semana') setView('dia');
  }, [isWide, view]);

  const clients = byId(data.clients);
  const services = byId(data.services);
  const hours = data.settings.hours;

  const visible = useMemo(
    () =>
      data.appointments.filter((a) => {
        if (filter === 'abertos' && !(a.status === 'agendado' || a.status === 'confirmado')) return false;
        if (filter === 'concluidos' && a.status !== 'concluido') return false;
        if (filter === 'cancelados' && !(a.status === 'cancelado' || a.status === 'faltou')) return false;
        if (query && !matches(query, clients.get(a.clientId)?.name, services.get(a.serviceId)?.name)) return false;
        return true;
      }),
    [data.appointments, filter, query, clients, services],
  );

  const weekStart = startOfWeek(anchor);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekEnd = addDays(weekStart, 6);
  const openDays = weekDays.filter((d) => hours[weekday(d) as Weekday].open || visible.some((a) => a.date === d));
  const openHours = Object.values(hours).filter((h) => h.open);
  const dayStart = Math.floor(Math.min(...openHours.map((h) => timeToMin(h.start)), 9 * 60) / 60) * 60;
  const dayEnd = Math.ceil(Math.max(...openHours.map((h) => timeToMin(h.end)), 18 * 60) / 60) * 60;

  const step = view === 'semana' ? 7 : view === 'dia' ? 1 : 14;
  const periodLabel =
    view === 'semana'
      ? `${formatDate(weekStart)} a ${formatDate(weekEnd, true)}`
      : view === 'dia'
        ? capitalize(formatDateLong(anchor))
        : `${formatDate(anchor)} a ${formatDate(addDays(anchor, 13), true)}`;

  const byDate = (d: string) => visible.filter((a) => a.date === d).sort((a, b) => a.start.localeCompare(b.start));
  const weekCount = visible.filter((a) => a.date >= weekStart && a.date <= weekEnd && a.status !== 'cancelado').length;
  const weekRevenue = visible
    .filter((a) => a.date >= weekStart && a.date <= weekEnd && a.status !== 'cancelado' && a.status !== 'faltou')
    .reduce((s, a) => s + a.priceCents, 0);

  function createAt(date: string, e: MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const minutes = dayStart + ((e.clientY - rect.top) / HOUR_PX) * 60;
    const slot = data.settings.slotMinutes;
    const start = Math.max(dayStart, Math.floor(minutes / slot) * slot);
    forms.openAppointment({ date, start: minToTime(start) });
  }

  const renderColumn = (date: string) => {
    const items = byDate(date);
    const h = hours[weekday(date) as Weekday];
    const closedTop = h.open ? ((timeToMin(h.start) - dayStart) / 60) * HOUR_PX : 0;
    const closedBottom = h.open ? ((dayEnd - timeToMin(h.end)) / 60) * HOUR_PX : 0;
    const nowTop = ((nowMinutes() - dayStart) / 60) * HOUR_PX;
    return (
      <div
        className="cal-col__body"
        style={{ height: ((dayEnd - dayStart) / 60) * HOUR_PX }}
        onClick={(e) => e.target === e.currentTarget && createAt(date, e)}
        title="Clique num horário livre para agendar"
      >
        {!h.open && <div className="cal-closed" style={{ top: 0, bottom: 0 }}><span>Fechado</span></div>}
        {h.open && closedTop > 0 && <div className="cal-closed" style={{ top: 0, height: closedTop }} />}
        {h.open && closedBottom > 0 && <div className="cal-closed" style={{ bottom: 0, height: closedBottom }} />}
        {date === today && nowTop > 0 && nowTop < ((dayEnd - dayStart) / 60) * HOUR_PX && (
          <div className="cal-now" style={{ top: nowTop }} aria-hidden="true" />
        )}
        {items.map((a) => (
          <EventBlock key={a.id} appt={a} top={((timeToMin(a.start) - dayStart) / 60) * HOUR_PX} height={(a.durationMin / 60) * HOUR_PX} clientName={clients.get(a.clientId)?.name} serviceName={services.get(a.serviceId)?.name} color={services.get(a.serviceId)?.color} onOpen={() => forms.openAppointmentDetail(a.id)} />
        ))}
      </div>
    );
  };

  const hourMarks = Array.from({ length: (dayEnd - dayStart) / 60 }, (_, i) => dayStart + i * 60);

  return (
    <div className="page">
      <PageHeader
        title="Agenda"
        description={view === 'semana' ? `${weekCount} atendimentos na semana · ${money(weekRevenue)} previstos` : 'Toque num horário para ver detalhes, concluir ou receber'}
        actions={<Button variant="primary" icon="plus" onClick={() => forms.openAppointment({ date: anchor >= today ? anchor : today })}>Novo agendamento</Button>}
      />

      <div className="toolbar">
        <div className="toolbar__row">
          <div className="period-nav">
            <Button iconOnly icon="chevronLeft" onClick={() => setAnchor(addDays(anchor, -step))}>Período anterior</Button>
            <Button size="sm" onClick={() => setAnchor(today)} disabled={anchor === today}>Hoje</Button>
            <Button iconOnly icon="chevronRight" onClick={() => setAnchor(addDays(anchor, step))}>Próximo período</Button>
            <span className="period-nav__label" aria-live="polite">{periodLabel}</span>
          </div>
          <Segmented
            label="Visualização"
            value={view}
            onChange={setView}
            size="sm"
            options={[
              ...(isWide ? [{ value: 'semana' as View, label: 'Semana', icon: 'columns' as const }] : []),
              { value: 'dia', label: 'Dia', icon: 'day' },
              { value: 'lista', label: 'Lista', icon: 'list' },
            ]}
          />
        </div>
        <div className="toolbar__row">
          <div className="chips" role="group" aria-label="Filtrar por situação">
            <Chip active={filter === 'todos'} onClick={() => setFilter('todos')}>Todos</Chip>
            <Chip active={filter === 'abertos'} onClick={() => setFilter('abertos')}>A atender</Chip>
            <Chip active={filter === 'concluidos'} onClick={() => setFilter('concluidos')}>Concluídos</Chip>
            <Chip active={filter === 'cancelados'} onClick={() => setFilter('cancelados')}>Cancelados e faltas</Chip>
          </div>
          <SearchInput value={query} onChange={setQuery} placeholder="Filtrar por cliente ou serviço" label="Filtrar agenda" />
        </div>
      </div>

      {view === 'semana' && (
        <div className="cal card">
          <div className="cal__scroll">
            <div className="cal__grid" style={{ gridTemplateColumns: `56px repeat(${openDays.length}, minmax(120px, 1fr))` }}>
              <div className="cal__corner" />
              {openDays.map((d) => (
                <button key={d} type="button" className={`cal__dayhead ${d === today ? 'is-today' : ''}`} onClick={() => { setAnchor(d); setView('dia'); }}>
                  <span>{weekdayShort(d)}</span>
                  <strong>{parseISO(d).getDate()}</strong>
                  <small>{byDate(d).filter((a) => a.status !== 'cancelado').length || ''}</small>
                </button>
              ))}
              <div className="cal__hours">
                {hourMarks.map((m) => <span key={m} style={{ height: HOUR_PX }}>{minToTime(m)}</span>)}
              </div>
              {openDays.map((d) => (
                <div key={d} className={`cal-col ${d === today ? 'is-today' : ''}`} style={{ backgroundSize: `100% ${HOUR_PX}px` }}>
                  {renderColumn(d)}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {view === 'dia' && (
        <>
          <div className="day-strip" role="tablist" aria-label="Dias da semana">
            {weekDays.map((d) => {
              const n = byDate(d).filter((a) => a.status !== 'cancelado').length;
              return (
                <button key={d} type="button" role="tab" aria-selected={d === anchor} className={`day-strip__day ${d === anchor ? 'is-on' : ''} ${d === today ? 'is-today' : ''}`} onClick={() => setAnchor(d)}>
                  <span>{weekdayShort(d)}</span>
                  <strong>{parseISO(d).getDate()}</strong>
                  <small>{n ? `${n}` : '·'}</small>
                </button>
              );
            })}
          </div>
          <div className="cal card cal--day">
            <div className="cal__grid" style={{ gridTemplateColumns: '56px 1fr' }}>
              <div className="cal__hours">
                {hourMarks.map((m) => <span key={m} style={{ height: HOUR_PX }}>{minToTime(m)}</span>)}
              </div>
              <div className={`cal-col ${anchor === today ? 'is-today' : ''}`} style={{ backgroundSize: `100% ${HOUR_PX}px` }}>
                {renderColumn(anchor)}
              </div>
            </div>
          </div>
        </>
      )}

      {view === 'lista' && <ListView from={anchor} days={14} byDate={byDate} clients={clients} services={services} onOpen={forms.openAppointmentDetail} today={today} />}
    </div>
  );
}

interface EventProps {
  appt: Appointment;
  top: number;
  height: number;
  clientName?: string;
  serviceName?: string;
  color?: string;
  onOpen: () => void;
}

function EventBlock({ appt, top, height, clientName, serviceName, color = 'c1', onOpen }: EventProps) {
  const st = APPOINTMENT_STATUS[appt.status];
  const end = minToTime(timeToMin(appt.start) + appt.durationMin);
  const compact = height < 50;
  return (
    <button
      type="button"
      className={`event svc--${color} event--${appt.status} ${compact ? 'event--compact' : ''}`}
      style={{ top: top + 1, height: Math.max(22, height - 2) }}
      onClick={onOpen}
      aria-label={`${appt.start} a ${end}, ${clientName}, ${serviceName}, ${st.label}`}
    >
      <span className="event__time">{appt.start}{!compact && `–${end}`}</span>
      <strong className="event__client">{clientName ?? 'Cliente removido'}</strong>
      {!compact && <span className="event__svc">{serviceName}</span>}
      {appt.status === 'concluido' && <Icon name="check" size={14} className="event__check" />}
    </button>
  );
}

interface ListProps {
  from: string;
  days: number;
  byDate: (d: string) => Appointment[];
  clients: Map<string, { name: string; phone: string }>;
  services: Map<string, { name: string; color: string }>;
  onOpen: (id: string) => void;
  today: string;
}

function ListView({ from, days, byDate, clients, services, onOpen, today }: ListProps) {
  const dates = Array.from({ length: days }, (_, i) => addDays(from, i)).filter((d) => byDate(d).length);
  if (!dates.length) {
    return <EmptyState icon="agenda" title="Nenhum agendamento no período" description="Mude o período ou os filtros para ver outros dias." />;
  }
  return (
    <div className="agenda-list">
      {dates.map((d) => (
        <section key={d} className="agenda-list__day card">
          <h2 className={`agenda-list__date ${d === today ? 'is-today' : ''}`}>
            <span className="agenda-list__label">{d === today ? `Hoje · ${formatDateLong(d)}` : capitalize(formatDateLong(d))}</span>
            <span className="agenda-list__count">{byDate(d).length} {byDate(d).length === 1 ? 'horário' : 'horários'}</span>
          </h2>
          <ul className="timeline">
            {byDate(d).map((a) => {
              const st = APPOINTMENT_STATUS[a.status];
              const s = services.get(a.serviceId);
              return (
                <li key={a.id}>
                  <button type="button" className="timeline__item" onClick={() => onOpen(a.id)}>
                    <span className="timeline__time">
                      {a.start}
                      <small>{duration(a.durationMin)}</small>
                    </span>
                    <span className={`timeline__bar svc--${s?.color ?? 'c1'}`} />
                    <span className="timeline__body">
                      <strong>{clients.get(a.clientId)?.name ?? 'Cliente removido'}</strong>
                      <span>{s?.name} · {money(a.priceCents)}</span>
                    </span>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
