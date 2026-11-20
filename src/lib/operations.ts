/**
 * Operações de negócio sobre os dados (funções puras: recebem os dados e devolvem uma nova versão).
 *
 * Regras de consistência entre agenda e financeiro, garantidas aqui e verificadas por `checkInvariants`:
 *  1. Um atendimento tem no máximo um lançamento, e o lançamento aponta de volta para ele.
 *  2. Atendimento e lançamento ligados têm sempre o mesmo valor, e o lançamento é uma receita.
 *  3. Só atendimento concluído tem lançamento. Depois de pago, o valor muda apenas pelo Financeiro.
 *  4. Excluir um dos lados nunca deixa referência quebrada no outro.
 *
 * Na Etapa 2 as mesmas regras passam a valer também no banco (chaves estrangeiras e restrições).
 */
import type { AppData, Appointment, AppointmentStatus, ID, PaymentMethod, Transaction } from '@/types';
import { formatDate } from './dates';
import { money } from './format';
import { newId } from './id';

export type OpResult<T> = { ok: true; data: AppData; value: T } | { ok: false; error: string };

const done = <T>(data: AppData, value: T): OpResult<T> => ({ ok: true, data, value });
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

function upsert<T extends { id: ID }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}

/** Descrição automática do lançamento de um atendimento: "Serviço — Cliente". */
export function appointmentDescription(data: AppData, a: Pick<Appointment, 'serviceId' | 'clientId'>): string {
  const service = data.services.find((s) => s.id === a.serviceId)?.name ?? 'Serviço';
  const client = data.clients.find((c) => c.id === a.clientId)?.name ?? 'Cliente';
  return `${service} — ${client}`;
}

const REOPEN_BLOCKED =
  'Este atendimento tem um lançamento no Financeiro e precisa continuar como concluído. Para reabri-lo, exclua o lançamento no Financeiro primeiro.';

export type AppointmentInput = Omit<Appointment, 'id' | 'transactionId'> & { id?: ID };

export function saveAppointment(data: AppData, input: AppointmentInput): OpResult<Appointment> {
  if (!Number.isInteger(input.priceCents) || input.priceCents < 0) return fail('Informe um valor válido para o atendimento.');
  const id = input.id ?? newId();
  const previous = data.appointments.find((a) => a.id === id);
  // O vínculo com o financeiro vem sempre do que está salvo, nunca do formulário.
  const tx = previous?.transactionId ? data.transactions.find((t) => t.id === previous.transactionId) : undefined;
  const appt: Appointment = { ...input, id, transactionId: tx?.id };

  if (tx && appt.status !== 'concluido') return fail(REOPEN_BLOCKED);
  if (tx?.status === 'pago' && appt.priceCents !== tx.amountCents) {
    return fail(
      `Este atendimento já foi recebido (${money(tx.amountCents)}). Para corrigir o valor, edite o lançamento no Financeiro: o atendimento acompanha a mudança.`,
    );
  }

  let transactions = data.transactions;
  if (tx && previous) {
    // Só reescreve a descrição se ela ainda for a automática (preserva textos editados à mão).
    const autoDescription = tx.description === appointmentDescription(data, previous);
    transactions = upsert(transactions, {
      ...tx,
      amountCents: appt.priceCents,
      clientId: appt.clientId,
      description: autoDescription ? appointmentDescription(data, appt) : tx.description,
    });
  }
  return done({ ...data, appointments: upsert(data.appointments, appt), transactions }, appt);
}

export function setAppointmentStatus(data: AppData, id: ID, status: AppointmentStatus): OpResult<Appointment> {
  const appt = data.appointments.find((a) => a.id === id);
  if (!appt) return fail('Agendamento não encontrado. Ele pode ter sido excluído.');
  if (appt.transactionId && status !== 'concluido') return fail(REOPEN_BLOCKED);
  const next = { ...appt, status };
  return done({ ...data, appointments: upsert(data.appointments, next) }, next);
}

export interface PaymentChoice {
  paid: boolean;
  method?: PaymentMethod;
}

/**
 * Conclui o atendimento e cria (ou atualiza) o lançamento ligado a ele.
 * Também serve para registrar de novo o recebimento depois que o lançamento foi excluído.
 */
