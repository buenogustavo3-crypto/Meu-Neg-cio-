import { useId, useMemo, useState, type FormEvent } from 'react';
import type { Appointment, AppointmentStatus, Weekday } from '@/types';
import { Button, Modal, MoneyInput, Select, TextArea, TextInput, useFeedback } from '@/components/ui';
import { Icon } from '@/components/icons';
import { useStore } from '@/store/AppStore';
import { duration, money } from '@/lib/format';
import { formatDate, minToTime, timeToMin, todayISO, weekday } from '@/lib/dates';
import { byId, findConflicts } from '@/lib/metrics';
import { APPOINTMENT_STATUS } from '@/lib/labels';
import { ClientForm } from '../clients/ClientForm';

interface Props {
  appointment?: Appointment;
  initial?: Partial<Appointment>;
  onClose: () => void;
}

const DURATIONS = Array.from({ length: 16 }, (_, i) => (i + 1) * 15);

export function AppointmentForm({ appointment, initial, onClose }: Props) {
  const { data, saveAppointment } = useStore();
  const { toast } = useFeedback();
  const formId = useId();
  const base = appointment ?? initial ?? {};
  const [clientId, setClientId] = useState(base.clientId ?? '');
  const [serviceId, setServiceId] = useState(base.serviceId ?? '');
  const [date, setDate] = useState(base.date ?? todayISO());
  const [start, setStart] = useState(base.start ?? '09:00');
  const [durationMin, setDurationMin] = useState(base.durationMin ?? 60);
  const [price, setPrice] = useState<number | null>(base.priceCents ?? null);
  const [status, setStatus] = useState<AppointmentStatus>(base.status ?? 'agendado');
  const [notes, setNotes] = useState(base.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [overrideWarning, setOverrideWarning] = useState(false);
  const [creatingClient, setCreatingClient] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Atendimento já lançado no financeiro: continua concluído, e o valor recebido só muda pelo Financeiro.
  const linkedTx = appointment?.transactionId ? data.transactions.find((t) => t.id === appointment.transactionId) : undefined;
  const priceLocked = linkedTx?.status === 'pago';

  const services = byId(data.services);
  const clientOptions = useMemo(
    () =>
      data.clients
        .filter((c) => c.status === 'ativo' || c.id === clientId)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        .map((c) => ({ value: c.id, label: c.name })),
    [data.clients, clientId],
  );
  const serviceOptions = data.services
    .filter((s) => s.active || s.id === serviceId)
    .map((s) => ({ value: s.id, label: `${s.name} · ${duration(s.durationMin)} · ${money(s.priceCents)}` }));

  const hours = data.settings.hours[weekday(date) as Weekday];
  const end = minToTime(timeToMin(start) + durationMin);
  const conflicts = date && start ? findConflicts(data.appointments, { id: appointment?.id ?? '', date, start, durationMin }) : [];
  const outsideHours = !hours.open || timeToMin(start) < timeToMin(hours.start) || timeToMin(end) > timeToMin(hours.end);
  const clientsById = byId(data.clients);
  const warnings: string[] = [];
  if (conflicts.length) {
    warnings.push(
      `Conflita com ${conflicts
        .map((c) => `${clientsById.get(c.clientId)?.name ?? 'cliente'} (${c.start}–${minToTime(timeToMin(c.start) + c.durationMin)})`)
        .join(', ')}.`,
    );
  }
  if (outsideHours) {
    warnings.push(hours.open ? `Fora do horário de atendimento (${hours.start}–${hours.end}).` : 'O negócio está fechado neste dia da semana.');
  }

  function chooseService(id: string) {
    setServiceId(id);
    const s = services.get(id);
    if (s) {
      setDurationMin(s.durationMin);
      setPrice(s.priceCents);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!clientId) errs.clientId = 'Escolha o cliente.';
    if (!serviceId) errs.serviceId = 'Escolha o serviço.';
    if (!date) errs.date = 'Informe a data.';
    if (!/^\d{2}:\d{2}$/.test(start)) errs.start = 'Informe o horário de início.';
    if (price == null) errs.price = 'Informe o valor.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (warnings.length && !overrideWarning) {
      setOverrideWarning(true);
      return;
    }
    const result = saveAppointment({
      id: appointment?.id,
      clientId,
      serviceId,
      date,
      start,
      durationMin,
      priceCents: price!,
      status,
      notes: notes.trim() || undefined,
    });
    if (!result.ok) {
      setSubmitError(result.error);
      return;
    }
    toast(appointment ? 'Agendamento atualizado.' : `Agendado para ${formatDate(date)} às ${start}.`);
    onClose();
  }

  const needsConfirm = warnings.length > 0 && overrideWarning;

  return (
    <>
      <Modal
        open
        title={appointment ? 'Editar agendamento' : 'Novo agendamento'}
        onClose={onClose}
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button variant="primary" type="submit" form={formId} icon="check">
              {needsConfirm ? 'Agendar mesmo assim' : appointment ? 'Salvar alterações' : 'Agendar'}
            </Button>
          </>
        }
      >
        <form id={formId} className="form-grid" onSubmit={submit} noValidate>
          <div className="span-2 field-with-action">
            <Select
              label="Cliente"
              required
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              options={clientOptions}
              placeholder="Selecione o cliente"
              error={errors.clientId}
            />
            <Button variant="ghost" size="sm" icon="plus" onClick={() => setCreatingClient(true)}>Novo cliente</Button>
          </div>
          <Select
            label="Serviço"
            required
            value={serviceId}
            onChange={(e) => chooseService(e.target.value)}
            options={serviceOptions}
            placeholder="Selecione o serviço"
            error={errors.serviceId}
            fieldClass="span-2"
          />
          <TextInput label="Data" type="date" required value={date} onChange={(e) => { setDate(e.target.value); setOverrideWarning(false); }} error={errors.date} />
          <TextInput
            label="Início"
            type="time"
            required
            step={data.settings.slotMinutes * 60}
            value={start}
            onChange={(e) => { setStart(e.target.value); setOverrideWarning(false); }}
            error={errors.start}
            hint={`Término previsto às ${end}`}
          />
          <Select
            label="Duração"
            value={String(durationMin)}
            onChange={(e) => { setDurationMin(Number(e.target.value)); setOverrideWarning(false); }}
            options={DURATIONS.map((d) => ({ value: String(d), label: duration(d) }))}
          />
          <MoneyInput
            key={serviceId}
            label="Valor"
            required
            valueCents={price}
            onChange={setPrice}
            error={errors.price}
            disabled={priceLocked}
            hint={priceLocked ? 'Valor já recebido. Para corrigir, edite o lançamento no Financeiro.' : undefined}
          />
          <Select
            label="Situação"
            value={status}
            onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
            options={
              linkedTx
                ? [{ value: 'concluido', label: 'Concluído' }]
                : [
                    { value: 'agendado', label: 'Agendado' },
                    { value: 'confirmado', label: 'Confirmado pelo cliente' },
                    ...(appointment && !['agendado', 'confirmado'].includes(appointment.status)
                      ? [{ value: appointment.status, label: APPOINTMENT_STATUS[appointment.status].label }]
                      : []),
                  ]
            }
            hint={
              linkedTx
                ? 'Este atendimento já tem lançamento no Financeiro e continua concluído.'
                : 'Para concluir, cancelar ou marcar falta, use os botões no detalhe do agendamento.'
            }
            fieldClass="span-2"
          />
          <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} fieldClass="span-2" />
          {submitError && (
            <div className="span-2 notice notice--bad" role="alert">
              <Icon name="alert" size={18} />
              <p>{submitError}</p>
            </div>
          )}
          {warnings.length > 0 && (
            <div className={`span-2 notice ${needsConfirm ? 'notice--bad' : 'notice--warn'}`} role="alert">
              <Icon name="alert" size={18} />
              <div>
                {warnings.map((w) => <p key={w}>{w}</p>)}
                {needsConfirm && <p><b>Toque em “Agendar mesmo assim” para confirmar.</b></p>}
              </div>
            </div>
          )}
        </form>
      </Modal>
      {creatingClient && <ClientForm onClose={() => setCreatingClient(false)} onSaved={(c) => setClientId(c.id)} />}
    </>
  );
}
