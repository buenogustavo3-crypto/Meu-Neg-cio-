import { useCallback, useEffect, useState } from 'react';
import type { IconName } from '@/components/icons';

export type RouteKey = 'dashboard' | 'clientes' | 'agenda' | 'servicos' | 'financeiro' | 'relatorios' | 'configuracoes';

export interface RouteDef {
  key: RouteKey;
  label: string;
  icon: IconName;
  description: string;
}

export const ROUTES: RouteDef[] = [
  { key: 'dashboard', label: 'Painel', icon: 'dashboard', description: 'Resumo do dia e do mês' },
  { key: 'agenda', label: 'Agenda', icon: 'agenda', description: 'Horários e atendimentos' },
  { key: 'clientes', label: 'Clientes', icon: 'clientes', description: 'Cadastro e histórico' },
  { key: 'servicos', label: 'Serviços', icon: 'servicos', description: 'Catálogo, preços e margens' },
  { key: 'financeiro', label: 'Financeiro', icon: 'financeiro', description: 'Entradas, saídas e contas' },
  { key: 'relatorios', label: 'Relatórios', icon: 'relatorios', description: 'Desempenho do negócio' },
  { key: 'configuracoes', label: 'Configurações', icon: 'configuracoes', description: 'Negócio, horários e preferências' },
];

const KEYS = new Set<string>(ROUTES.map((r) => r.key));

function readHash(): RouteKey {
  const h = window.location.hash.replace(/^#/, '');
  return (KEYS.has(h) ? h : 'dashboard') as RouteKey;
}

/**
 * Roteamento simples por âncora (#agenda, #clientes...). Funciona em qualquer
 * hospedagem estática, sem configuração de servidor. Pode ser trocado por
 * React Router no futuro sem alterar as telas.
 */
export function useHashRoute(): [RouteKey, (key: RouteKey) => void] {
  const [route, setRoute] = useState<RouteKey>(readHash);

  useEffect(() => {
    const onChange = () => setRoute(readHash());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = useCallback((key: RouteKey) => {
    if (window.location.hash !== `#${key}`) window.location.hash = key;
    setRoute(key);
  }, []);

  return [route, navigate];
}
