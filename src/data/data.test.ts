import { describe, expect, it } from 'vitest';
import type { AppData } from '@/types';
import { checkInvariants } from '@/lib/operations';
import { buildDemoData } from './demo';
import { CURRENT_SCHEMA_VERSION, migrate, type Migration } from './migrations';
import { validateAppData } from './validate';
import { describeData, parseAppData, serializeAppData } from './backup';
import v01Sample from './fixtures/backup-v0.1-amostra.json';

const NOW = new Date('2026-11-20T15:00:00.000Z');
const demo = (): AppData => buildDemoData('2026-11-20');

describe('migrate', () => {
  it('atualiza um backup real da versão 0.1 para o formato atual', () => {
    const r = migrate(v01Sample, NOW);
    expect(r.status).toBe('migrated');
    if (r.status !== 'migrated') return;
    expect(r.fromVersion).toBe(1);
    expect(r.value.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(r.value.meta).toEqual({ origin: 'demo', createdAt: NOW.toISOString() });
  });

  it('marca como dados próprios quando não há identificadores da demonstração', () => {
    const own = { ...v01Sample, services: v01Sample.services.map((s, i) => ({ ...s, id: `0b6f6c1e-0000-4000-8000-00000000000${i % 10}` })) };
    const r = migrate(own, NOW);
    expect(r.status === 'migrated' && r.value.meta).toEqual({ origin: 'proprio', createdAt: NOW.toISOString() });
  });

  it('não altera o objeto recebido', () => {
    const copy = JSON.parse(JSON.stringify(v01Sample));
    migrate(copy, NOW);
    expect(copy).toEqual(v01Sample);
  });

  it('dados no formato atual passam direto', () => {
    expect(migrate(demo(), NOW).status).toBe('current');
  });

  it('dados de versão mais nova nunca são migrados', () => {
    expect(migrate({ schemaVersion: CURRENT_SCHEMA_VERSION + 1 }, NOW)).toEqual({ status: 'future', version: CURRENT_SCHEMA_VERSION + 1 });
  });

  it('recusa conteúdo sem versão ou com etapa de migração faltando', () => {
    expect(migrate([], NOW).status).toBe('unknown');
    expect(migrate({ clients: [] }, NOW).status).toBe('unknown');
    const gap: Migration[] = [];
    expect(migrate({ schemaVersion: 1 }, NOW, gap, 2).status).toBe('unknown');
  });

  it('aplica uma cadeia de migrações em ordem', () => {
    const chain: Migration[] = [
      { from: 1, to: 2, description: '', lossless: true, up: (r) => ({ ...r, schemaVersion: 2, a: 1 }) },
      { from: 2, to: 3, description: '', lossless: false, up: (r) => ({ ...r, schemaVersion: 3, b: (r.a as number) + 1 }) },
    ];
    const r = migrate({ schemaVersion: 1 }, NOW, chain, 3);
    expect(r.status === 'migrated' && r.value).toEqual({ schemaVersion: 3, a: 1, b: 2 });
    expect(r.status === 'migrated' && r.applied.map((m) => m.lossless)).toEqual([true, false]);
  });
});

describe('validateAppData', () => {
  it('aceita os dados de demonstração', () => {
    expect(validateAppData(demo()).ok).toBe(true);
  });

  it('recusa o backup malformado da auditoria (deixava a tela em branco)', () => {
    const bad = { schemaVersion: CURRENT_SCHEMA_VERSION, meta: { origin: 'demo', createdAt: NOW.toISOString() }, clients: [{ id: 'a', name: 'X' }], services: [], appointments: [], transactions: [], settings: {} };
    const r = validateAppData(bad);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.some((e) => e.startsWith('clientes › item 1 › tags'))).toBe(true);
    expect(r.errors.some((e) => e.startsWith('configurações'))).toBe(true);
  });

  it('detecta datas impossíveis, horários inválidos, valores quebrados e identificadores repetidos', () => {
    const d = demo();
    const a0 = d.appointments[0]!;
    const t0 = d.transactions[0]!;
    const broken = {
      ...d,
      appointments: [{ ...a0, date: '2026-02-30', start: '25:00' }, ...d.appointments.slice(1)],
      transactions: [{ ...t0, amountCents: 10.5 }, { ...t0 }, ...d.transactions.slice(1)],
    };
    const r = validateAppData(broken);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    const all = r.errors.join('\n');
    expect(all).toMatch('date: deve ser uma data');
    expect(all).toMatch('start: deve ser um horário');
    expect(all).toMatch('amountCents: deve ser um número inteiro');
    expect(all).toMatch('identificador repetido');
  });

  it('exige data de pagamento em lançamento pago', () => {
    const d = demo();
    const paid = d.transactions.find((t) => t.status === 'pago')!;
    const r = validateAppData({ ...d, transactions: d.transactions.map((t) => (t.id === paid.id ? { ...t, paidDate: undefined } : t)) });
    expect(r.ok).toBe(false);
  });

  it('limita a lista de problemas para continuar legível', () => {
    const d = demo();
    const r = validateAppData({ ...d, clients: d.clients.map((c) => ({ ...c, status: 'talvez' })) });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.length).toBeLessThanOrEqual(16);
      expect(r.errors[r.errors.length - 1]).toMatch('e mais');
    }
  });
});

