# Meu Negócio — instruções do projeto para o Claude Code

Produto SaaS proprietário da **Zênite** para autônomos e pequenos empreendedores.
Referência do proprietário: "Prompt Mestre — Meu Negócio". Em caso de dúvida, ele prevalece sobre este resumo.

Princípio do produto: complexidade nos bastidores, simplicidade absoluta para quem usa.

## Regras que não se negociam

- Evoluir de forma incremental. Não recriar o sistema do zero sem justificativa técnica documentada e aprovação.
- Não remover funcionalidades nem trocar componentes que funcionam por versões inferiores.
- Não simular integrações inexistentes (Supabase, Asaas, WhatsApp, e-mail, IA). O que não existe aparece como "não implementado".
- Não declarar nada concluído sem executar e testar. Teste não executado é declarado como pendente.
- Preservar a identidade visual aprovada: grafite, preto, champanhe, branco e Jost (tokens em `src/styles/tokens.css`).
- Segredos (chave `service_role` do Supabase, chaves de API, tokens) nunca no frontend, no repositório ou em mensagens.
- Validação de assinatura, limites de plano e permissões sempre no servidor, nunca só na tela.

## Exigem autorização explícita do proprietário

Publicar em produção, apagar dados, excluir repositórios, alterar credenciais, realizar cobranças,
alterar recursos financeiros, executar migrações destrutivas, tornar informações públicas.

## Etapas

0 Ambiente · 1 Estabilização · 2 Backend · 3 Autenticação e segurança · 4 Módulos · 5 Sincronização e PWA ·
6 Planos e assinaturas · 7 Inteligência artificial · 8 Asaas e automações · 9 Homologação e lançamento.

Não iniciar uma etapa sem cumprir os critérios de aceitação da anterior. Ao fim de cada etapa, relatar:
implementado, corrigido, arquivos alterados, testes executados, resultados, problemas, pendências, riscos,
próxima etapa e instruções para o proprietário.

## Stack e comandos

React 19 + TypeScript (modo estrito) + Vite. Nenhuma outra dependência de execução por enquanto.

```bash
npm install            # dependências; gera o package-lock.json (que vai para o repositório)
npm run dev            # desenvolvimento em http://localhost:5173
npm run check          # tipos + lint + testes de unidade + build: o mesmo que o CI exige
npm test               # testes de unidade (Vitest), arquivos src/**/*.test.ts
npm run test:e2e       # ponta a ponta (Playwright) em computador, tablet e celular; antes: npx playwright install chromium
npm run build          # produção em dist/
npm run build:previa   # prévia de testes num único HTML (para o claude.ai); não é o build de produção
```

Detalhes e resultados da última execução em `docs/TESTES.md`.

## Convenções

- Dinheiro sempre em centavos (inteiros). Datas `AAAA-MM-DD`; horários `HH:MM`.
- Telas não gravam dados diretamente: toda alteração passa pelas ações de `useStore()` (`src/store/AppStore.tsx`).
- Regras entre agenda e financeiro só em `src/lib/operations.ts` (vínculo único, mesmo valor; ver `docs/DECISOES_TECNICAS.md`, DT-05).
- Persistência atrás da interface `DataRepository` (`src/services/repository.ts`). Dados que não abrem nunca são apagados.
- Todo dado lido passa por migrar → validar → consertar vínculos (`src/data/`). Mudou o formato? Aumente
  `CURRENT_SCHEMA_VERSION` e escreva a migração N → N+1 com teste.
- Regras de negócio como funções puras em `src/lib/` (testáveis e reaproveitáveis no backend), sempre com teste de unidade.
- Navegação por caminho (`/agenda`); não use âncoras para rotas (o retorno do login do Supabase usa `#access_token`).
- Cores apenas pelos tokens CSS. Interface em português do Brasil, com linguagem simples.
- Imports pelo alias `@/` (aponta para `src/`).

## Documentação obrigatória

`README.md` e `docs/` (ARQUITETURA, ROADMAP, CHANGELOG, SEGURANCA, DECISOES_TECNICAS, TESTES), atualizados ao fim de cada etapa.

## Git

- `main` guarda a última versão estável aprovada. O trabalho acontece em ramificações por etapa (`etapa-N-nome`).
- `v0.1.0` marca a versão auditada de 10/11/2026 (ponto de proteção).
- Mensagens de commit em português, explicando o porquê.

## Ambiente de nuvem do Claude (observado em 20/11/2026)

- A pasta de trabalho da sessão é temporária: o código só está seguro depois de enviado ao GitHub privado.
- Nesta conta, o terminal da nuvem não acessa o registro do npm. `npm install`, lockfile, build do Vite, lint e
  Vitest precisam rodar no computador do proprietário, no CI ou com o acesso à rede liberado.
- Disponíveis sem rede: Node 22, TypeScript, esbuild, Playwright com Chromium e PostgreSQL 16. Com eles, os testes de
  unidade rodam num executor compatível e os de ponta a ponta no Playwright oficial (ver `docs/TESTES.md`).
  Esses executores provisórios ficam fora do repositório.
