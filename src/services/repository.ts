/**
 * Camada de persistência.
 *
 * Nesta fase os dados ficam no navegador (localStorage), sem servidor e sem sincronização entre aparelhos.
 * Na Etapa 2 entra um repositório do Supabase com o mesmo papel; as telas continuam falando só com o AppStore.
 *
 * Proteções desta camada:
 * - Nada é gravado sem validação (src/data/backup.ts).
 * - Dados inválidos ou de versão mais nova nunca são sobrescritos automaticamente.
 * - Antes de migrar ou consertar dados salvos, a versão anterior vira ponto de restauração.
 * - Falhas de gravação (espaço cheio, armazenamento bloqueado) são devolvidas, nunca engolidas.
 */
import type { AppData } from '@/types';
import { parseAppData } from '@/data/backup';
import { CURRENT_SCHEMA_VERSION } from '@/data/migrations';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** A chave principal mantém o nome original para preservar os dados de quem já usa a versão 0.1. */
export const STORAGE_KEYS = {
  data: 'meu-negocio:dados:v1',
  restorePoint: 'meu-negocio:ponto-de-restauracao',
  quarantine: 'meu-negocio:quarentena',
} as const;

/** Limite aproximado do localStorage nos navegadores atuais (em caracteres). */
export const APPROX_STORAGE_LIMIT = 5_000_000;

export type LoadResult =
  | { status: 'empty' }
  /** `backupKept` e `persisted` só aparecem quando houve consertos (`fixes`) gravados ao abrir. */
  | { status: 'ok'; data: AppData; fixes: string[]; backupKept?: boolean; persisted?: boolean }
  | { status: 'migrated'; data: AppData; fromVersion: number; fixes: string[]; backupKept: boolean; persisted: boolean }
  | { status: 'invalid'; message: string; details: string[]; raw: string }
  | { status: 'future'; message: string; raw: string };

export type WriteResult = { ok: true } | { ok: false; reason: 'quota' | 'unavailable'; message: string };

export interface SavedCopy {
  savedAt: string;
  reason: string;
  raw: string;
}

export interface StorageUsage {
  used: number;
  limit: number;
  ratio: number;
}

export interface DataRepository {
  readonly label: string;
  readonly syncsAcrossDevices: boolean;
  /** false quando o navegador bloqueia o armazenamento: os dados valem só enquanto a página estiver aberta. */
  readonly persistent: boolean;
  load(): LoadResult;
  save(data: AppData): WriteResult;
  readRaw(): string | null;
  createRestorePoint(raw: string, reason: string): WriteResult;
  getRestorePoint(): SavedCopy | null;
  quarantine(raw: string, reason: string): WriteResult;
  getQuarantine(): SavedCopy | null;
  usage(): StorageUsage;
}

/** Armazenamento em memória: usado quando o navegador bloqueia o localStorage e nos testes. */
export class MemoryStorage implements KeyValueStorage {
  private readonly map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function isQuotaError(error: unknown): boolean {
  if (typeof DOMException !== 'undefined' && error instanceof DOMException) {
    return error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED' || error.code === 22 || error.code === 1014;
  }
  return false;
}

const QUOTA_MESSAGE =
  'O espaço de armazenamento deste navegador acabou e a última alteração não foi salva. Copie um backup em Configurações › Dados e backup para não perder informações.';
const UNAVAILABLE_MESSAGE = 'O navegador não permitiu salvar os dados (armazenamento bloqueado ou indisponível).';

/** Usa o localStorage quando ele pode ser lido; caso contrário, memória (os dados valem só nesta sessão). */
export function browserStorage(): { storage: KeyValueStorage; persistent: boolean } {
  try {
    const storage = window.localStorage;
    storage.getItem(STORAGE_KEYS.data); // leitura funciona mesmo com o espaço cheio
    return { storage, persistent: true };
  } catch {
    return { storage: new MemoryStorage(), persistent: false };
  }
}

export class LocalStorageRepository implements DataRepository {
  readonly label = 'Somente neste navegador';
  readonly syncsAcrossDevices = false;

