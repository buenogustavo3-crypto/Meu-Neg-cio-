import { useId, useMemo, useState, type FormEvent } from 'react';
import type { Service, ServiceColor } from '@/types';
import { Button, Field, Modal, MoneyInput, Select, Switch, TextArea, TextInput, useFeedback } from '@/components/ui';
import { useStore } from '@/store/AppStore';
import { duration, money, percent } from '@/lib/format';

interface Props {
  service?: Service;
  onClose: () => void;
}

const COLORS: ServiceColor[] = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];
const DURATIONS = Array.from({ length: 16 }, (_, i) => (i + 1) * 15);

export function ServiceForm({ service, onClose }: Props) {
  const { data, save } = useStore();
  const { toast } = useFeedback();
  const formId = useId();
  const [name, setName] = useState(service?.name ?? '');
  const [category, setCategory] = useState(service?.category ?? '');
  const [durationMin, setDurationMin] = useState(service?.durationMin ?? 60);
  const [price, setPrice] = useState<number | null>(service?.priceCents ?? null);
  const [cost, setCost] = useState<number | null>(service?.costCents ?? 0);
  const [color, setColor] = useState<ServiceColor>(service?.color ?? 'c1');
  const [active, setActive] = useState(service?.active ?? true);
  const [description, setDescription] = useState(service?.description ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const categories = useMemo(() => Array.from(new Set(data.services.map((s) => s.category))).sort(), [data.services]);
  const margin = price != null ? price - (cost ?? 0) : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = 'Dê um nome ao serviço.';
    if (!category.trim()) errs.category = 'Escolha ou digite uma categoria.';
    if (price == null) errs.price = 'Informe o preço cobrado.';
    if (cost != null && price != null && cost > price) errs.cost = 'O custo está maior que o preço: o serviço daria prejuízo.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    save('services', {
      id: service?.id,
      name: name.trim(),
      category: category.trim(),
      durationMin,
      priceCents: price!,
      costCents: cost ?? 0,
      color,
      active,
      description: description.trim() || undefined,
    });
    toast(service ? 'Serviço atualizado.' : 'Serviço cadastrado.');
    onClose();
  }

  return (
    <Modal
      open
      title={service ? 'Editar serviço' : 'Novo serviço'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" type="submit" form={formId} icon="check">{service ? 'Salvar alterações' : 'Cadastrar serviço'}</Button>
        </>
      }
    >
      <form id={formId} className="form-grid" onSubmit={submit} noValidate>
        <TextInput label="Nome do serviço" required value={name} onChange={(e) => setName(e.target.value)} error={errors.name} fieldClass="span-2" />
        <TextInput label="Categoria" required value={category} onChange={(e) => setCategory(e.target.value)} error={errors.category} list={`${formId}-cats`} />
        <datalist id={`${formId}-cats`}>
          {categories.map((c) => <option key={c} value={c} />)}
        </datalist>
        <Select
          label="Duração"
          value={String(durationMin)}
          onChange={(e) => setDurationMin(Number(e.target.value))}
          options={DURATIONS.map((d) => ({ value: String(d), label: duration(d) }))}
        />
        <MoneyInput label="Preço" required valueCents={price} onChange={setPrice} error={errors.price} />
        <MoneyInput label="Custo de material" valueCents={cost} onChange={setCost} error={errors.cost} hint="Usado para calcular a margem." />
        <div className="span-2 margin-preview">
          <span>Margem por atendimento</span>
          <strong className={margin != null && margin < 0 ? 'text-bad' : ''}>
            {margin == null ? '—' : `${money(margin)} (${percent(price ? margin / price : 0)})`}
          </strong>
        </div>
        <Field label="Cor na agenda" className="span-2">
          {(id) => (
            <div id={id} className="swatches" role="radiogroup" aria-label="Cor na agenda">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={color === c}
                  aria-label={`Cor ${c.slice(1)}`}
                  className={`swatch swatch--${c} ${color === c ? 'is-on' : ''}`}
                  onClick={() => setColor(c)}
                />
              ))}
            </div>
          )}
        </Field>
        <TextArea label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} fieldClass="span-2" />
        <div className="span-2">
          <Switch label="Disponível para agendamento" checked={active} onChange={setActive} description="Serviços inativos continuam no histórico, mas não aparecem para novos agendamentos." />
        </div>
      </form>
    </Modal>
  );
}
