/**
 * Estado global da aplicação (React Context + reducer).
 * Todas as alterações de dados passam pelas ações deste arquivo, o que
 * facilita trocar a persistência local pela do Supabase na próxima fase.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import type {
  AppData,
  Appointment,
  AppointmentStatus,
  BusinessSettings,
  Client,
  ID,
  PaymentMethod,
  Service,
  Transaction,
} from '@/types';
import { buildDemoData, defaultSettings, SCHEMA_VERSION } from '@/data/demo';
import { repository } from '@/services/repository';
import { newId } from '@/lib/id';
import { todayISO } from '@/lib/dates';

type Collection = 'clients' | 'services' | 'appointments' | 'transactions';
type EntityOf<C extends Collection> = C extends 'clients'
  ? Client
  : C extends 'services'
    ? Service
    : C extends 'appointments'
      ? Appointment
      : Transaction;

type Action =
  | { type: 'upsert'; collection: Collection; item: Client | Service | Appointment | Transaction }
  | { type: 'remove'; collection: Collection; id: ID }
  | { type: 'settings'; patch: Partial<BusinessSettings> }
  | { type: 'replace'; data: AppData };

function reducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'upsert': {
      const list = state[action.collection] as Array<{ id: ID }>;
      const exists = list.some((x) => x.id === action.item.id);
      const next = exists ? list.map((x) => (x.id === action.item.id ? action.item : x)) : [...list, action.item];
      return { ...state, [action.collection]: next };
    }
    case 'remove': {
      const list = state[action.collection] as Array<{ id: ID }>;
      return { ...state, [action.collection]: list.filter((x) => x.id !== action.id) };
    }
    case 'settings':
      return { ...state, settings: { ...state.settings, ...action.patch } };
    case 'replace':
      return action.data;
    default:
      return state;
  }
}

function emptyData(): AppData {
  return { schemaVersion: SCHEMA_VERSION, clients: [], services: [], appointments: [], transactions: [], settings: defaultSettings() };
}

function init(): AppData {
  return repository.load() ?? buildDemoData();
}

export interface AppStore {
  data: AppData;
  save<C extends Collection>(collection: C, item: Omit<EntityOf<C>, 'id'> & { id?: ID }): EntityOf<C>;
  remove(collection: Collection, id: ID): void;
  setAppointmentStatus(id: ID, status: AppointmentStatus): void;
  completeAppointment(id: ID, payment: { paid: boolean; method?: PaymentMethod }): void;
  markTransactionPaid(id: ID, method: PaymentMethod, paidDate?: string): void;
  updateSettings(patch: Partial<BusinessSettings>): void;
  resetDemo(): void;
  clearAll(): void;
  importData(data: AppData): void;
  storageLabel: string;
  syncsAcrossDevices: boolean;
}

const StoreContext = createContext<AppStore | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [data, dispatch] = useReducer(reducer, undefined, init);

  useEffect(() => {
    repository.save(data);
  }, [data]);

  const save = useCallback(
    <C extends Collection>(collection: C, item: Omit<EntityOf<C>, 'id'> & { id?: ID }): EntityOf<C> => {
      const full = { ...item, id: item.id ?? newId() } as unknown as EntityOf<C>;
      dispatch({ type: 'upsert', collection, item: full });
      return full;
    },
    [],
  );

  const remove = useCallback((collection: Collection, id: ID) => dispatch({ type: 'remove', collection, id }), []);

  const setAppointmentStatus = useCallback(
    (id: ID, status: AppointmentStatus) => {
      const appt = data.appointments.find((a) => a.id === id);
      if (!appt) return;
      dispatch({ type: 'upsert', collection: 'appointments', item: { ...appt, status } });
    },
    [data.appointments],
  );

  const completeAppointment = useCallback(
    (id: ID, payment: { paid: boolean; method?: PaymentMethod }) => {
      const appt = data.appointments.find((a) => a.id === id);
      if (!appt) return;
      const service = data.services.find((s) => s.id === appt.serviceId);
      const client = data.clients.find((c) => c.id === appt.clientId);
      const today = todayISO();
      const existing = appt.transactionId ? data.transactions.find((t) => t.id === appt.transactionId) : undefined;
      const tx: Transaction = {
        id: existing?.id ?? newId(),
        type: 'receita',
        description: `${service?.name ?? 'Serviço'} — ${client?.name ?? 'Cliente'}`,
        category: existing?.category ?? 'Serviços',
        amountCents: appt.priceCents,
        dueDate: existing?.dueDate ?? appt.date,
        status: payment.paid ? 'pago' : 'pendente',
        paidDate: payment.paid ? today : undefined,
        method: payment.paid ? payment.method : undefined,
        clientId: appt.clientId,
        appointmentId: appt.id,
      };
      dispatch({ type: 'upsert', collection: 'transactions', item: tx });
      dispatch({ type: 'upsert', collection: 'appointments', item: { ...appt, status: 'concluido', transactionId: tx.id } });
    },
    [data.appointments, data.services, data.clients, data.transactions],
  );

  const markTransactionPaid = useCallback(
    (id: ID, method: PaymentMethod, paidDate = todayISO()) => {
      const tx = data.transactions.find((t) => t.id === id);
      if (!tx) return;
      dispatch({ type: 'upsert', collection: 'transactions', item: { ...tx, status: 'pago', method, paidDate } });
    },
    [data.transactions],
  );

  const updateSettings = useCallback((patch: Partial<BusinessSettings>) => dispatch({ type: 'settings', patch }), []);
  const resetDemo = useCallback(() => dispatch({ type: 'replace', data: buildDemoData() }), []);
  const clearAll = useCallback(() => {
    const settings = data.settings;
    dispatch({ type: 'replace', data: { ...emptyData(), settings: { ...settings } } });
  }, [data.settings]);

  const importData = useCallback((incoming: AppData) => dispatch({ type: 'replace', data: incoming }), []);

  const value = useMemo<AppStore>(
    () => ({
      data,
      save,
      remove,
      setAppointmentStatus,
      completeAppointment,
      markTransactionPaid,
      updateSettings,
      resetDemo,
      clearAll,
      importData,
      storageLabel: repository.label,
      syncsAcrossDevices: repository.syncsAcrossDevices,
    }),
    [data, save, remove, setAppointmentStatus, completeAppointment, markTransactionPaid, updateSettings, resetDemo, clearAll, importData],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): AppStore {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore precisa estar dentro de <AppStoreProvider>.');
  return ctx;
}
