/**
 * Dados FICTÍCIOS para a demonstração.
 * Nenhum nome, telefone ou valor aqui pertence a pessoas ou empresas reais.
 * As datas são geradas em relação ao dia de hoje, para que a demonstração
 * sempre pareça atual. Quando o backend existir, este arquivo deixa de ser
 * usado em produção (fica apenas para testes e ambiente de demonstração).
 */
import type {
  AppData,
  Appointment,
  AppointmentStatus,
  BusinessSettings,
  Client,
  PaymentMethod,
  Service,
  Transaction,
} from '@/types';
import { addDays, addMonths, minToTime, monthKey, nowMinutes, timeToMin, todayISO, weekday } from '@/lib/dates';
import { CURRENT_SCHEMA_VERSION } from './migrations';


/** Gerador pseudoaleatório com semente, para dados estáveis entre recargas. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEFAULT_INCOME_CATEGORIES = ['Serviços', 'Venda de produtos', 'Pacotes', 'Outras receitas'];
export const DEFAULT_EXPENSE_CATEGORIES = [
  'Aluguel',
  'Materiais e insumos',
  'Energia',
  'Internet e telefone',
  'Impostos',
  'Marketing',
  'Equipamentos',
  'Outras despesas',
];

export function defaultSettings(): BusinessSettings {
  return {
    businessName: 'Studio Aurora Estética',
    ownerName: 'Marina Duarte',
    segment: 'Estética e beleza',
    document: '12.345.678/0001-90',
    phone: '(41) 99876-5432',
    email: 'contato@studioaurora.exemplo',
    address: 'Rua das Acácias, 120, sala 4',
    city: 'Curitiba, PR',
    hours: {
      0: { open: false, start: '09:00', end: '13:00' },
      1: { open: true, start: '09:00', end: '19:00' },
      2: { open: true, start: '09:00', end: '19:00' },
      3: { open: true, start: '09:00', end: '19:00' },
      4: { open: true, start: '09:00', end: '19:00' },
      5: { open: true, start: '09:00', end: '19:00' },
      6: { open: true, start: '09:00', end: '14:00' },
    },
    slotMinutes: 30,
    theme: 'system',
    monthlyGoalCents: 1_600_000,
    incomeCategories: [...DEFAULT_INCOME_CATEGORIES],
    expenseCategories: [...DEFAULT_EXPENSE_CATEGORIES],
    reminderTemplate:
      'Olá, {cliente}! Passando para lembrar do seu horário de {servico} em {data} às {hora}, no {negocio}. Posso confirmar?',
  };
}

const SERVICE_SEED: Array<Omit<Service, 'id'> & { weight: number }> = [
  { name: 'Design de sobrancelhas', category: 'Sobrancelhas', durationMin: 45, priceCents: 6000, costCents: 600, active: true, color: 'c1', weight: 9, description: 'Mapeamento e modelagem com pinça e linha.' },
  { name: 'Design com henna', category: 'Sobrancelhas', durationMin: 60, priceCents: 8000, costCents: 1000, active: true, color: 'c1', weight: 7 },
  { name: 'Lash lifting', category: 'Cílios', durationMin: 60, priceCents: 14000, costCents: 2200, active: true, color: 'c2', weight: 4 },
  { name: 'Limpeza de pele', category: 'Facial', durationMin: 90, priceCents: 18000, costCents: 2800, active: true, color: 'c3', weight: 6, description: 'Higienização, extração e máscara calmante.' },
  { name: 'Peeling químico', category: 'Facial', durationMin: 60, priceCents: 22000, costCents: 4500, active: true, color: 'c3', weight: 2 },
  { name: 'Drenagem linfática', category: 'Corporal', durationMin: 60, priceCents: 13000, costCents: 800, active: true, color: 'c4', weight: 5 },
  { name: 'Massagem relaxante', category: 'Corporal', durationMin: 60, priceCents: 12000, costCents: 800, active: true, color: 'c4', weight: 4 },
  { name: 'Micropigmentação de sobrancelhas', category: 'Sobrancelhas', durationMin: 150, priceCents: 65000, costCents: 9000, active: true, color: 'c5', weight: 1 },
  { name: 'Retoque de micropigmentação', category: 'Sobrancelhas', durationMin: 90, priceCents: 25000, costCents: 4000, active: true, color: 'c5', weight: 1 },
  { name: 'Avaliação estética', category: 'Avaliação', durationMin: 30, priceCents: 5000, costCents: 0, active: true, color: 'c6', weight: 2 },
  { name: 'Depilação facial', category: 'Facial', durationMin: 30, priceCents: 4500, costCents: 500, active: false, color: 'c6', weight: 0 },
];

const CLIENT_NAMES = [
  'Ana Beatriz Lima', 'Bruna Carvalho', 'Camila Nogueira', 'Daniela Prado', 'Eduarda Martins',
  'Fernanda Rocha', 'Gabriela Teixeira', 'Helena Duarte', 'Isabela Freitas', 'Juliana Moreira',
  'Karina Alves', 'Larissa Pimentel', 'Mariana Costa', 'Natália Ribeiro', 'Olívia Santana',
  'Patrícia Gomes', 'Rafaela Barros', 'Sabrina Cunha', 'Tatiane Mendes', 'Vanessa Araújo',
  'Yasmin Correia', 'Letícia Farias', 'Priscila Monteiro', 'Renata Vieira', 'Bianca Moura',
  'Carolina Batista', 'Débora Lopes', 'Lucas Fernandes', 'Rodrigo Pires', 'Thiago Azevedo',
];
const TAG_POOL = ['VIP', 'Pacote mensal', 'Indicação', 'Pele sensível'];
const METHODS: PaymentMethod[] = ['pix', 'pix', 'pix', 'cartao_credito', 'cartao_debito', 'dinheiro'];

/** Item de uma lista que, por construção, existe. Falha alto se o gerador for alterado de forma incorreta. */
function at<T>(list: readonly T[], index: number): T {
  const item = list[index];
  if (item === undefined) throw new Error(`Dados de demonstração: índice ${index} fora da lista.`);
  return item;
}

