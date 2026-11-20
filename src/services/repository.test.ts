import { describe, expect, it } from 'vitest';
import type { AppData } from '@/types';
import { buildDemoData } from '@/data/demo';
import { CURRENT_SCHEMA_VERSION } from '@/data/migrations';
import v01Sample from '@/data/fixtures/backup-v0.1-amostra.json';
import { LocalStorageRepository, MemoryStorage, STORAGE_KEYS, type KeyValueStorage } from './repository';

const NOW = new Date('2026-11-20T15:00:00.000Z');

/** Simula um navegador sem espaço: recusa gravações nas chaves indicadas. */
class FullStorage extends MemoryStorage {
  constructor(private readonly blocked: string[] | 'all') {
    super();
  }
  override setItem(key: string, value: string): void {
    if (this.blocked === 'all' || this.blocked.includes(key)) throw new DOMException('cheio', 'QuotaExceededError');
    super.setItem(key, value);
  }
  seed(key: string, value: string): void {
    super.setItem(key, value);
  }
}

const repo = (storage: KeyValueStorage) => new LocalStorageRepository(storage, true, () => NOW);
const demo = (): AppData => buildDemoData('2026-11-20');

describe('LocalStorageRepository', () => {
  it('sem dados salvos, informa vazio', () => {
    expect(repo(new MemoryStorage()).load()).toEqual({ status: 'empty' });
  });

  it('grava e lê os mesmos dados', () => {
    const r = repo(new MemoryStorage());
    const d = demo();
    expect(r.save(d)).toEqual({ ok: true });
    expect(r.load()).toEqual({ status: 'ok', data: d, fixes: [] });
  });

  it('migra dados da versão 0.1 guardando antes uma cópia da versão anterior (auditoria: dados eram apagados)', () => {
    const storage = new MemoryStorage();
    const original = JSON.stringify(v01Sample);
    storage.setItem(STORAGE_KEYS.data, original);
    const r = repo(storage);
    const loaded = r.load();
    expect(loaded.status).toBe('migrated');
    if (loaded.status !== 'migrated') return;
    expect(loaded).toMatchObject({ fromVersion: 1, backupKept: true, persisted: true });
    expect(loaded.data.clients).toHaveLength(v01Sample.clients.length);
    expect(r.getRestorePoint()?.raw).toBe(original);
    expect(JSON.parse(storage.getItem(STORAGE_KEYS.data) ?? '{}').schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(r.load().status).toBe('ok');
  });

  it('dados corrompidos nunca são sobrescritos', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEYS.data, '{"schemaVersion":2,"clients":[{"id":');
    const r = repo(storage);
    const loaded = r.load();
    expect(loaded.status).toBe('invalid');
    expect(loaded.status === 'invalid' && loaded.message).toMatch('corrompido');
    expect(storage.getItem(STORAGE_KEYS.data)).toBe('{"schemaVersion":2,"clients":[{"id":');
  });

  it('dados com formato inválido trazem os detalhes e ficam intactos', () => {
    const storage = new MemoryStorage();
    const bad = JSON.stringify({ ...demo(), settings: {} });
    storage.setItem(STORAGE_KEYS.data, bad);
    const loaded = repo(storage).load();
    expect(loaded.status === 'invalid' && loaded.details.length).toBeGreaterThan(0);
    expect(storage.getItem(STORAGE_KEYS.data)).toBe(bad);
  });

  it('dados de versão mais nova ficam intactos', () => {
    const storage = new MemoryStorage();
    const future = JSON.stringify({ schemaVersion: CURRENT_SCHEMA_VERSION + 1, clients: [] });
    storage.setItem(STORAGE_KEYS.data, future);
    expect(repo(storage).load().status).toBe('future');
    expect(storage.getItem(STORAGE_KEYS.data)).toBe(future);
  });

  it('informa quando o espaço acabou, em vez de falhar em silêncio', () => {
    const r = repo(new FullStorage('all'));
    const result = r.save(demo());
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('quota');
      expect(result.message).toMatch('espaço');
    }
  });

  it('se não houver espaço para a cópia, uma migração sem perdas ainda é gravada e isso é informado', () => {
    const storage = new FullStorage([STORAGE_KEYS.restorePoint]);
    storage.seed(STORAGE_KEYS.data, JSON.stringify(v01Sample));
    const loaded = repo(storage).load();
    expect(loaded.status === 'migrated' && { kept: loaded.backupKept, persisted: loaded.persisted }).toEqual({ kept: false, persisted: true });
  });

  it('conserta vínculos quebrados ao abrir, guardando antes a versão anterior', () => {
    const storage = new MemoryStorage();
    const d = demo();
    const linked = d.appointments.find((a) => a.transactionId)!;
    const broken = JSON.stringify({ ...d, appointments: d.appointments.map((a) => (a.id === linked.id ? { ...a, transactionId: 'x' } : a)) });
    storage.setItem(STORAGE_KEYS.data, broken);
    const r = repo(storage);
    const loaded = r.load();
    expect(loaded.status === 'ok' && loaded.fixes.length).toBe(1);
    expect(loaded).toMatchObject({ backupKept: true, persisted: true });
    expect(r.getRestorePoint()?.raw).toBe(broken);
    expect(r.load()).toMatchObject({ status: 'ok', fixes: [] });
  });

  it('se não houver espaço ao consertar vínculos, informa o que não foi guardado', () => {
    const d = demo();
    const linked = d.appointments.find((a) => a.transactionId)!;
    const broken = JSON.stringify({ ...d, appointments: d.appointments.map((a) => (a.id === linked.id ? { ...a, transactionId: 'x' } : a)) });

    const noCopy = new FullStorage([STORAGE_KEYS.restorePoint]);
    noCopy.seed(STORAGE_KEYS.data, broken);
    expect(repo(noCopy).load()).toMatchObject({ status: 'ok', backupKept: false, persisted: true });

    const full = new FullStorage('all');
    full.seed(STORAGE_KEYS.data, broken);
    expect(repo(full).load()).toMatchObject({ status: 'ok', backupKept: false, persisted: false });
    expect(full.getItem(STORAGE_KEYS.data)).toBe(broken);
  });

  it('quarentena e ponto de restauração guardam data e motivo', () => {
    const r = repo(new MemoryStorage());
    expect(r.quarantine('conteúdo', 'teste').ok).toBe(true);
    expect(r.getQuarantine()).toEqual({ savedAt: NOW.toISOString(), reason: 'teste', raw: 'conteúdo' });
    expect(r.getRestorePoint()).toBeNull();
  });

  it('mede o espaço usado', () => {
    const r = repo(new MemoryStorage());
    r.save(demo());
    const usage = r.usage();
    expect(usage.used).toBeGreaterThan(100_000);
    expect(usage.ratio).toBeLessThan(1);
  });
});
