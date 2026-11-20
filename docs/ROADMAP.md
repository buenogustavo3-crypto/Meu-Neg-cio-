# Roteiro de evolução

O Meu Negócio evolui em etapas, na ordem definida pelo Prompt Mestre do proprietário.
Uma etapa só começa quando os critérios de aceitação da anterior estão cumpridos.
Teste não executado conta como **pendente**, nunca como cumprido.

Situação em 20/11/2026.

| Etapa | Nome | Situação |
| ----- | ---- | -------- |
| 0 | Ambiente | Concluída com ressalvas (instalação oficial transferida para o aceite da Etapa 1) |
| 1 | Estabilização | **Implementada e testada. Aceite pendente:** faltam 5 verificações que dependem do computador do proprietário ou do GitHub |
| 2 | Backend | Não iniciada (aguarda o aceite da Etapa 1) |
| 3 | Autenticação e segurança | Não iniciada |
| 4 | Módulos | Não iniciada |
| 5 | Sincronização e PWA | Não iniciada |
| 6 | Planos e assinaturas | Não iniciada |
| 7 | Inteligência artificial | Não iniciada |
| 8 | Asaas e automações | Não iniciada |
| 9 | Homologação e lançamento | Não iniciada |

## Etapa 0 — Ambiente

| Item | Situação |
| ---- | -------- |
| Confirmar o código-fonte original (não a prévia compilada) | Cumprido. Código da v0.1 de 10/11/2026 preservado na tag `v0.1.0` e na `main` |
| Cópia de segurança antes de qualquer mudança | Cumprido. Arquivo `.bundle` com o histórico e `.zip` com o código entregues ao proprietário |
| Pasta configurada como projeto do Claude Code | Cumprido (`CLAUDE.md`) |
| Node.js disponível | Cumprido (Node 22 no ambiente de nuvem; `.nvmrc` indica 22) |
| `npm install`, lockfile e build oficial | **Pendente.** O registro do npm está bloqueado nesta conta. Passou a ser critério de aceite da Etapa 1 |
| Erros de tipo | Parcial. Verificado com tipos do React simulados (sem acesso ao npm). Na Etapa 1 o modo estrito foi ampliado e os 41 erros que surgiram foram corrigidos. A conferência com os tipos oficiais está pendente (ver Etapa 1) |
| Preparar o GitHub | **Pendente.** Nenhuma conta do GitHub conectada à sessão. Ramificações e CI prontos para envio |

## Etapa 1 — Estabilização

Objetivo: deixar a versão 0.1 confiável antes de qualquer backend, sem remover funcionalidades nem mudar a identidade visual.

### Critérios de aceitação

**Proteção dos dados**

| Critério | Situação | Evidência |
| -------- | -------- | --------- |
| Backup é validado antes de restaurar; backup malformado é recusado com mensagem clara | Cumprido | `data.test.ts` (validação e importação); e2e `dados.spec.ts` |
| Dados salvos que não abrem nunca são apagados: vão para a quarentena e abrem a tela de recuperação | Cumprido | `repository.test.ts`; e2e `dados.spec.ts` |
| Atualização do formato dos dados sem perda (v1 → v2), com aviso e cópia da versão anterior | Cumprido | `data.test.ts` com um backup real da v0.1; e2e `dados.spec.ts` |
| Dados de uma versão mais nova do app não são abertos nem sobrescritos | Cumprido | `data.test.ts`, `repository.test.ts` |
| Falta de espaço ou armazenamento indisponível aparece como aviso, nunca em silêncio | Cumprido | `repository.test.ts`; e2e `dados.spec.ts` |
| Alteração feita em outra aba não é sobrescrita em silêncio | Cumprido | e2e `dados.spec.ts` |
| Ponto de restauração automático antes de substituir todos os dados | Cumprido | e2e `dados.spec.ts` e `fluxos-v01.spec.ts` |

**Seis correções do financeiro, cada uma provada por testes de unidade**

