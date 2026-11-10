/**
 * Camada de persistência.
 *
 * Nesta primeira versão os dados ficam no navegador (localStorage), sem
 * servidor e sem sincronização entre aparelhos. É um recurso padrão de
 * qualquer navegador, não depende do Claude.
 *
 * Na fase de backend, criaremos um SupabaseRepository que implementa a mesma
 * interface DataRepository, lendo e gravando nas tabelas do PostgreSQL.
 * As telas não precisam mudar: elas só conversam com o AppStore.
 */
import type { AppData } from '@/types';
import { SCHEMA_VERSION } from '@/data/demo';

export interface DataRepository {
  /** Nome exibido na tela de Configurações. */
  readonly label: string;
  /** Se os dados são compartilhados entre aparelhos. */
  readonly syncsAcrossDevices: boolean;
  load(): AppData | null;
  save(data: AppData): void;
  clear(): void;
}

const STORAGE_KEY = 'meu-negocio:dados:v1';

export class LocalStorageRepository implements DataRepository {
  readonly label = 'Somente neste navegador';
  readonly syncsAcrossDevices = false;

  load(): AppData | null {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AppData;
      if (parsed.schemaVersion !== SCHEMA_VERSION) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  save(data: AppData): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Armazenamento indisponível (janela anônima, cota cheia): a sessão segue em memória.
    }
  }

  clear(): void {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignorado
    }
  }
}

export const repository: DataRepository = new LocalStorageRepository();