export function completeAppointment(data: AppData, id: ID, payment: PaymentChoice, today: string): OpResult<Transaction> {
  const appt = data.appointments.find((a) => a.id === id);
  if (!appt) return fail('Agendamento não encontrado. Ele pode ter sido excluído.');
  if (appt.status === 'cancelado' || appt.status === 'faltou') return fail('Reabra o agendamento antes de concluí-lo.');
  if (payment.paid && !payment.method) return fail('Escolha a forma de pagamento.');

  const existing = appt.transactionId ? data.transactions.find((t) => t.id === appt.transactionId) : undefined;
  const concluded: Appointment = { ...appt, status: 'concluido' };

  if (existing?.status === 'pago') {
    // Já recebido: nunca volta a "a receber" nem tem a data de pagamento sobrescrita.
    return done({ ...data, appointments: upsert(data.appointments, concluded) }, existing);
  }

  const tx: Transaction = {
    id: existing?.id ?? newId(),
    type: 'receita',
    description: existing?.description ?? appointmentDescription(data, appt),
    category: existing?.category ?? 'Serviços',
    amountCents: appt.priceCents,
    dueDate: existing?.dueDate ?? appt.date,
    status: payment.paid ? 'pago' : 'pendente',
    paidDate: payment.paid ? today : undefined,
    method: payment.paid ? payment.method : undefined,
    clientId: appt.clientId,
    appointmentId: appt.id,
    notes: existing?.notes,
  };
  return done(
    {
      ...data,
      appointments: upsert(data.appointments, { ...concluded, transactionId: tx.id }),
      transactions: upsert(data.transactions, tx),
    },
    tx,
  );
}

export function markTransactionPaid(data: AppData, id: ID, method: PaymentMethod, paidDate: string): OpResult<Transaction> {
  const tx = data.transactions.find((t) => t.id === id);
  if (!tx) return fail('Lançamento não encontrado. Ele pode ter sido excluído.');
  if (tx.status === 'pago') return done(data, tx);
  const next: Transaction = { ...tx, status: 'pago', method, paidDate };
  return done({ ...data, transactions: upsert(data.transactions, next) }, next);
}

export type TransactionInput = Omit<Transaction, 'id' | 'appointmentId'> & { id?: ID };

export function saveTransaction(data: AppData, input: TransactionInput): OpResult<Transaction> {
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) return fail('Informe um valor maior que zero.');
  if (input.status === 'pago' && !input.paidDate) return fail('Informe a data do pagamento.');
  const id = input.id ?? newId();
  const previous = data.transactions.find((t) => t.id === id);
  // O vínculo com a agenda vem sempre do que está salvo, nunca do formulário.
  const appt = previous?.appointmentId ? data.appointments.find((a) => a.id === previous.appointmentId) : undefined;
  const tx: Transaction = {
    ...input,
    id,
    paidDate: input.status === 'pago' ? input.paidDate : undefined,
    method: input.status === 'pago' ? input.method : undefined,
    appointmentId: appt?.id,
  };

  let appointments = data.appointments;
  if (appt) {
    if (tx.type !== 'receita') return fail('Este lançamento é o recebimento de um atendimento e precisa continuar como receita.');
    // O financeiro manda no valor: o atendimento acompanha.
    appointments = upsert(appointments, { ...appt, priceCents: tx.amountCents, transactionId: tx.id });
  }
  return done({ ...data, appointments, transactions: upsert(data.transactions, tx) }, tx);
}

export function removeTransaction(data: AppData, id: ID): OpResult<Transaction> {
  const tx = data.transactions.find((t) => t.id === id);
  if (!tx) return fail('Lançamento não encontrado. Ele pode já ter sido excluído.');
  return done(
    {
      ...data,
      transactions: data.transactions.filter((t) => t.id !== id),
      appointments: data.appointments.map((a) => (a.transactionId === id ? { ...a, transactionId: undefined } : a)),
    },
    tx,
  );
}

export function removeAppointment(data: AppData, id: ID): OpResult<Appointment> {
  const appt = data.appointments.find((a) => a.id === id);
  if (!appt) return fail('Agendamento não encontrado. Ele pode já ter sido excluído.');
  return done(
    {
      ...data,
      appointments: data.appointments.filter((a) => a.id !== id),
      // O dinheiro registrado continua no Financeiro, só sem o vínculo.
      transactions: data.transactions.map((t) => (t.appointmentId === id ? { ...t, appointmentId: undefined } : t)),
    },
    appt,
  );
}

/**
 * Conserta vínculos quebrados entre agenda e financeiro (dados antigos ou importados).
 * Nunca apaga lançamentos nem muda valores recebidos: no máximo desfaz vínculos inconsistentes
 * ou alinha o valor do atendimento ao valor registrado no financeiro.
 */
