import { useCallback, useEffect, useState } from 'react';
import type { IconName } from '@/components/icons';
import { IS_CLAUDE_PREVIEW } from './env';

export type RouteKey = 'dashboard' | 'clientes' | 'agenda' | 'servicos' | 'financeiro' | 'relatorios' | 'configuracoes';

/** Rota atual: uma das telas ou "não encontrada" (endereço desconhecido). */
export type CurrentRoute = RouteKey | 'nao-encontrada';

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

/**
 * - "path": endereços normais (/agenda). Usado em produção: compatível com o retorno do login do
 *   Supabase, que usa a parte depois do # e o parâmetro ?code= no endereço.
 * - "hash": âncoras (#agenda). Usado só na prévia do claude.ai, que não aceita outros formatos.
 */
export type RouterMode = 'path' | 'hash';
export const ROUTER_MODE: RouterMode = IS_CLAUDE_PREVIEW ? 'hash' : 'path';

const KEYS = new Set<string>(ROUTES.map((r) => r.key));
const isRoute = (value: string): value is RouteKey => KEYS.has(value);
const trimBase = (base: string) => base.replace(/\/+$/, '');

export function hrefFor(route: RouteKey, mode: RouterMode = ROUTER_MODE, base: string = import.meta.env.BASE_URL ?? '/'): string {
  if (mode === 'hash') return `#${route}`;
  const prefix = trimBase(base);
  return route === 'dashboard' ? `${prefix}/` : `${prefix}/${route}`;
}

/** Lê a rota a partir do endereço (função pura, testada em routes.test.ts). */
export function parseLocation(
  location: { pathname: string; hash: string },
  mode: RouterMode,
  base = '/',
): { route: CurrentRoute; redirect?: string } {
  const hash = location.hash.replace(/^#/, '');
  if (mode === 'hash') return { route: isRoute(hash) ? hash : 'dashboard' };

  const prefix = trimBase(base);
  const path = (location.pathname.startsWith(prefix) ? location.pathname.slice(prefix.length) : location.pathname).replace(/^\/+|\/+$/g, '');
  if (path === '' || path === 'index.html') {
    // Links da versão 0.1 (/#agenda) continuam funcionando e são convertidos para /agenda.
    if (isRoute(hash)) return { route: hash, redirect: hrefFor(hash, 'path', base) };
    return { route: 'dashboard' };
  }
  return isRoute(path) ? { route: path } : { route: 'nao-encontrada' };
}

const NAVIGATION_EVENT = 'meu-negocio:navegacao';

/** Rota atual e função para navegar. Sem dependências externas; pode ser trocado por um roteador completo no futuro. */
export function useRoute(): [CurrentRoute, (route: RouteKey) => void] {
  const read = () => parseLocation(window.location, ROUTER_MODE, import.meta.env.BASE_URL ?? '/');
  const [route, setRoute] = useState<CurrentRoute>(() => read().route);

  useEffect(() => {
    const first = read();
    if (first.redirect) window.history.replaceState(null, '', `${first.redirect}${window.location.search}`);
    const update = () => setRoute(read().route);
    const browserEvent = ROUTER_MODE === 'hash' ? 'hashchange' : 'popstate';
    window.addEventListener(browserEvent, update);
    window.addEventListener(NAVIGATION_EVENT, update);
    return () => {
      window.removeEventListener(browserEvent, update);
      window.removeEventListener(NAVIGATION_EVENT, update);
    };
  }, []);

  const navigate = useCallback((key: RouteKey) => {
    const href = hrefFor(key);
    if (ROUTER_MODE === 'hash') {
      if (window.location.hash !== href) window.location.hash = key;
    } else if (window.location.pathname !== href) {
      window.history.pushState(null, '', href);
      window.dispatchEvent(new Event(NAVIGATION_EVENT));
    }
    setRoute(key);
  }, []);

  return [route, navigate];
}
