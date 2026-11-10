import { useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '../icons';
import { BrandMark } from './Sidebar';
import { formatDateLong, todayISO } from '@/lib/dates';
import type { ThemePreference } from '@/types';

interface QuickAction {
  label: string;
  icon: IconName;
  onSelect: () => void;
}

interface Props {
  title: string;
  onMenu: () => void;
  actions: QuickAction[];
  theme: ThemePreference;
  onTheme: (t: ThemePreference) => void;
}

const THEME_NEXT: Record<ThemePreference, ThemePreference> = { system: 'light', light: 'dark', dark: 'system' };
const THEME_LABEL: Record<ThemePreference, string> = { system: 'Tema do sistema', light: 'Tema claro', dark: 'Tema escuro' };
const THEME_ICON: Record<ThemePreference, IconName> = { system: 'monitor', light: 'sun', dark: 'moon' };

export function Topbar({ title, onMenu, actions, theme, onTheme }: Props) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const today = formatDateLong(todayISO());

  return (
    <header className="topbar">
      <button type="button" className="topbar__menu btn btn--ghost btn--icon btn--md" onClick={onMenu} aria-label="Abrir menu">
        <Icon name="menu" />
      </button>
      <div className="topbar__brand">
        <BrandMark size={24} />
        <span>{title}</span>
      </div>
      <p className="topbar__date">{today.charAt(0).toUpperCase() + today.slice(1)}</p>
      <div className="topbar__right">
        <button
          type="button"
          className="btn btn--ghost btn--icon btn--md"
          onClick={() => onTheme(THEME_NEXT[theme])}
          aria-label={`${THEME_LABEL[theme]}. Trocar tema`}
          title={`${THEME_LABEL[theme]} (clique para trocar)`}
        >
          <Icon name={THEME_ICON[theme]} />
        </button>
        <div className="quick" ref={wrap}>
          <button type="button" className="btn btn--primary btn--md" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <Icon name="plus" size={18} />
            <span className="quick__label">Novo</span>
          </button>
          {open && (
            <ul className="quick__menu" role="menu">
              {actions.map((a) => (
                <li key={a.label} role="none">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      a.onSelect();
                    }}
                  >
                    <Icon name={a.icon} size={18} />
                    {a.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </header>
  );
}
