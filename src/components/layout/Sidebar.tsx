import { ROUTES, type RouteKey } from '@/app/routes';
import { Icon } from '../icons';

interface Props {
  route: RouteKey;
  onNavigate: (key: RouteKey) => void;
  open: boolean;
  onClose: () => void;
  businessName: string;
  badges: Partial<Record<RouteKey, number>>;
}

export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="brand-mark">
      <circle cx="16" cy="16" r="14.5" fill="none" stroke="currentColor" strokeWidth="1.2" opacity=".55" />
      <path d="M16 3.5 18.2 13.8 28.5 16 18.2 18.2 16 28.5 13.8 18.2 3.5 16 13.8 13.8Z" fill="currentColor" />
    </svg>
  );
}

export function Sidebar({ route, onNavigate, open, onClose, businessName, badges }: Props) {
  return (
    <>
      <div className={`scrim ${open ? 'is-on' : ''}`} onClick={onClose} aria-hidden="true" />
      <aside className={`sidebar ${open ? 'is-open' : ''}`} aria-label="Menu principal">
        <div className="sidebar__brand">
          <BrandMark />
          <div className="sidebar__brand-text">
            <span className="sidebar__product">Meu Negócio</span>
            <span className="sidebar__business" title={businessName}>{businessName}</span>
          </div>
          <button type="button" className="sidebar__close" onClick={onClose} aria-label="Fechar menu">
            <Icon name="close" />
          </button>
        </div>
        <nav className="sidebar__nav">
          <ul>
            {ROUTES.map((r) => (
              <li key={r.key}>
                <a
                  href={`#${r.key}`}
                  className={`nav-item ${route === r.key ? 'is-active' : ''}`}
                  aria-current={route === r.key ? 'page' : undefined}
                  title={r.label}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(r.key);
                    onClose();
                  }}
                >
                  <Icon name={r.icon} size={20} />
                  <span className="nav-item__label">{r.label}</span>
                  {badges[r.key] ? <span className="nav-item__badge" aria-label={`${badges[r.key]} pendências`}>{badges[r.key]}</span> : null}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="sidebar__foot">
          <div className="demo-note">
            <Icon name="info" size={16} />
            <span>Versão de demonstração com dados fictícios</span>
          </div>
          <span className="sidebar__signature">um produto Zênite</span>
        </div>
      </aside>
    </>
  );
}
