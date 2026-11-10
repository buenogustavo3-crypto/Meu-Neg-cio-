import { useEffect, useMemo, useState } from 'react';
import { AppStoreProvider, useStore } from '@/store/AppStore';
import { FeedbackProvider } from '@/components/ui';
import { FormsHost, useForms } from '@/features/FormsHost';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { ROUTES, useHashRoute, type RouteKey } from '@/app/routes';
import { todayISO } from '@/lib/dates';
import { DashboardPage } from '@/pages/DashboardPage';
import { ClientsPage } from '@/pages/ClientsPage';
import { AgendaPage } from '@/pages/AgendaPage';
import { ServicesPage } from '@/pages/ServicesPage';
import { FinancePage } from '@/pages/FinancePage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';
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

function Shell() {
  const { data, updateSettings } = useStore();
  const forms = useForms();
  const [route, navigate] = useHashRoute();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => applyTheme(data.settings.theme), [data.settings.theme]);

  useEffect(() => {
    const def = ROUTES.find((r) => r.key === route);
    document.title = def && route !== 'dashboard' ? `${def.label} · Meu Negócio` : 'Meu Negócio';
    document.getElementById('main')?.scrollTo?.({ top: 0 });
    window.scrollTo({ top: 0 });
  }, [route]);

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
        <main id="main" className="content" tabIndex={-1} key={route}>
          {page}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppStoreProvider>
      <FeedbackProvider>
        <FormsHost>
          <Shell />
        </FormsHost>
      </FeedbackProvider>
    </AppStoreProvider>
  );
}
