import { beforeEach, describe, expect, it } from 'vitest';
import type { AppData, Appointment, PaymentMethod } from '@/types';
import { buildDemoData } from '@/data/demo';
import {
  checkInvariants,
  completeAppointment,
  markTransactionPaid,
  removeAppointment,
  removeTransaction,
  repairLinks,
  saveAppointment,
  saveTransaction,
  setAppointmentStatus,
  type OpResult,
} from './operations';

const TODAY = '2026-11-20';

function must<T>(r: OpResult<T>): { data: AppData; value: T } {
  if (!r.ok) throw new Error(`operação recusada: ${r.error}`);
  return r;
}

function openAppointment(data: AppData): Appointment {
  const a = data.appointments.find((x) => (x.status === 'agendado' || x.status === 'confirmado') && !x.transactionId);
  if (!a) throw new Error('dados de teste sem agendamento em aberto');
  return a;
}

const txOf = (data: AppData, a: Appointment) => data.transactions.filter((t) => t.appointmentId === a.id);
const apptOf = (data: AppData, id: string) => data.appointments.find((a) => a.id === id);

let base: AppData;
beforeEach(() => {
  base = buildDemoData(TODAY);
});

describe('dados de demonstração', () => {
  it('respeitam todas as regras de consistência', () => {
    expect(checkInvariants(base)).toEqual([]);
  });
});

