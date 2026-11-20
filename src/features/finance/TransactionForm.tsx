import { useId, useMemo, useState, type FormEvent } from 'react';
import type { PaymentMethod, Transaction, TxStatus, TxType } from '@/types';
import { Button, Modal, MoneyInput, Segmented, Select, TextArea, TextInput, useFeedback } from '@/components/ui';
import { useStore } from '@/store/AppStore';
import { PAYMENT_METHODS } from '@/lib/format';
import { todayISO } from '@/lib/dates';
import { Icon } from '@/components/icons';

interface Props {
  transaction?: Transaction;
  initial?: Partial<Transaction>;
  onClose: () => void;
}

const METHOD_OPTIONS = (Object.keys(PAYMENT_METHODS) as PaymentMethod[]).map((m) => ({ value: m, label: PAYMENT_METHODS[m] }));

export function TransactionForm({ transaction, initial, onClose }: Props) {
  const { data, saveTransaction } = useStore();
  const { toast } = useFeedback();
  const formId = useId();
  const base = transaction ?? initial ?? {};
  const [type, setType] = useState<TxType>(base.type ?? 'receita');
  const [description, setDescription] = useState(base.description ?? '');
  const [category, setCategory] = useState(base.category ?? '');
  const [amount, setAmount] = useState<number | null>(base.amountCents ?? null);
  const [dueDate, setDueDate] = useState(base.dueDate ?? todayISO());
  const [status, setStatus] = useState<TxStatus>(base.status ?? 'pago');
  const [paidDate, setPaidDate] = useState(base.paidDate ?? todayISO());
  const [method, setMethod] = useState<PaymentMethod>(base.method ?? 'pix');
  const [clientId, setClientId] = useState(base.clientId ?? '');
  const [notes, setNotes] = useState(base.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Recebimento de um atendimento: continua receita, e o valor alterado aqui também atualiza o atendimento.
  const linkedAppointment = transaction?.appointmentId ? data.appointments.find((a) => a.id === transaction.appointmentId) : undefined;

  const categories = type === 'receita' ? data.settings.incomeCategories : data.settings.expenseCategories;
  const categoryOptions = useMemo(() => {
    const list = category && !categories.includes(category) ? [...categories, category] : categories;
    return list.map((c) => ({ value: c, label: c }));
  }, [categories, category]);
  const clientOptions = useMemo(
    () => [...data.clients].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map((c) => ({ value: c.id, label: c.name })),
    [data.clients],
  );

  function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (description.trim().length < 3) errs.description = 'Descreva o lançamento.';
    if (!category) errs.category = 'Escolha uma categoria.';
    if (amount == null || amount <= 0) errs.amount = 'Informe um valor maior que zero.';
    if (!dueDate) errs.dueDate = 'Informe a data.';
    if (status === 'pago' && !paidDate) errs.paidDate = 'Informe a data do pagamento.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const result = saveTransaction({
      id: transaction?.id,
      type,
      description: description.trim(),
      category,
      amountCents: amount!,
      dueDate,
      status,
      paidDate: status === 'pago' ? paidDate : undefined,
      method: status === 'pago' ? method : undefined,
      clientId: type === 'receita' && clientId ? clientId : undefined,
      notes: notes.trim() || undefined,
    });
    if (!result.ok) {
      setSubmitError(result.error);
      return;
    }
    toast(transaction ? 'Lançamento atualizado.' : type === 'receita' ? 'Receita registrada.' : 'Despesa registrada.');
    onClose();
  }

  return (
    <Modal
      open
      title={transaction ? 'Editar lançamento' : 'Novo lançamento'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" type="submit" form={formId} icon="check">{transaction ? 'Salvar alterações' : 'Registrar'}</Button>
        </>
      }
    >
      <form id={formId} className="form-grid" onSubmit={submit} noValidate>
        {linkedAppointment ? (
          <p className="span-2 notice notice--info">
            <Icon name="agenda" size={18} />
            <span>Este lançamento é o recebimento de um atendimento da agenda. Se mudar o valor aqui, o atendimento acompanha.</span>
          </p>
        ) : (
          <div className="span-2">
            <Segmented
              label="Tipo de lançamento"
              value={type}
              onChange={(v) => { setType(v); setCategory(''); }}
              options={[
                { value: 'receita', label: 'Receita (entrada)', icon: 'arrowDown' },
                { value: 'despesa', label: 'Despesa (saída)', icon: 'arrowUp' },
              ]}
            />
          </div>
        )}
        <TextInput label="Descrição" required value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} fieldClass="span-2" />
        <Select label="Categoria" required value={category} onChange={(e) => setCategory(e.target.value)} options={categoryOptions} placeholder="Selecione" error={errors.category} />
        <MoneyInput label="Valor" required valueCents={amount} onChange={setAmount} error={errors.amount} />
        <TextInput label="Vencimento" type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} error={errors.dueDate} />
        <Select
          label="Situação"
          value={status}
          onChange={(e) => setStatus(e.target.value as TxStatus)}
          options={[
            { value: 'pago', label: type === 'receita' ? 'Recebido' : 'Pago' },
            { value: 'pendente', label: type === 'receita' ? 'A receber' : 'A pagar' },
          ]}
        />
        {status === 'pago' && (
          <>
            <TextInput label={type === 'receita' ? 'Recebido em' : 'Pago em'} type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} error={errors.paidDate} />
            <Select label="Forma de pagamento" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} options={METHOD_OPTIONS} />
          </>
        )}
        {type === 'receita' && (
          <Select label="Cliente (opcional)" value={clientId} onChange={(e) => setClientId(e.target.value)} options={clientOptions} placeholder="Sem cliente vinculado" fieldClass="span-2" />
        )}
        <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} fieldClass="span-2" />
        {submitError && (
          <div className="span-2 notice notice--bad" role="alert">
            <Icon name="alert" size={18} />
            <p>{submitError}</p>
          </div>
        )}
      </form>
    </Modal>
  );
}

interface PaymentProps {
  title: string;
  amountLabel: string;
  confirmLabel: string;
  onConfirm: (method: PaymentMethod) => void;
  onClose: () => void;
}

/** Pergunta a forma de pagamento antes de dar baixa. */
export function PaymentDialog({ title, amountLabel, confirmLabel, onConfirm, onClose }: PaymentProps) {
  const [method, setMethod] = useState<PaymentMethod>('pix');
  return (
    <Modal
      open
      size="sm"
      title={title}
      subtitle={amountLabel}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon="check" onClick={() => { onConfirm(method); onClose(); }}>{confirmLabel}</Button>
        </>
      }
    >
      <div className="method-grid" role="radiogroup" aria-label="Forma de pagamento">
        {METHOD_OPTIONS.map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={method === m.value}
            className={`method ${method === m.value ? 'is-on' : ''}`}
            onClick={() => setMethod(m.value)}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="muted small">Registro interno do Meu Negócio. Nenhuma cobrança é feita nesta versão.</p>
    </Modal>
  );
}
