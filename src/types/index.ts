/**
 * Modelo de dados do Meu Negócio.
 * Estes tipos espelham as tabelas planejadas no PostgreSQL (Supabase):
 * clients, services, appointments, transactions e business_settings.
 * Valores em dinheiro são sempre inteiros em centavos.
 * Datas são strings ISO "AAAA-MM-DD"; horários, "HH:MM".
 */

export type ID = string;

export type ClientStatus = 'ativo' | 'inativo';

export interface Client {
  id: ID;
  name: string;
  phone: string;
  email?: string;
  birthDate?: string;
  notes?: string;
  tags: string[];
  status: ClientStatus;
  createdAt: string;
}

export interface Service {
  id: ID;
  name: string;
  category: string;
  description?: string;
  durationMin: number;
  priceCents: number;
  costCents: number;
  active: boolean;
  color: ServiceColor;
}

export type ServiceColor = 'c1' | 'c2' | 'c3' | 'c4' | 'c5' | 'c6';

export type AppointmentStatus = 'agendado' | 'confirmado' | 'concluido' | 'cancelado' | 'faltou';

export interface Appointment {
  id: ID;
  clientId: ID;
  serviceId: ID;
  date: string;
  start: string;
  durationMin: number;
  priceCents: number;
  status: AppointmentStatus;
  notes?: string;
  transactionId?: ID;
}

export type TxType = 'receita' | 'despesa';
export type TxStatus = 'pago' | 'pendente';
export type PaymentMethod =
  | 'pix'
  | 'dinheiro'
  | 'cartao_credito'
  | 'cartao_debito'
  | 'transferencia'
  | 'boleto';

export interface Transaction {
  id: ID;
  type: TxType;
  description: string;
  category: string;
  amountCents: number;
  dueDate: string;
  paidDate?: string;
  status: TxStatus;
  method?: PaymentMethod;
  clientId?: ID;
  appointmentId?: ID;
  notes?: string;
}

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface DayHours {
  open: boolean;
  start: string;
  end: string;
}

export type ThemePreference = 'system' | 'light' | 'dark';

export interface BusinessSettings {
  businessName: string;
  ownerName: string;
  segment: string;
  document: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  hours: Record<Weekday, DayHours>;
  slotMinutes: number;
  theme: ThemePreference;
  monthlyGoalCents: number;
  incomeCategories: string[];
  expenseCategories: string[];
  reminderTemplate: string;
}

/** Origem do conjunto de dados: demonstração (fictícios) ou do próprio negócio. */
export type DataOrigin = 'demo' | 'proprio';

export interface AppMeta {
  origin: DataOrigin;
  /** Quando este conjunto de dados foi criado (data e hora ISO 8601). */
  createdAt: string;
}

export interface AppData {
  /** Versão do formato dos dados. Mudanças de formato exigem migração (src/data/migrations.ts). */
  schemaVersion: number;
  meta: AppMeta;
  clients: Client[];
  services: Service[];
  appointments: Appointment[];
  transactions: Transaction[];
  settings: BusinessSettings;
}