  constructor(
    private readonly storage: KeyValueStorage,
    readonly persistent: boolean,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private write(key: string, value: string): WriteResult {
    try {
      this.storage.setItem(key, value);
      return { ok: true };
    } catch (error) {
      return isQuotaError(error) ? { ok: false, reason: 'quota', message: QUOTA_MESSAGE } : { ok: false, reason: 'unavailable', message: UNAVAILABLE_MESSAGE };
    }
  }

  private read(key: string): string | null {
    try {
      return this.storage.getItem(key);
    } catch {
      return null;
    }
  }

  readRaw(): string | null {
    return this.read(STORAGE_KEYS.data);
  }

  load(): LoadResult {
    const raw = this.readRaw();
    if (raw === null) return { status: 'empty' };

    const result = parseAppData(raw, this.now());
    if (!result.ok) {
      if (result.reason === 'versao-futura') return { status: 'future', message: result.message, raw };
      return { status: 'invalid', message: result.message, details: result.details, raw };
    }

    const { data, fixes, migrated, fromVersion, lossless } = result.parsed;
    if (migrated) {
      const kept = this.createRestorePoint(raw, `Cópia automática antes de atualizar os dados do formato ${fromVersion} para o ${CURRENT_SCHEMA_VERSION}`);
      // Migração com perda só é gravada se a cópia anterior estiver guardada.
      const persisted = kept.ok || lossless ? this.save(data).ok : false;
      return { status: 'migrated', data, fromVersion, fixes, backupKept: kept.ok, persisted };
    }
    if (fixes.length) {
      const kept = this.createRestorePoint(raw, 'Cópia automática antes de consertar vínculos entre agenda e financeiro');
      // Consertar vínculos não apaga atendimentos nem lançamentos: grava mesmo sem a cópia, e o resultado é informado.
      const persisted = this.save(data).ok;
      return { status: 'ok', data, fixes, backupKept: kept.ok, persisted };
    }
    return { status: 'ok', data, fixes };
  }

  save(data: AppData): WriteResult {
    return this.write(STORAGE_KEYS.data, JSON.stringify(data));
  }

  createRestorePoint(raw: string, reason: string): WriteResult {
    return this.write(STORAGE_KEYS.restorePoint, JSON.stringify({ savedAt: this.now().toISOString(), reason, raw } satisfies SavedCopy));
  }

  getRestorePoint(): SavedCopy | null {
    return this.readCopy(STORAGE_KEYS.restorePoint);
  }

  quarantine(raw: string, reason: string): WriteResult {
    return this.write(STORAGE_KEYS.quarantine, JSON.stringify({ savedAt: this.now().toISOString(), reason, raw } satisfies SavedCopy));
  }

  getQuarantine(): SavedCopy | null {
    return this.readCopy(STORAGE_KEYS.quarantine);
  }

  private readCopy(key: string): SavedCopy | null {
    const raw = this.read(key);
    if (!raw) return null;
    try {
      const copy = JSON.parse(raw) as Partial<SavedCopy>;
      if (typeof copy.savedAt === 'string' && typeof copy.reason === 'string' && typeof copy.raw === 'string') {
        return { savedAt: copy.savedAt, reason: copy.reason, raw: copy.raw };
      }
    } catch {
      // cópia ilegível: tratada como inexistente
    }
    return null;
  }

  usage(): StorageUsage {
    const used = Object.values(STORAGE_KEYS).reduce((sum, key) => sum + key.length + (this.read(key)?.length ?? 0), 0);
    return { used, limit: APPROX_STORAGE_LIMIT, ratio: used / APPROX_STORAGE_LIMIT };
  }
}

const resolved = typeof window === 'undefined' ? { storage: new MemoryStorage(), persistent: false } : browserStorage();
export const repository: DataRepository = new LocalStorageRepository(resolved.storage, resolved.persistent);