export function repairLinks(data: AppData): { data: AppData; fixes: string[] } {
  const fixes: string[] = [];
  const txById = new Map(data.transactions.map((t) => [t.id, { ...t }]));
  const appointments = data.appointments.map((a) => ({ ...a }));
  const apptById = new Map(appointments.map((a) => [a.id, a]));
  const label = (a: Appointment) => `Atendimento de ${formatDate(a.date, true)} às ${a.start}`;
  const pointingTo = new Map<ID, Transaction>();
  for (const t of txById.values()) if (t.appointmentId && !pointingTo.has(t.appointmentId)) pointingTo.set(t.appointmentId, t);

  for (const a of appointments) {
    if (!a.transactionId) continue;
    const t = txById.get(a.transactionId);
    if (!t) {
      // Tenta refazer o vínculo pelo outro lado antes de desfazê-lo.
      const candidate = pointingTo.get(a.id);
      a.transactionId = candidate?.id;
      fixes.push(
        candidate
          ? `${label(a)}: o vínculo com o lançamento "${candidate.description}" foi refeito.`
          : `${label(a)}: apontava para um lançamento que não existe mais. Vínculo removido.`,
      );
    } else if (t.appointmentId && t.appointmentId !== a.id) {
      fixes.push(`${label(a)}: dividia o lançamento com outro atendimento. Vínculo removido.`);
      a.transactionId = undefined;
    } else {
      t.appointmentId = a.id;
    }
  }

  for (const t of txById.values()) {
    if (!t.appointmentId) continue;
    const a = apptById.get(t.appointmentId);
    if (!a) {
      fixes.push(`Lançamento "${t.description}": apontava para um atendimento que não existe mais. Vínculo removido.`);
      t.appointmentId = undefined;
      continue;
    }
    if (a.transactionId !== t.id) {
      if (a.transactionId) {
        fixes.push(`Lançamento "${t.description}": o atendimento já está ligado a outro lançamento. Vínculo removido.`);
        t.appointmentId = undefined;
        continue;
      }
      a.transactionId = t.id;
      fixes.push(`${label(a)}: o vínculo com o lançamento "${t.description}" foi refeito.`);
    }
    if (t.type !== 'receita' || a.status !== 'concluido') {
      fixes.push(`${label(a)}: estava ligado a um lançamento incompatível com a situação dele. Vínculo removido; nenhum valor foi alterado.`);
      t.appointmentId = undefined;
      a.transactionId = undefined;
      continue;
    }
    if (a.priceCents !== t.amountCents) {
      fixes.push(`${label(a)}: valor ajustado de ${money(a.priceCents)} para ${money(t.amountCents)}, igual ao registrado no Financeiro.`);
      a.priceCents = t.amountCents;
    }
  }

  return { data: { ...data, appointments, transactions: data.transactions.map((t) => txById.get(t.id) ?? t) }, fixes };
}

/** Lista as regras de consistência violadas (vazia quando está tudo certo). Usada nos testes. */
export function checkInvariants(data: AppData): string[] {
  const problems: string[] = [];
  const dupes = (name: string, ids: ID[]) => {
    if (new Set(ids).size !== ids.length) problems.push(`${name}: identificadores repetidos`);
  };
  dupes('clientes', data.clients.map((c) => c.id));
  dupes('serviços', data.services.map((s) => s.id));
  dupes('agendamentos', data.appointments.map((a) => a.id));
  dupes('lançamentos', data.transactions.map((t) => t.id));

  const txById = new Map(data.transactions.map((t) => [t.id, t]));
  const apptById = new Map(data.appointments.map((a) => [a.id, a]));
  for (const a of data.appointments) {
    if (!Number.isInteger(a.priceCents) || a.priceCents < 0) problems.push(`agendamento ${a.id}: valor inválido`);
    if (!a.transactionId) continue;
    const t = txById.get(a.transactionId);
    if (!t) problems.push(`agendamento ${a.id}: lançamento inexistente`);
    else if (t.appointmentId !== a.id) problems.push(`agendamento ${a.id}: lançamento não aponta de volta`);
    else {
      if (t.type !== 'receita') problems.push(`agendamento ${a.id}: lançamento ligado não é receita`);
      if (t.amountCents !== a.priceCents) problems.push(`agendamento ${a.id}: valor diferente do lançamento`);
      if (a.status !== 'concluido') problems.push(`agendamento ${a.id}: tem lançamento mas não está concluído`);
    }
  }
  for (const t of data.transactions) {
    if (!Number.isInteger(t.amountCents) || t.amountCents < 0) problems.push(`lançamento ${t.id}: valor inválido`);
    if (t.status === 'pago' && !t.paidDate) problems.push(`lançamento ${t.id}: pago sem data de pagamento`);
    if (t.status === 'pendente' && (t.paidDate || t.method)) problems.push(`lançamento ${t.id}: pendente com dados de pagamento`);
    if (t.appointmentId && apptById.get(t.appointmentId)?.transactionId !== t.id) problems.push(`lançamento ${t.id}: atendimento não aponta de volta`);
  }
  return problems;
}
