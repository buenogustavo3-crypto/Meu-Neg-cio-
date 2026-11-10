import type { AppointmentStatus, TxStatus } from '@/types';

export type Tone = 'neutral' | 'accent' | 'ok' | 'warn' | 'bad' | 'info';

export const APPOINTMENT_STATUS: Record<AppointmentStatus, { label: string; tone: Tone }> = {
  agendado: { label: 'Agendado', tone: 'neutral' },
  confirmado: { label: 'Confirmado', tone: 'info' },
  concluido: { label: 'Concluído', tone: 'ok' },
  cancelado: { label: 'Cancelado', tone: 'bad' },
  faltou: { label: 'Faltou', tone: 'warn' },
};

export function txStatusInfo(status: TxStatus, dueDate: string, today: string): { label: string; tone: Tone } {
  if (status === 'pago') return { label: 'Pago', tone: 'ok' };
  if (dueDate < today) return { label: 'Vencido', tone: 'bad' };
  if (dueDate === today) return { label: 'Vence hoje', tone: 'warn' };
  return { label: 'Pendente', tone: 'neutral' };
}
