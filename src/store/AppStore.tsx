/**
 * Estado global da aplicação.
 *
 * - Agenda e financeiro só mudam pelas operações de src/lib/operations.ts, que garantem as regras de consistência.
 * - Toda gravação passa pelo repositório, e falhas aparecem para a pessoa (nunca são engolidas).
 * - Ações que substituem todos os dados guardam antes um ponto de restauração; se não der, nada é alterado.
 * - Dados que não puderam ser abertos levam à tela de recuperação, sem nada ser sobrescrito.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppData, Appointment, AppointmentStatus, BusinessSettings, Client, ID, PaymentMethod, Service, Transaction } from '@/types';
import { buildDemoData } from '@/data/demo';
import { CURRENT_SCHEMA_VERSION } from '@/data/migrations';
import { parseAppData } from '@/data/backup';
import { repository, STORAGE_KEYS, type LoadResult, type SavedCopy, type StorageUsage } from '@/services/repository';
import * as ops from '@/lib/operations';
import { newId } from '@/lib/id';
import { todayISO } from '@/lib/dates';
import { RecoveryScreen } from '@/app/RecoveryScreen';

type Editable = 'clients' | 'services';
type EntityOf<C extends Editable> = C extends 'clients' ? Client : Service;

export type ActionResult = { ok: true } | { ok: false; error: string };

export type Persistence =
  | { state: 'saved' }
  | { state: 'error'; message: string }
  | { state: 'memory'; message: string }
  | { state: 'paused'; message: string };

export interface BootNotice {
  title: string;
  lines: string[];
}

export interface AppStore {
  data: AppData;
  /** Clientes e serviços (sem regras de vínculo com o financeiro). */
  save<C extends Editable>(collection: C, item: Omit<EntityOf<C>, 'id'> & { id?: ID }): EntityOf<C>;
  remove(collection: Editable, id: ID): void;
  saveAppointment(input: ops.AppointmentInput): ops.OpResult<Appointment>;
  removeAppointment(id: ID): ops.OpResult<Appointment>;
  setAppointmentStatus(id: ID, status: AppointmentStatus): ops.OpResult<Appointment>;
  completeAppointment(id: ID, payment: ops.PaymentChoice): ops.OpResult<Transaction>;
  saveTransaction(input: ops.TransactionInput): ops.OpResult<Transaction>;
  removeTransaction(id: ID): ops.OpResult<Transaction>;
  markTransactionPaid(id: ID, method: PaymentMethod, paidDate?: string): ops.OpResult<Transaction>;
  updateSettings(patch: Partial<BusinessSettings>): void;
  resetDemo(): ActionResult;
  clearAll(): ActionResult;
  importData(data: AppData): ActionResult;
  restoreFromPoint(): ActionResult;
  restorePoint: SavedCopy | null;
  persistence: Persistence;
  notice: BootNotice | null;
  dismissNotice(): void;
  usage: StorageUsage;
  storageLabel: string;
  syncsAcrossDevices: boolean;
}

const MEMORY_MESSAGE =
  'Este navegador não está permitindo salvar dados (janela anônima ou armazenamento bloqueado). O que você fizer agora vale só enquanto esta página estiver aberta.';
const PAUSED_MESSAGE =
  'Os dados foram alterados em outra aba ou janela. Para não apagar essas alterações, esta aba parou de salvar. Recarregue a página para continuar.';
const BOOT_UNSAVED_MESSAGE = 'Não foi possível gravar a atualização dos seus dados. Copie um backup em Configurações › Dados e backup.';
const NO_COPY_LINE = 'Não houve espaço para guardar uma cópia da versão anterior. Copie um backup agora em Configurações › Dados e backup.';

const StoreContext = createContext<AppStore | null>(null);

function upsert<T extends { id: ID }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}

function bootNotice(boot: LoadResult): BootNotice | null {
  if (boot.status === 'migrated') {
    return {
      title: 'Seus dados foram atualizados para a nova versão do Meu Negócio.',
      lines: [
        boot.backupKept ? 'Uma cópia da versão anterior foi guardada e pode ser recuperada em Configurações › Dados e backup.' : NO_COPY_LINE,
        ...boot.fixes,
      ],
    };
  }
  if (boot.status === 'ok' && boot.fixes.length) {
    return {
      title: 'Alguns vínculos entre agenda e financeiro foram consertados ao abrir seus dados.',
      lines: [
        ...boot.fixes,
        boot.backupKept === false ? NO_COPY_LINE : 'A versão anterior foi guardada como ponto de restauração em Configurações › Dados e backup.',
      ],
    };
  }
  return null;
}

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [boot, setBoot] = useState<LoadResult>(() => repository.load());
  if (boot.status === 'invalid' || boot.status === 'future') {
    return <RecoveryScreen problem={boot} onResolved={(data) => setBoot({ status: 'ok', data, fixes: [] })} />;
  }
  return <LoadedStore boot={boot}>{children}</LoadedStore>;
}

type ReadyBoot = Exclude<LoadResult, { status: 'invalid' } | { status: 'future' }>;