describe('parseAppData (backup)', () => {
  it('faz ida e volta sem perder nada', () => {
    const d = demo();
    const r = parseAppData(serializeAppData(d), NOW);
    expect(r.ok && r.parsed.data).toEqual(d);
    expect(r.ok && r.parsed.migrated).toBe(false);
  });

  it('importa um backup da versão 0.1, migrando e mantendo a consistência', () => {
    const r = parseAppData(JSON.stringify(v01Sample), NOW);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.parsed.migrated).toBe(true);
    expect(r.parsed.fromVersion).toBe(1);
    expect(r.parsed.lossless).toBe(true);
    expect(checkInvariants(r.parsed.data)).toEqual([]);
    expect(r.parsed.data.clients).toHaveLength(v01Sample.clients.length);
    expect(r.parsed.data.transactions).toHaveLength(v01Sample.transactions.length);
  });

  it('explica cada tipo de falha sem aplicar nada', () => {
    const json = parseAppData('{"schemaVersion": 2, "clients": [', NOW);
    expect(!json.ok && json.reason).toBe('json');
    const future = parseAppData(JSON.stringify({ schemaVersion: 99 }), NOW);
    expect(!future.ok && future.reason).toBe('versao-futura');
    const other = parseAppData(JSON.stringify({ nome: 'planilha' }), NOW);
    expect(!other.ok && other.reason).toBe('formato');
    const invalid = parseAppData(JSON.stringify({ ...demo(), settings: {} }), NOW);
    expect(!invalid.ok && invalid.reason).toBe('invalido');
    expect(!invalid.ok && invalid.details.length).toBeGreaterThan(0);
  });

  it('conserta vínculos quebrados ao importar e informa o que mudou', () => {
    const d = demo();
    const linked = d.appointments.find((a) => a.transactionId)!;
    const broken = { ...d, appointments: d.appointments.map((a) => (a.id === linked.id ? { ...a, transactionId: 'inexistente' } : a)) };
    const r = parseAppData(JSON.stringify(broken), NOW);
    expect(r.ok && r.parsed.fixes.length).toBe(1);
    expect(r.ok && checkInvariants(r.parsed.data)).toEqual([]);
  });

  it('resume o conteúdo para as confirmações', () => {
    expect(describeData({ ...demo(), clients: [], services: [], appointments: [], transactions: [] })).toBe('0 clientes, 0 serviços, 0 agendamentos, 0 lançamentos');
  });
});