describe('atendimento pago x lançamento (auditoria: valores divergiam)', () => {
  it('recusa mudar o valor de um atendimento já recebido e mantém os dois iguais', () => {
    const a = openAppointment(base);
    const paid = must(completeAppointment(base, a.id, { paid: true, method: 'pix' }, TODAY));
    const appt = apptOf(paid.data, a.id)!;
    const r = saveAppointment(paid.data, { ...appt, priceCents: 99_900 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch('já foi recebido');
    expect(txOf(paid.data, a)[0]?.amountCents).toBe(a.priceCents);
  });

  it('alterar o valor de um atendimento a receber atualiza o lançamento', () => {
    const a = openAppointment(base);
    const pending = must(completeAppointment(base, a.id, { paid: false }, TODAY));
    const after = must(saveAppointment(pending.data, { ...apptOf(pending.data, a.id)!, priceCents: 12_345 }));
    expect(txOf(after.data, a)[0]?.amountCents).toBe(12_345);
    expect(checkInvariants(after.data)).toEqual([]);
  });

  it('alterar o valor do lançamento no Financeiro atualiza o atendimento', () => {
    const a = openAppointment(base);
    const paid = must(completeAppointment(base, a.id, { paid: true, method: 'dinheiro' }, TODAY));
    const tx = paid.value;
    const after = must(saveTransaction(paid.data, { ...tx, amountCents: 15_000 }));
    expect(apptOf(after.data, a.id)?.priceCents).toBe(15_000);
    expect(checkInvariants(after.data)).toEqual([]);
  });

  it('não deixa transformar o recebimento de um atendimento em despesa', () => {
    const a = openAppointment(base);
    const paid = must(completeAppointment(base, a.id, { paid: true, method: 'pix' }, TODAY));
    expect(saveTransaction(paid.data, { ...paid.value, type: 'despesa' }).ok).toBe(false);
  });

  it('não reabre atendimento que tem lançamento', () => {
    const a = openAppointment(base);
    const paid = must(completeAppointment(base, a.id, { paid: true, method: 'pix' }, TODAY));
    expect(setAppointmentStatus(paid.data, a.id, 'agendado').ok).toBe(false);
    expect(saveAppointment(paid.data, { ...apptOf(paid.data, a.id)!, status: 'confirmado' }).ok).toBe(false);
  });

  it('"concluir sem receber" nunca desfaz um recebimento', () => {
    const a = openAppointment(base);
    const paid = must(completeAppointment(base, a.id, { paid: true, method: 'pix' }, TODAY));
    const again = must(completeAppointment(paid.data, a.id, { paid: false }, '2026-12-01'));
    const tx = txOf(again.data, a)[0];
    expect(tx?.status).toBe('pago');
    expect(tx?.paidDate).toBe(TODAY);
  });

  it('recebimento exige forma de pagamento', () => {
    const a = openAppointment(base);
    expect(completeAppointment(base, a.id, { paid: true }, TODAY).ok).toBe(false);
  });
});

describe('exclusões sem referências quebradas (auditoria: não dava para registrar de novo)', () => {
  it('excluir o lançamento libera o atendimento para registrar o recebimento de novo', () => {
    const a = openAppointment(base);
    const paid = must(completeAppointment(base, a.id, { paid: true, method: 'pix' }, TODAY));
    const removed = must(removeTransaction(paid.data, paid.value.id));
    expect(apptOf(removed.data, a.id)?.transactionId).toBeUndefined();
    expect(apptOf(removed.data, a.id)?.status).toBe('concluido');
    expect(checkInvariants(removed.data)).toEqual([]);

    const again = must(completeAppointment(removed.data, a.id, { paid: true, method: 'cartao_debito' }, TODAY));
    expect(txOf(again.data, a)).toHaveLength(1);
    expect(again.value.method).toBe('cartao_debito');
    expect(apptOf(again.data, a.id)?.transactionId).toBe(again.value.id);
    expect(checkInvariants(again.data)).toEqual([]);
  });

  it('excluir o atendimento mantém o dinheiro registrado, sem vínculo', () => {
    const a = openAppointment(base);
    const paid = must(completeAppointment(base, a.id, { paid: true, method: 'pix' }, TODAY));
    const removed = must(removeAppointment(paid.data, a.id));
    const tx = removed.data.transactions.find((t) => t.id === paid.value.id);
    expect(tx?.status).toBe('pago');
    expect(tx?.appointmentId).toBeUndefined();
    expect(checkInvariants(removed.data)).toEqual([]);
  });

  it('excluir o que não existe dá mensagem clara', () => {
    const r = removeTransaction(base, 'nao-existe');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch('não encontrado');
  });
});

describe('repairLinks', () => {
  it('conserta vínculos quebrados de dados antigos sem apagar lançamentos', () => {
    const a = base.appointments.find((x) => x.transactionId)!;
    const b = base.appointments.find((x) => x.transactionId && x.id !== a.id)!;
    const broken: AppData = {
      ...base,
      appointments: base.appointments.map((x) => {
        if (x.id === a.id) return { ...x, transactionId: 'sumiu' };
        if (x.id === b.id) return { ...x, priceCents: x.priceCents + 1 };
        return x;
      }),
    };
    expect(checkInvariants(broken).length).toBeGreaterThan(0);
    const { data, fixes } = repairLinks(broken);
    expect(checkInvariants(data)).toEqual([]);
    expect(fixes.length).toBeGreaterThanOrEqual(2);
    expect(data.transactions).toHaveLength(broken.transactions.length);
    const txB = data.transactions.find((t) => t.appointmentId === b.id);
    expect(apptOf(data, b.id)?.priceCents).toBe(txB?.amountCents);
  });

  it('dados já consistentes não sofrem mudanças', () => {
    const { data, fixes } = repairLinks(base);
    expect(fixes).toEqual([]);
    expect(data).toEqual(base);
  });
});

describe('uso aleatório prolongado (400 operações)', () => {
  it('mantém as regras e nunca liga dois lançamentos ao mesmo atendimento', () => {
    let seed = 42;
    const rnd = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed / 2_147_483_648;
    };
    const pick = <T>(list: T[]): T | undefined => list[Math.floor(rnd() * list.length)];
    const methods: PaymentMethod[] = ['pix', 'dinheiro', 'cartao_credito'];
    let data = base;
    let accepted = 0;
    for (let i = 0; i < 400; i++) {
      const appt = pick(data.appointments);
      const tx = pick(data.transactions);
      if (!appt || !tx) break;
      const r = [
        () => completeAppointment(data, appt.id, { paid: rnd() < 0.5, method: pick(methods) }, TODAY),
        () => markTransactionPaid(data, tx.id, 'pix', TODAY),
        () => saveAppointment(data, { ...appt, priceCents: Math.floor(rnd() * 50_000) }),
        () => saveTransaction(data, { ...tx, amountCents: 1 + Math.floor(rnd() * 50_000) }),
        () => removeTransaction(data, tx.id),
        () => removeAppointment(data, appt.id),
        () => setAppointmentStatus(data, appt.id, pick(['agendado', 'confirmado', 'cancelado', 'faltou'] as const) ?? 'agendado'),
      ][Math.floor(rnd() * 7)]!();
      if (r.ok) {
        data = r.data;
        accepted++;
      }
      const problems = checkInvariants(data);
      if (problems.length) throw new Error(`após a operação ${i}: ${problems.slice(0, 3).join('; ')}`);
    }
    expect(accepted).toBeGreaterThan(150);
    const linkedCounts = new Map<string, number>();
    for (const t of data.transactions) if (t.appointmentId) linkedCounts.set(t.appointmentId, (linkedCounts.get(t.appointmentId) ?? 0) + 1);
    expect([...linkedCounts.values()].every((n) => n === 1)).toBe(true);
  });
});