| Correção | Situação | Evidência |
| -------- | -------- | --------- |
| 1. "1.500" é lido como R$ 1.500,00 (antes virava R$ 1,50); valor ambíguo é recusado | Cumprido | `format.test.ts`; e2e `financeiro.spec.ts` |
| 2. "A receber" e "A pagar" contam cada pendência uma única vez | Cumprido | `metrics.test.ts`; e2e `financeiro.spec.ts` |
| 3. Mês do Financeiro separa realizado (data de pagamento) de previsto (vencimento) e inclui atrasados no mês atual | Cumprido | `metrics.test.ts` |
| 4. Média de faturamento considera só meses fechados com movimento | Cumprido | `metrics.test.ts`; e2e `financeiro.spec.ts` |
| 5. Mês com prejuízo aparece abaixo de zero nos gráficos (antes virava zero) | Cumprido | `scale.test.ts`; e2e `financeiro.spec.ts` |
| 6. Atendimento e lançamento ficam sempre coerentes (vínculo único, mesmo valor, exclusões sem referências quebradas) | Cumprido | `operations.test.ts`, incluindo 400 operações aleatórias; e2e `agenda-financeiro.spec.ts` |

**Interface**

| Critério | Situação | Evidência |
| -------- | -------- | --------- |
| Falha numa tela ou janela fica isolada (ErrorBoundary) | Cumprido | e2e `erros.spec.ts` |
| Navegação compatível com o retorno do login do Supabase (`#access_token`) | Cumprido | `routes.test.ts`; e2e `navegacao.spec.ts` |
| Links antigos (`/#agenda`) continuam funcionando; endereço desconhecido mostra "Página não encontrada" | Cumprido | `routes.test.ts`; e2e `navegacao.spec.ts` |
| Todas as 7 telas preservadas, sem erros e sem rolagem lateral em computador, tablet e celular | Cumprido | e2e `navegacao.spec.ts` (3 tamanhos) |
| Fluxos que já funcionavam na v0.1 continuam funcionando | Cumprido | e2e `fluxos-v01.spec.ts` (9 fluxos) |

**Engenharia**

| Critério | Situação | O que falta |
| -------- | -------- | ----------- |
| Dependências declaradas com versões | Cumprido | — |
| `package-lock.json` | **Pendente** | Gerar com `npm install` e enviar ao repositório |
| Build oficial com Vite | **Pendente** | Rodar `npm run build`. Configurado, nunca executado (sem acesso ao npm) |
| TypeScript estrito sem erros | **Parcial** | Com tipos do React simulados, só restam 15 apontamentos que vêm da própria simulação (parâmetro `e` de eventos sem tipo). Falta `npm run typecheck` com os tipos oficiais |
| Lint | **Pendente** | Rodar `npm run lint`. Configurado, nunca executado |
| Testes automatizados | **Parcial** | 75 testes de unidade passam num executor compatível; falta rodar no Vitest oficial (`npm test`). Os testes de ponta a ponta já rodam no Playwright oficial |
| Integração contínua (CI) | **Pendente** | Configurada em `.github/workflows/ci.yml`; roda quando o código estiver no GitHub |
| Documentação | Cumprido | README e `docs/` |

Uma única execução de `npm install && npm run check && npm run test:e2e` no computador do proprietário, ou do CI no GitHub, cobre todos os pendentes. Ver [TESTES.md](TESTES.md).

## Etapas seguintes

Resumo. O detalhamento e os critérios de cada etapa seguem o Prompt Mestre.

- **Etapa 2 · Backend:** projeto Supabase (PostgreSQL), tabelas espelhando `src/types`, isolamento por negócio com Row Level Security, migrações versionadas no repositório, versão assíncrona do `DataRepository`.
- **Etapa 3 · Autenticação e segurança:** login e recuperação de senha (Supabase Auth), permissões validadas no servidor, política de segurança de conteúdo (CSP), revisão de segurança.
- **Etapa 4 · Módulos:** evolução dos módulos do produto sobre o backend real.
- **Etapa 5 · Sincronização e PWA:** dados entre aparelhos, uso sem internet e instalação como aplicativo.
- **Etapa 6 · Planos e assinaturas:** planos e limites validados no servidor.
- **Etapa 7 · Inteligência artificial:** recursos de IA com as chaves somente no servidor.
- **Etapa 8 · Asaas e automações:** cobranças Pix, boleto e cartão, webhooks e lembretes automáticos.
- **Etapa 9 · Homologação e lançamento:** testes com usuários, revisão jurídica (termos e LGPD), domínio, monitoramento e lançamento.
