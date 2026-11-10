/**
 * Central de formulários: qualquer tela pode abrir "novo agendamento",
 * "editar cliente" etc. sem duplicar código.
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Appointment, Client, ID, Service, Transaction } from '@/types';
import { useStore } from '@/store/AppStore';
import { ClientForm } from './clients/ClientForm';
import { ServiceForm } from './services/ServiceForm';
import { AppointmentForm } from './appointments/AppointmentForm';
import { AppointmentDetail } from './appointments/AppointmentDetail';
import { TransactionForm } from './finance/TransactionForm';

type Dialog =
  | { kind: 'client'; client?: Client }
  | { kind: 'service'; service?: Service }
  | { kind: 'appointment'; id?: ID; initial?: Partial<Appointment> }
  | { kind: 'appointmentDetail'; id: ID }
  | { kind: 'transaction'; transaction?: Transaction; initial?: Partial<Transaction> };

interface FormsApi {
  openClient: (client?: Client) => void;
  openService: (service?: Service) => void;
  openAppointment: (initial?: Partial<Appointment>) => void;
  editAppointment: (id: ID) => void;
  openAppointmentDetail: (id: ID) => void;
  openTransaction: (transaction?: Transaction, initial?: Partial<Transaction>) => void;
}

const FormsContext = createContext<FormsApi | null>(null);

export function FormsHost({ children }: { children: ReactNode }) {
  const { data } = useStore();
  const [stack, setStack] = useState<Dialog[]>([]);
  const push = useCallback((d: Dialog) => setStack((s) => [...s, d]), []);
  const pop = useCallback(() => setStack((s) => s.slice(0, -1)), []);

  const api = useMemo<FormsApi>(
    () => ({
      openClient: (client) => push({ kind: 'client', client }),
      openService: (service) => push({ kind: 'service', service }),
      openAppointment: (initial) => push({ kind: 'appointment', initial }),
      editAppointment: (id) => push({ kind: 'appointment', id }),
      openAppointmentDetail: (id) => push({ kind: 'appointmentDetail', id }),
      openTransaction: (transaction, initial) => push({ kind: 'transaction', transaction, initial }),
    }),
    [push],
  );

  return (
    <FormsContext.Provider value={api}>
      {children}
      {stack.map((d, i) => {
        const key = `${d.kind}-${i}`;
        switch (d.kind) {
          case 'client':
            return <ClientForm key={key} client={d.client} onClose={pop} />;
          case 'service':
            return <ServiceForm key={key} service={d.service} onClose={pop} />;
          case 'appointment':
            return (
              <AppointmentForm
                key={key}
                appointment={d.id ? data.appointments.find((a) => a.id === d.id) : undefined}
                initial={d.initial}
                onClose={pop}
              />
            );
          case 'appointmentDetail':
            return <AppointmentDetail key={key} id={d.id} onClose={pop} onEdit={api.editAppointment} />;
          case 'transaction':
            return <TransactionForm key={key} transaction={d.transaction} initial={d.initial} onClose={pop} />;
          default:
            return null;
        }
      })}
    </FormsContext.Provider>
  );
}

export function useForms(): FormsApi {
  const ctx = useContext(FormsContext);
  if (!ctx) throw new Error('useForms precisa estar dentro de <FormsHost>.');
  return ctx;
}
