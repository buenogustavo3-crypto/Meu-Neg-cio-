import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { centsToInput, parseMoney } from '@/lib/format';

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: (id: string, describedBy?: string) => ReactNode;
}

/** Envolve um controle com rótulo, dica e mensagem de erro acessíveis. */
export function Field({ label, hint, error, required, className = '', children }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`field ${error ? 'field--error' : ''} ${className}`}>
      <label className="field__label" htmlFor={id}>
        {label}
        {required && <span className="field__req" aria-hidden="true"> *</span>}
      </label>
      {children(id, describedBy)}
      {hint && !error && <span id={hintId} className="field__hint">{hint}</span>}
      {error && <span id={errId} className="field__error" role="alert">{error}</span>}
    </div>
  );
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & { label: string; hint?: string; error?: string; fieldClass?: string };

export function TextInput({ label, hint, error, required, fieldClass, ...rest }: InputProps) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={fieldClass}>
      {(id, describedBy) => (
        <input id={id} className="input" aria-invalid={!!error} aria-describedby={describedBy} required={required} {...rest} />
      )}
    </Field>
  );
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> & {
  label: string;
  hint?: string;
  error?: string;
  fieldClass?: string;
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
};

export function Select({ label, hint, error, required, options, placeholder, fieldClass, ...rest }: SelectProps) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={fieldClass}>
      {(id, describedBy) => (
        <select id={id} className="input select" aria-invalid={!!error} aria-describedby={describedBy} required={required} {...rest}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      )}
    </Field>
  );
}

type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & { label: string; hint?: string; error?: string; fieldClass?: string };

export function TextArea({ label, hint, error, required, fieldClass, ...rest }: TextAreaProps) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={fieldClass}>
      {(id, describedBy) => (
        <textarea id={id} className="input textarea" aria-invalid={!!error} aria-describedby={describedBy} required={required} rows={3} {...rest} />
      )}
    </Field>
  );
}

interface MoneyInputProps {
  label: string;
  valueCents: number | null;
  onChange: (cents: number | null) => void;
  hint?: string;
  error?: string;
  required?: boolean;
  fieldClass?: string;
}

/** Campo de valor em reais. Guarda centavos e aceita "1.234,56" ou "80". */
export function MoneyInput({ label, valueCents, onChange, hint, error, required, fieldClass }: MoneyInputProps) {
  const [text, setText] = useState(valueCents == null ? '' : centsToInput(valueCents));
  return (
    <Field label={label} hint={hint} error={error} required={required} className={fieldClass}>
      {(id, describedBy) => (
        <div className="input-affix">
          <span className="input-affix__text" aria-hidden="true">R$</span>
          <input
            id={id}
            className="input"
            inputMode="decimal"
            placeholder="0,00"
            value={text}
            aria-invalid={!!error}
            aria-describedby={describedBy}
            onChange={(e) => {
              const v = e.target.value.replace(/[^\d.,]/g, '');
              setText(v);
              onChange(parseMoney(v));
            }}
            onBlur={() => {
              const cents = parseMoney(text);
              if (cents != null) setText(centsToInput(cents));
            }}
          />
        </div>
      )}
    </Field>
  );
}

interface SwitchProps {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  description?: string;
  id?: string;
}

export function Switch({ label, checked, onChange, description, id }: SwitchProps) {
  const auto = useId();
  const sid = id ?? auto;
  return (
    <div className="switch-row">
      <div className="switch-row__text">
        <label htmlFor={sid} className="switch-row__label">{label}</label>
        {description && <span className="switch-row__desc">{description}</span>}
      </div>
      <button
        id={sid}
        type="button"
        role="switch"
        aria-checked={checked}
        className={`switch ${checked ? 'switch--on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="switch__thumb" />
      </button>
    </div>
  );
}
