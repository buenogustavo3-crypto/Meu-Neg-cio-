import type { ReactNode } from 'react';
import { Icon, type IconName } from '../icons';
import type { Tone } from '@/lib/labels';
import { initials } from '@/lib/format';

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

export function Card({ children, className = '', as: Tag = 'section' }: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'article' }) {
  return <Tag className={`card ${className}`}>{children}</Tag>;
}

export function CardHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className="card__head">
      <div className="card__titles">
        <h2 className="card__title">{title}</h2>
        {subtitle && <p className="card__subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="card__actions">{actions}</div>}
    </header>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div className="page-head__text">
        <h1 className="page-head__title">{title}</h1>
        {description && <p className="page-head__desc">{description}</p>}
      </div>
      {actions && <div className="page-head__actions">{actions}</div>}
    </header>
  );
}

interface StatCardProps {
  label: string;
  value: string;
  hint?: ReactNode;
  icon?: IconName;
  tone?: Tone;
  onClick?: () => void;
}

export function StatCard({ label, value, hint, icon, tone = 'neutral', onClick }: StatCardProps) {
  const content = (
    <>
      <div className="stat__top">
        <span className="stat__label">{label}</span>
        {icon && (
          <span className={`stat__icon stat__icon--${tone}`}>
            <Icon name={icon} size={18} />
          </span>
        )}
      </div>
      <strong className="stat__value">{value}</strong>
      {hint && <span className="stat__hint">{hint}</span>}
    </>
  );
  return onClick ? (
    <button type="button" className="stat stat--link" onClick={onClick}>{content}</button>
  ) : (
    <div className="stat">{content}</div>
  );
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span className={`avatar avatar--${size} avatar--h${hash % 6}`} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function EmptyState({ icon = 'info', title, description, action }: { icon?: IconName; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty__icon"><Icon name={icon} size={22} /></span>
      <strong className="empty__title">{title}</strong>
      {description && <p className="empty__desc">{description}</p>}
      {action}
    </div>
  );
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <span className="progress__bar" style={{ width: `${pct}%` }} />
    </div>
  );
}

interface SegmentedProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string; icon?: IconName }>;
  label: string;
  size?: 'sm' | 'md';
}

export function Segmented<T extends string>({ value, onChange, options, label, size = 'md' }: SegmentedProps<T>) {
  return (
    <div className={`segmented segmented--${size}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={`segmented__opt ${value === o.value ? 'is-on' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.icon && <Icon name={o.icon} size={16} />}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <div className="search">
      <Icon name="search" size={18} />
      <input
        type="search"
        className="search__input"
        value={value}
        placeholder={placeholder}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button type="button" className="search__clear" onClick={() => onChange('')} aria-label="Limpar busca">
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}

export function Chip({ active, onClick, children, count }: { active: boolean; onClick: () => void; children: ReactNode; count?: number }) {
  return (
    <button type="button" className={`chip ${active ? 'chip--on' : ''}`} aria-pressed={active} onClick={onClick}>
      <span>{children}</span>
      {count !== undefined && <span className="chip__count">{count}</span>}
    </button>
  );
}

export function KeyValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="kv">
      <dt className="kv__label">{label}</dt>
      <dd className="kv__value">{children}</dd>
    </div>
  );
}