export function buildDemoData(today = todayISO()): AppData {
  const rnd = mulberry32(20261110);
  const pick = <T,>(arr: readonly T[]): T => at(arr, Math.floor(rnd() * arr.length));
  const between = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  let seq = 0;
  const id = (prefix: string) => `${prefix}-${String(++seq).padStart(5, '0')}`;

  const settings = defaultSettings();

  const services: Service[] = SERVICE_SEED.map(({ weight: _w, ...s }) => ({ ...s, id: id('srv') }));
  const weighted: Service[] = [];
  SERVICE_SEED.forEach((s, i) => {
    for (let k = 0; k < s.weight; k++) weighted.push(at(services, i));
  });

  const clients: Client[] = CLIENT_NAMES.map((name, i) => {
    const tags: string[] = [];
    if (rnd() < 0.18) tags.push(pick(TAG_POOL));
    if (rnd() < 0.08) tags.push(pick(TAG_POOL));
    const first = at(name.split(' '), 0).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return {
      id: id('cli'),
      name,
      phone: `(41) 9${between(8000, 9999)}-${between(1000, 9999)}`,
      email: rnd() < 0.7 ? `${first}.${i + 1}@email.exemplo` : undefined,
      birthDate: rnd() < 0.6 ? `19${between(70, 99)}-${String(between(1, 12)).padStart(2, '0')}-${String(between(1, 28)).padStart(2, '0')}` : undefined,
      tags: Array.from(new Set(tags)),
      status: i >= 27 && i !== 28 ? 'inativo' : 'ativo',
      createdAt: addDays(today, -between(5, 240)),
      notes: i === 2 ? 'Prefere horários no fim da tarde.' : i === 7 ? 'Alergia a látex: usar luvas nitrílicas.' : undefined,
    };
  });
  // Algumas clientes recentes para o gráfico de novos clientes.
  at(clients, 3).createdAt = addDays(today, -12);
  at(clients, 11).createdAt = addDays(today, -4);
  at(clients, 20).createdAt = addDays(today, -26);

  const appointments: Appointment[] = [];
  const transactions: Transaction[] = [];
  const now = nowMinutes();

  for (let offset = -182; offset <= 13; offset++) {
    const date = addDays(today, offset);
    const wd = weekday(date) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
    const hours = settings.hours[wd];
    if (!hours.open) continue;
    const open = timeToMin(hours.start);
    const close = timeToMin(hours.end);
    const target = wd === 6 ? between(2, 4) : between(3, 6);
    let cursor = open + (rnd() < 0.5 ? 0 : 30);
    const eligible = clients.filter((c) => c.createdAt <= date && (c.status === 'ativo' || offset < -60));
    if (!eligible.length) continue;

    for (let n = 0; n < target; n++) {
      const service = pick(weighted);
      if (cursor + service.durationMin > close) break;
      const client = pick(eligible);
      const start = cursor;
      cursor = start + service.durationMin + pick([0, 0, 15, 30, 60]);
      cursor = Math.ceil(cursor / 15) * 15;

      let status: AppointmentStatus;
      if (offset < 0) {
        const r = rnd();
        status = r < 0.05 ? 'cancelado' : r < 0.09 ? 'faltou' : 'concluido';
      } else if (offset === 0) {
        status = start + service.durationMin <= now ? 'concluido' : 'confirmado';
      } else {
        status = offset <= 2 && rnd() < 0.7 ? 'confirmado' : 'agendado';
      }

      const appt: Appointment = {
        id: id('agd'),
        clientId: client.id,
        serviceId: service.id,
        date,
        start: minToTime(start),
        durationMin: service.durationMin,
        priceCents: service.priceCents,
        status,
      };

      if (status === 'concluido') {
        const unpaid = offset >= -10 && rnd() < 0.15;
        const tx: Transaction = {
          id: id('lan'),
          type: 'receita',
          description: `${service.name} — ${client.name}`,
          category: service.category === 'Avaliação' ? 'Serviços' : client.tags.includes('Pacote mensal') ? 'Pacotes' : 'Serviços',
          amountCents: service.priceCents,
          dueDate: unpaid ? addDays(date, 7) : date,
          paidDate: unpaid ? undefined : date,
          status: unpaid ? 'pendente' : 'pago',
          method: unpaid ? undefined : pick(METHODS),
          clientId: client.id,
          appointmentId: appt.id,
        };
        appt.transactionId = tx.id;
        transactions.push(tx);
      }
      appointments.push(appt);
    }

    // Venda de produtos ocasional (cosméticos home care).
    if (offset <= 0 && rnd() < 0.12) {
      const c = pick(eligible);
      transactions.push({
        id: id('lan'),
        type: 'receita',
        description: `Venda de produto home care — ${c.name}`,
        category: 'Venda de produtos',
        amountCents: pick([4900, 6900, 8900, 12900]),
        dueDate: date,
        paidDate: date,
        status: 'pago',
        method: pick(METHODS),
        clientId: c.id,
      });
    }
  }

  // Despesas recorrentes dos últimos 6 meses, do mês atual e do próximo.
  const current = monthKey(today);
  for (let m = -6; m <= 1; m++) {
    const key = addMonths(current, m);
    const exp = (day: number, description: string, category: string, amountCents: number, method: PaymentMethod) => {
      const dueDate = `${key}-${String(day).padStart(2, '0')}`;
      const paid = dueDate < today;
      transactions.push({
        id: id('lan'),
        type: 'despesa',
        description,
        category,
        amountCents,
        dueDate,
        paidDate: paid ? dueDate : undefined,
        status: paid ? 'pago' : 'pendente',
        method: paid ? method : undefined,
      });
    };
    exp(5, 'Aluguel da sala', 'Aluguel', 140000, 'boleto');
    exp(10, 'Conta de energia', 'Energia', between(17000, 26000), 'boleto');
    exp(15, 'Internet e celular', 'Internet e telefone', 11990, 'cartao_credito');
    exp(20, 'Imposto mensal (DAS)', 'Impostos', 8200, 'boleto');
    exp(8, 'Reposição de insumos', 'Materiais e insumos', between(28000, 52000), 'pix');
    exp(22, 'Descartáveis e higienização', 'Materiais e insumos', between(9000, 16000), 'pix');
    exp(12, 'Anúncios em redes sociais', 'Marketing', 15000, 'cartao_credito');
    if (m === -4) exp(18, 'Maca reclinável', 'Equipamentos', 89000, 'cartao_credito');
    if (m === -1) exp(25, 'Curso de atualização em micropigmentação', 'Outras despesas', 45000, 'pix');
  }

  // Uma conta já vencida e não paga, para mostrar alerta no painel.
  transactions.push({
    id: id('lan'),
    type: 'despesa',
    description: 'Manutenção do ar-condicionado',
    category: 'Equipamentos',
    amountCents: 18000,
    dueDate: addDays(today, -3),
    status: 'pendente',
  });

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    meta: { origin: 'demo', createdAt: new Date().toISOString() },
    clients,
    services,
    appointments,
    transactions,
    settings,
  };
}