function LoadedStore({ boot, children }: { boot: ReadyBoot; children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => (boot.status === 'empty' ? buildDemoData() : boot.data));
  const dataRef = useRef(data);
  // Migração que não pôde guardar cópia nem gravar: não grava nada por cima dos dados antigos.
  const blocked = boot.status === 'migrated' && !boot.persisted && !boot.backupKept;
  const pausedRef = useRef(blocked);
  const firstSave = useRef(true);
  const [persistence, setPersistence] = useState<Persistence>(() => {
    if (!repository.persistent) return { state: 'memory', message: MEMORY_MESSAGE };
    // Atualização ou conserto feito ao abrir que não pôde ser gravado: avisa já, sem esperar a próxima alteração.
    if (boot.status !== 'empty' && boot.persisted === false) return { state: 'error', message: BOOT_UNSAVED_MESSAGE };
    return { state: 'saved' };
  });
  const [notice, setNotice] = useState<BootNotice | null>(() => bootNotice(boot));
  const [restorePoint, setRestorePoint] = useState<SavedCopy | null>(() => repository.getRestorePoint());
  const [usage, setUsage] = useState<StorageUsage>(() => repository.usage());

  useEffect(() => {
    if (firstSave.current) {
      firstSave.current = false;
      if (boot.status !== 'empty') return; // acabou de ser lido do armazenamento
    }
    if (pausedRef.current) return;
    const result = repository.save(data);
    if (!repository.persistent) setPersistence({ state: 'memory', message: MEMORY_MESSAGE });
    else setPersistence(result.ok ? { state: 'saved' } : { state: 'error', message: result.message });
    setUsage(repository.usage());
  }, [data, boot.status]);

  // Outra aba gravou dados: para de salvar aqui para não sobrescrever o que foi feito lá.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEYS.data) return;
      pausedRef.current = true;
      setPersistence({ state: 'paused', message: PAUSED_MESSAGE });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const commit = useCallback((next: AppData) => {
    dataRef.current = next;
    setData(next);
  }, []);

  const run = useCallback(
    <T,>(op: (current: AppData) => ops.OpResult<T>): ops.OpResult<T> => {
      const result = op(dataRef.current);
      if (result.ok) commit(result.data);
      return result;
    },
    [commit],
  );

  const replaceAll = useCallback(
    (next: AppData, reason: string): ActionResult => {
      const kept = repository.createRestorePoint(JSON.stringify(dataRef.current), reason);
      if (!kept.ok) {
        return { ok: false, error: `Antes de continuar é preciso guardar uma cópia dos dados atuais, e isso não foi possível. ${kept.message} Nada foi alterado.` };
      }
      setRestorePoint(repository.getRestorePoint());
      commit(next);
      return { ok: true };
    },
    [commit],
  );

  const value = useMemo<AppStore>(
    () => ({
      data,
      save: <C extends Editable>(collection: C, item: Omit<EntityOf<C>, 'id'> & { id?: ID }): EntityOf<C> => {
        const full = { ...item, id: item.id ?? newId() } as unknown as EntityOf<C>;
        const current = dataRef.current;
        commit(
          collection === 'clients'
            ? { ...current, clients: upsert(current.clients, full as Client) }
            : { ...current, services: upsert(current.services, full as Service) },
        );
        return full;
      },
      remove: (collection, id) => {
        const current = dataRef.current;
        commit(
          collection === 'clients'
            ? { ...current, clients: current.clients.filter((c) => c.id !== id) }
            : { ...current, services: current.services.filter((s) => s.id !== id) },
        );
      },
      saveAppointment: (input) => run((d) => ops.saveAppointment(d, input)),
      removeAppointment: (id) => run((d) => ops.removeAppointment(d, id)),
      setAppointmentStatus: (id, status) => run((d) => ops.setAppointmentStatus(d, id, status)),
      completeAppointment: (id, payment) => run((d) => ops.completeAppointment(d, id, payment, todayISO())),
      saveTransaction: (input) => run((d) => ops.saveTransaction(d, input)),
      removeTransaction: (id) => run((d) => ops.removeTransaction(d, id)),
      markTransactionPaid: (id, method, paidDate = todayISO()) => run((d) => ops.markTransactionPaid(d, id, method, paidDate)),
      updateSettings: (patch) => commit({ ...dataRef.current, settings: { ...dataRef.current.settings, ...patch } }),
      resetDemo: () => replaceAll(buildDemoData(), 'Cópia automática antes de recarregar os dados de demonstração'),
      clearAll: () =>
        replaceAll(
          {
            schemaVersion: CURRENT_SCHEMA_VERSION,
            meta: { origin: 'proprio', createdAt: new Date().toISOString() },
            clients: [],
            services: [],
            appointments: [],
            transactions: [],
            settings: { ...dataRef.current.settings },
          },
          'Cópia automática antes de apagar tudo para começar do zero',
        ),
      importData: (incoming) => replaceAll(incoming, 'Cópia automática antes de restaurar um backup'),
      restoreFromPoint: () => {
        const point = repository.getRestorePoint();
        if (!point) return { ok: false, error: 'Não há ponto de restauração guardado neste navegador.' };
        const parsed = parseAppData(point.raw);
        if (!parsed.ok) return { ok: false, error: `O ponto de restauração não pôde ser lido. ${parsed.message}` };
        return replaceAll(parsed.parsed.data, 'Cópia automática antes de voltar ao ponto de restauração anterior');
      },
      restorePoint,
      persistence,
      notice,
      dismissNotice: () => setNotice(null),
      usage,
      storageLabel: repository.label,
      syncsAcrossDevices: repository.syncsAcrossDevices,
    }),
    [data, commit, run, replaceAll, restorePoint, persistence, notice, usage],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): AppStore {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore precisa estar dentro de <AppStoreProvider>.');
  return ctx;
}
