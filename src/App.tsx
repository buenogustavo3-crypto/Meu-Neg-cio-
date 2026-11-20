import { useEffect, useMemo, useState } from 'react';
import { AppStoreProvider, useStore } from '@/store/AppStore';
import { Button, FeedbackProvider, copyText, useFeedback } from '@/components/ui';
import { ErrorBoundary, type FallbackProps } from '@/components/ErrorBoundary';
import { Icon } from '@/components/icons';
import { FormsHost, useForms } from '@/features/FormsHost';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { ROUTES, useRoute, type RouteKey } from '@/app/routes';
import { serializeAppData } from '@/data/backup';
import { repository } from '@/services/repository';
import { todayISO } from '@/lib/dates';
import { DashboardPage } from '@/pages/DashboardPage';
import { ClientsPage } from '@/pages/ClientsPage';
import { AgendaPage } from '@/pages/AgendaPage';
import { ServicesPage } from '@/pages/ServicesPage';
import { FinancePage } from '@/pages/FinancePage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import type { ThemePreference } from '@/types';

/** Tema definido pela página que hospeda o app (se houver), para respeitar o "Sistema". */
const HOST_THEME = typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') : null;

function applyTheme(theme: ThemePreference) {
  const root = document.documentElement;
  if (theme === 'system') {
    if (HOST_THEME) root.setAttribute('data-theme', HOST_THEME);
    else root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', theme);
  }
}

const MAX_NOTICE_LINES = 5;

/** Avisos que não podem passar despercebidos: falha ao salvar, dados só em memória, outra aba, atualização de dados. */
function StatusBanners() {
  const { data, persistence, notice, dismissNotice } = useStore();
  const { toast } = useFeedback();

  async function copyBackup() {
    const ok = await copyText(serializeAppData(data));
    toast(ok ? 'Backup copiado. Cole num arquivo de texto e guarde.' : 'Não foi possível copiar. Use Configurações › Dados e backup.', ok ? 'ok' : 'bad');
  }

  if (persistence.state === 'saved' && !notice) return null;
  const extra = notice ? notice.lines.length - MAX_NOTICE_LINES : 0;
  return (
    <div className="banners">
      {persistence.state !== 'saved' && (
        <div className={`banner banner--${persistence.state === 'memory' ? 'warn' : 'bad'}`} role="alert">
          <Icon name="alert" size={18} />
          <p className="banner__text">{persistence.message}</p>
          {persistence.state === 'paused' ? (
            <Button size="sm" icon="refresh" onClick={() => window.location.reload()}>Recarregar</Button>
          ) : (
            <Button size="sm" icon="copy" onClick={copyBackup}>Copiar backup</Button>
          )}
        </div>
      )}
      {notice && (
        <div className="banner banner--info" role="status">
          <Icon name="info" size={18} />
          <div className="banner__text">
            <p><strong>{notice.title}</strong></p>
            <ul>
              {notice.lines.slice(0, MAX_NOTICE_LINES).map((line) => <li key={line}>{line}</li>)}
              {extra > 0 && <li>… e mais {extra} ajuste(s).</li>}
            </ul>
          </div>
          <Button size="sm" variant="ghost" onClick={dismissNotice}>Entendi</Button>
        </div>
      )}
    </div>
  );
}

function Shell() {
  const { data, updateSettings } = useStore();
  const forms = useForms();
  const [route, navigate] = useRoute();
  const [menuOpen, setMenuOpen] = useState(false);
  const def = ROUTES.find((r) => r.key === route);

  useEffect(() => applyTheme(data.settings.theme), [data.settings.theme]);

  useEffect(() => {
    document.title = def && route !== 'dashboard' ? `${def.label} · Meu Negócio` : route === 'nao-encontrada' ? 'Página não encontrada · Meu Negócio' : 'Meu Negócio';
    window.scrollTo({ top: 0 });
  }, [route, def]);

  const badges = useMemo(() => {
    const today = todayISO();
    const agendaToday = data.appointments.filter((a) => a.date === today && (a.status === 'agendado' || a.status === 'confirmado')).length;
    const overdue = data.transactions.filter((t) => t.status === 'pendente' && t.dueDate < today).length;
    return { agenda: agendaToday, financeiro: overdue } as Partial<Record<RouteKey, number>>;
  }, [data.appointments, data.transactions]);

  const page = (() => {
    switch (route) {
      case 'clientes':
        return <ClientsPage />;
      case 'agenda':
        return <AgendaPage />;
      case 'servicos':
        return <ServicesPage />;
      case 'financeiro':
        return <FinancePage />;
      case 'relatorios':
        return <ReportsPage />;
      case 'configuracoes':
        return <SettingsPage />;
      case 'nao-encontrada':
        return <NotFoundPage onNavigate={navigate} />;
      default:
        return <DashboardPage onNavigate={navigate} />;
    }
  })();

  return (
    <div className="app">
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>
        Pular para o conteúdo
      </a>
      <Sidebar
        route={route}
        onNavigate={navigate}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        businessName={data.settings.businessName}
        badges={badges}
        isDemo={data.meta.origin === 'demo'}
      />
      <div className="app__main">
        <Topbar
          title="Meu Negócio"
          onMenu={() => setMenuOpen(true)}
          theme={data.settings.theme}
          onTheme={(theme) => updateSettings({ theme })}
          actions={[
            { label: 'Agendamento', icon: 'agenda', onSelect: () => forms.openAppointment() },
            { label: 'Cliente', icon: 'clientes', onSelect: () => forms.openClient() },
            { label: 'Lançamento', icon: 'financeiro', onSelect: () => forms.openTransaction() },
            { label: 'Serviço', icon: 'servicos', onSelect: () => forms.openService() },
          ]}
        />
        <StatusBanners />
        <main id="main" className="content" tabIndex={-1} key={route}>
          <ErrorBoundary area={def ? `a tela ${def.label}` : 'esta tela'} resetKey={route}>
            {page}
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}

/** Último recurso: se até a estrutura do app falhar, oferece recarregar e guardar os dados. */
function RootFallback({ error }: FallbackProps) {
  const [copied, setCopied] = useState<boolean | null>(null);
  return (
    <main className="recovery">
      <section className="recovery__card card" role="alert">
        <h1 className="recovery__title">O Meu Negócio encontrou um erro inesperado</h1>
        <p className="recovery__lead">Seus dados salvos não foram alterados. Recarregue a página; se o erro continuar, copie seus dados e fale com o suporte.</p>
        <div className="row-actions">
          <button type="button" className="btn btn--primary btn--md" onClick={() => window.location.reload()}>
            <Icon name="refresh" size={18} />
            <span>Recarregar a página</span>
          </button>
          <button type="button" className="btn btn--secondary btn--md" onClick={async () => setCopied(await copyText(repository.readRaw() ?? ''))}>
            <Icon name="copy" size={18} />
            <span>Copiar dados salvos</span>
          </button>
        </div>
        {copied === true && <p className="text-ok small">Copiado. Cole num arquivo de texto e guarde.</p>}
        {copied === false && <p className="text-bad small">Não foi possível copiar neste navegador.</p>}
        <details className="recovery__details">
          <summary>Detalhes para o suporte</summary>
          <pre>{error.message}</pre>
        </details>
      </section>
    </main>
  );
}

export default function App() {
  return (
    <ErrorBoundary area="o aplicativo" fallback={(props) => <RootFallback {...props} />}>
      <AppStoreProvider>
        <FeedbackProvider>
          <FormsHost>
            <Shell />
          </FormsHost>
        </FeedbackProvider>
      </AppStoreProvider>
    </ErrorBoundary>
  );
}
