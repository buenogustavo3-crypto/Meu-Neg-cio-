import type { RouteKey } from '@/app/routes';
import { Button, EmptyState, PageHeader } from '@/components/ui';

export function NotFoundPage({ onNavigate }: { onNavigate: (key: RouteKey) => void }) {
  return (
    <div className="page">
      <PageHeader title="Página não encontrada" description="O endereço aberto não corresponde a nenhuma tela do Meu Negócio." />
      <EmptyState
        icon="info"
        title="Nada por aqui"
        description="Confira o endereço ou volte para o Painel."
        action={<Button variant="primary" onClick={() => onNavigate('dashboard')}>Ir para o Painel</Button>}
      />
    </div>
  );
}
