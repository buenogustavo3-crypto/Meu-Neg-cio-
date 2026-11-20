import { useState } from 'react';
import type { ID } from '@/types';
import { Avatar, Badge, Button, KeyValue, Modal, copyText, useFeedback } from '@/components/ui';
import { useStore } from '@/store/AppStore';
import { APPOINTMENT_STATUS, txStatusInfo } from '@/lib/labels';
import { duration, money, PAYMENT_METHODS } from '@/lib/format';
import { formatDate, formatDateLong, minToTime, timeToMin, todayISO } from '@/lib/dates';
import { fillTemplate } from '@/lib/metrics';
import { PaymentDialog } from '../finance/TransactionForm';

interface Props {
  id: ID;
  onClose: () => void;
  onEdit: (id: ID) => void;
}

export function AppointmentDetail({ id, onClose, onEdit }: Props) {
  const { data, setAppointmentStatus, completeAppointment, markTransactionPaid, removeAppointment } = useStore();
  const { toast, confirm } = useFeedback();
  /** Mostra a confirmação ou, se a operação foi recusada, o motivo. */
  const report = (result: { ok: true } | { ok: false; error: string }, message: string, tone: 'ok' | 'info' = 'ok') =>
    toast(result.ok ? message : result.error, result.ok ? tone : 'bad');
  const [paying, setPaying] = useState<null | 'complete' | 'pay'>(null);
  const appt = data.appointments.find((a) => a.id === id);
  if (!appt) return null;
  const client = data.clients.find((c) => c.id === appt.clientId);
  const service = data.services.find((s) => s.id === appt.serviceId);
  const tx = appt.transactionId ? data.transactions.find((t) => t.id === appt.transactionId) : undefined;
  const status = APPOINTMENT_STATUS[appt.status];
  const end = minToTime(timeToMin(appt.start) + appt.durationMin);
  const today = todayISO();
  const isOpen = appt.status === 'agendado' || appt.status === 'confirmado';

  async function copyReminder() {
    const text = fillTemplate(data.settings.reminderTemplate, {
      cliente: client?.name.split(' ')[0] ?? '',
      servico: service?.name ?? '',
      data: formatDate(appt!.date),
      hora: appt!.start,
      negocio: data.settings.businessName,
    });
    const ok = await copyText(text);
    toast(ok ? 'Mensagem de lembrete copiada. Cole no WhatsApp ou SMS.' : 'Não foi possível copiar. Selecione o texto manualmente.', ok ? 'ok' : 'bad');
  }

  async function cancel() {
    const ok = await confirm({
      title: 'Cancelar este agendamento?',
      body: <p>O horário de {client?.name} em {formatDate(appt!.date)} às {appt!.start} fica livre. O registro continua no histórico.</p>,
      confirmLabel: 'Cancelar agendamento',
      cancelLabel: 'Manter',
      tone: 'danger',
    });
    if (ok) report(setAppointmentStatus(appt!.id, 'cancelado'), 'Agendamento cancelado.', 'info');
  }

  async function del() {
    const ok = await confirm({
      title: 'Excluir agendamento?',
      body: (
        <p>
          Esta ação não pode ser desfeita.
          {tx ? ' O valor registrado no Financeiro continua lá, só sem o vínculo com este atendimento.' : ''}
        </p>
      ),
      confirmLabel: 'Excluir',
      tone: 'danger',
    });
    if (!ok) return;
    const result = removeAppointment(appt!.id);
    report(result, 'Agendamento excluído.', 'info');
    if (result.ok) onClose();
  }

  return (
    <>
      <Modal
        open
        title={service?.name ?? 'Agendamento'}
        subtitle={`${formatDateLong(appt.date)} · ${appt.start}–${end}`}
        onClose={onClose}
        footer={
          <>
            <Button variant="ghost" icon="trash" onClick={del}>Excluir</Button>
            <Button icon="edit" onClick={() => onEdit(appt.id)}>Editar</Button>
          </>
        }
      >
        <div className="detail">
          <div className="detail__client">
            <Avatar name={client?.name ?? '?'} size="lg" />
            <div>
              <strong>{client?.name ?? 'Cliente removido'}</strong>
              <span className="muted">{client?.phone}</span>
            </div>
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>

          <dl className="kv-grid">
            <KeyValue label="Duração">{duration(appt.durationMin)}</KeyValue>
            <KeyValue label="Valor">{money(appt.priceCents)}</KeyValue>
            <KeyValue label="Pagamento">
              {tx ? (
                <Badge tone={txStatusInfo(tx.status, tx.dueDate, today).tone}>
                  {tx.status === 'pago' ? `Recebido${tx.method ? ` · ${PAYMENT_METHODS[tx.method]}` : ''}` : 'A receber'}
                </Badge>
              ) : (
                <span className="muted">Não registrado</span>
              )}
            </KeyValue>
            {client?.notes && <KeyValue label="Observações do cliente">{client.notes}</KeyValue>}
            {appt.notes && <KeyValue label="Observações do horário">{appt.notes}</KeyValue>}
          </dl>

          {isOpen && (
            <div className="detail__actions">
              {appt.status === 'agendado' && (
                <Button icon="check" onClick={() => report(setAppointmentStatus(appt.id, 'confirmado'), 'Presença confirmada.')}>Marcar como confirmado</Button>
              )}
              <Button variant="primary" icon="check" onClick={() => setPaying('complete')}>Concluir e receber</Button>
              <Button
                onClick={() => report(completeAppointment(appt.id, { paid: false }), 'Atendimento concluído. Valor lançado em A receber.', 'info')}
              >
                Concluir sem receber agora
              </Button>
              <Button icon="message" onClick={copyReminder}>Copiar lembrete</Button>
              <Button variant="ghost" onClick={() => report(setAppointmentStatus(appt.id, 'faltou'), 'Falta registrada.', 'info')}>Cliente faltou</Button>
              <Button variant="ghost" className="text-bad" onClick={cancel}>Cancelar</Button>
            </div>
          )}

          {appt.status === 'concluido' && tx && tx.status === 'pendente' && (
            <div className="detail__actions">
              <Button variant="primary" icon="check" onClick={() => setPaying('pay')}>Registrar recebimento</Button>
            </div>
          )}

          {appt.status === 'concluido' && !tx && (
            <div className="detail__actions">
              <p className="muted small detail__note">Nenhum lançamento no Financeiro está ligado a este atendimento.</p>
              <Button variant="primary" icon="check" onClick={() => setPaying('complete')}>Registrar recebimento</Button>
              <Button onClick={() => report(completeAppointment(appt.id, { paid: false }), 'Valor lançado em A receber.', 'info')}>Lançar como a receber</Button>
            </div>
          )}

          {(appt.status === 'cancelado' || appt.status === 'faltou') && (
            <div className="detail__actions">
              <Button icon="refresh" onClick={() => report(setAppointmentStatus(appt.id, 'agendado'), 'Agendamento reaberto.')}>Reabrir agendamento</Button>
            </div>
          )}
        </div>
      </Modal>
      {paying && (
        <PaymentDialog
          title={paying === 'complete' ? 'Concluir e registrar recebimento' : 'Registrar recebimento'}
          amountLabel={`${money(appt.priceCents)} · ${client?.name ?? ''}`}
          confirmLabel="Confirmar recebimento"
          onClose={() => setPaying(null)}
          onConfirm={(method) => {
            if (paying === 'complete') report(completeAppointment(appt.id, { paid: true, method }), 'Recebimento registrado no Financeiro.');
            else if (tx) report(markTransactionPaid(tx.id, method), 'Recebimento registrado no Financeiro.');
          }}
        />
      )}
    </>
  );
}
