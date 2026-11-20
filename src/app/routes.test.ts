import { describe, expect, it } from 'vitest';
import { hrefFor, parseLocation } from './routes';

const at = (pathname: string, hash = '') => ({ pathname, hash });

describe('navegação por caminho (produção)', () => {
  it('lê as telas pelo caminho', () => {
    expect(parseLocation(at('/'), 'path')).toEqual({ route: 'dashboard' });
    expect(parseLocation(at('/agenda'), 'path')).toEqual({ route: 'agenda' });
    expect(parseLocation(at('/financeiro/'), 'path')).toEqual({ route: 'financeiro' });
  });

  it('endereço desconhecido vira "não encontrada"', () => {
    expect(parseLocation(at('/xyz'), 'path')).toEqual({ route: 'nao-encontrada' });
  });

  it('converte links antigos da versão 0.1 (/#agenda)', () => {
    expect(parseLocation(at('/', '#clientes'), 'path')).toEqual({ route: 'clientes', redirect: '/clientes' });
  });

  it('não confunde o retorno do login do Supabase com uma tela (auditoria: conflito com #)', () => {
    expect(parseLocation(at('/', '#access_token=abc&type=recovery'), 'path')).toEqual({ route: 'dashboard' });
    expect(parseLocation(at('/configuracoes', '#access_token=abc'), 'path')).toEqual({ route: 'configuracoes' });
  });

  it('respeita um caminho base de hospedagem', () => {
    expect(parseLocation(at('/app/relatorios'), 'path', '/app/')).toEqual({ route: 'relatorios' });
    expect(hrefFor('relatorios', 'path', '/app/')).toBe('/app/relatorios');
    expect(hrefFor('dashboard', 'path', '/app/')).toBe('/app/');
  });
});

describe('navegação por âncora (prévia no claude.ai)', () => {
  it('lê e gera âncoras', () => {
    expect(parseLocation(at('/', '#agenda'), 'hash')).toEqual({ route: 'agenda' });
    expect(parseLocation(at('/', '#nada'), 'hash')).toEqual({ route: 'dashboard' });
    expect(hrefFor('agenda', 'hash')).toBe('#agenda');
  });
});
