import { useId, useState, type FormEvent } from 'react';
import type { Client, ClientStatus } from '@/types';
import { Button, Modal, Select, TextArea, TextInput, useFeedback } from '@/components/ui';
import { useStore } from '@/store/AppStore';
import { maskPhone } from '@/lib/format';
import { todayISO } from '@/lib/dates';

interface Props {
  client?: Client;
  onClose: () => void;
  onSaved?: (client: Client) => void;
}

export function ClientForm({ client, onClose, onSaved }: Props) {
  const { data, save } = useStore();
  const { toast } = useFeedback();
  const formId = useId();
  const [name, setName] = useState(client?.name ?? '');
  const [phone, setPhone] = useState(client?.phone ?? '');
  const [email, setEmail] = useState(client?.email ?? '');
  const [birthDate, setBirthDate] = useState(client?.birthDate ?? '');
  const [status, setStatus] = useState<ClientStatus>(client?.status ?? 'ativo');
  const [tags, setTags] = useState((client?.tags ?? []).join(', '));
  const [notes, setNotes] = useState(client?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const digits = phone.replace(/\D/g, '');
  const duplicate = digits.length >= 10 && data.clients.find((c) => c.id !== client?.id && c.phone.replace(/\D/g, '') === digits);

  function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (name.trim().length < 3) errs.name = 'Informe o nome completo (mínimo de 3 letras).';
    if (digits.length < 10) errs.phone = 'Informe o telefone com DDD, por exemplo (41) 99999-0000.';
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = 'Confira o e-mail: falta o @ ou o domínio.';
    if (birthDate && birthDate > todayISO()) errs.birthDate = 'A data de nascimento não pode estar no futuro.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const saved = save('clients', {
      id: client?.id,
      name: name.trim(),
      phone: maskPhone(phone),
      email: email.trim() || undefined,
      birthDate: birthDate || undefined,
      status,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      notes: notes.trim() || undefined,
      createdAt: client?.createdAt ?? todayISO(),
    });
    toast(client ? 'Cliente atualizado.' : 'Cliente cadastrado.');
    onSaved?.(saved);
    onClose();
  }

  return (
    <Modal
      open
      title={client ? 'Editar cliente' : 'Novo cliente'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" type="submit" form={formId} icon="check">{client ? 'Salvar alterações' : 'Cadastrar cliente'}</Button>
        </>
      }
    >
      <form id={formId} className="form-grid" onSubmit={submit} noValidate>
        <TextInput label="Nome completo" required value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="off" fieldClass="span-2" />
        <TextInput
          label="Telefone / WhatsApp"
          required
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(maskPhone(e.target.value))}
          error={errors.phone}
          hint={duplicate ? `Já existe um cadastro com este telefone: ${duplicate.name}.` : undefined}
        />
        <TextInput label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        <TextInput label="Data de nascimento" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} error={errors.birthDate} />
        <Select
          label="Situação"
          value={status}
          onChange={(e) => setStatus(e.target.value as ClientStatus)}
          options={[
            { value: 'ativo', label: 'Ativo' },
            { value: 'inativo', label: 'Inativo' },
          ]}
        />
        <TextInput label="Etiquetas" value={tags} onChange={(e) => setTags(e.target.value)} hint="Separe por vírgula. Ex.: VIP, Indicação" fieldClass="span-2" />
        <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Preferências, alergias, cuidados especiais…" fieldClass="span-2" />
      </form>
    </Modal>
  );
}
