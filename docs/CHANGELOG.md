# Histórico de versões

Formato: o que mudou para quem usa primeiro, depois o que mudou no código.

## [0.2.0] · 20/11/2026 · Etapa 1, estabilização (em validação)

Ramificação `etapa-1-estabilizacao`. Ainda não está na `main`: falta o aceite descrito em [ROADMAP.md](ROADMAP.md).

### Proteção dos dados

- Dados salvos que não abrem não são mais trocados pela demonstração. O app mostra uma tela de recuperação e não apaga nada.
- Os dados da versão 0.1 são atualizados para o novo formato sem perda, com aviso e cópia da versão anterior.
- Backup é validado antes de restaurar. Backup malformado é recusado com explicação, em vez de deixar a tela em branco.
- Ponto de restauração automático antes de restaurar backup, recarregar a demonstração ou começar do zero, com opção de voltar.
- Aviso fixo quando não é possível salvar (falta de espaço ou navegador bloqueando), com botão para copiar o backup. Antes, a falha era silenciosa.
- Se outra aba alterar os dados, esta para de salvar e pede para recarregar, em vez de sobrescrever.
- **Configurações › Dados e backup** reorganizada: resumo dos dados, espaço usado, baixar arquivo de backup, copiar, importar de arquivo ou colar, ponto de restauração e área separada para substituir todos os dados.

### Correções no financeiro

- "1.500" agora é R$ 1.500,00 (antes virava R$ 1,50). Valor que não dá para entender é recusado com exemplo, e o valor interpretado aparece ao sair do campo.
- "A receber" e "A pagar" do Painel contam cada pendência uma única vez.
- O mês do Financeiro separa o realizado (data de pagamento) do previsto (vencimento) e, no mês atual, mostra também as pendências atrasadas.
- A média de faturamento dos Relatórios considera só os meses fechados com movimento.
- Meses com prejuízo aparecem abaixo de zero nos gráficos (antes apareciam como zero).

### Agenda e financeiro

- Atendimento recebido não pode mais ficar com valor diferente do lançamento. Para corrigir o valor, edita-se o lançamento no Financeiro, e o atendimento acompanha.
- Mudar o valor de um atendimento ainda não recebido atualiza o lançamento.
- Excluir o lançamento de um atendimento permite registrar o recebimento de novo. Excluir o atendimento mantém o dinheiro registrado.
- Atendimento com lançamento não pode ser reaberto. Atendimento concluído sem lançamento mostra as opções "Registrar recebimento" e "Lançar como a receber".
- Vínculos quebrados de dados antigos são consertados ao abrir ou importar, com aviso.

### Interface

- Endereços normais por tela (`/agenda`, `/clientes`). Links antigos (`/#agenda`) continuam funcionando.
- Página "não encontrada" para endereços desconhecidos.
- Uma falha numa tela ou janela fica isolada, com "Tentar de novo" e "Copiar detalhes".
- Todas as 7 telas preservadas, sem mudança na identidade visual.

### Código e qualidade

- TypeScript mais estrito (`noUncheckedIndexedAccess`, `noImplicitReturns`, `noImplicitOverride`); 41 pontos corrigidos.
- Regras de agenda e financeiro centralizadas em `src/lib/operations.ts`.
- Formato dos dados com versão (`schemaVersion` 2), migrações e validação em `src/data/`.
- 75 testes de unidade e 28 testes de ponta a ponta, incluindo os 9 fluxos que já funcionavam na v0.1.
- Configuração de Vite 7, Vitest, ESLint, Playwright, CI (GitHub Actions) e Vercel.
- Script da prévia de testes (`npm run build:previa`), separado do build de produção.
- Documentação: README, ARQUITETURA, ROADMAP, CHANGELOG, SEGURANCA, DECISOES_TECNICAS e TESTES.

### Pendente nesta versão

- `package-lock.json`, build do Vite, lint, testes no Vitest oficial e verificação de tipos com os tipos oficiais do React: configurados, ainda não executados (sem acesso ao npm no ambiente usado).
- CI: configurado, ainda não executado (código ainda não está no GitHub).

## [0.1.0] · 10/11/2026 · Interface completa com dados fictícios

Tag `v0.1.0`, versão auditada em 20/11/2026.

- Sete telas: Painel, Agenda, Clientes, Serviços, Financeiro, Relatórios e Configurações.
- Formulários, filtros, gráficos e dados de demonstração gerados a partir da data de hoje.
- Temas claro e escuro, layout para computador, tablet e celular.
- Dados salvos no navegador (`localStorage`), com backup em JSON.
- Integrações (Supabase, Asaas, lembretes automáticos) mostradas como "não implementadas", sem simulação.
