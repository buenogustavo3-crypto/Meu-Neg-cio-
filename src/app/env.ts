/**
 * Configuração pública do aplicativo.
 * Atenção: toda variável VITE_* vai para o navegador. Nunca coloque segredos aqui
 * (a chave service_role do Supabase e chaves de API ficam só no servidor).
 */

/** A prévia de testes publicada no claude.ai roda num quadro restrito: navegação por âncora e sem downloads. */
export const IS_CLAUDE_PREVIEW = import.meta.env.VITE_PREVIEW_CLAUDE === '1';
