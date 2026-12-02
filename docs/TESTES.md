# Testes

Regra do projeto: nada é declarado concluído sem ser executado e testado. Teste que não rodou aparece como **pendente** no relatório da etapa.

## Tipos de verificação

| Verificação | Ferramenta | Onde | Comando |
| ----------- | ---------- | ---- | ------- |
| Tipos | TypeScript em modo estrito | `src/`, configurações e `tests/e2e/` | `npm run typecheck` |
| Lint | ESLint 9, typescript-eslint e regras de hooks do React | todo o projeto | `npm run lint` |
| Unidade | Vitest | `src/**/*.test.ts` | `npm test` |
| Ponta a ponta | Playwright, em computador, tablet e celular | `tests/e2e/` | `npm run test:e2e` |
| Tudo, menos ponta a ponta | os quatro acima e o build | | `npm run check` |

## Como rodar

```bash
npm install
npm run check                       # tipos, lint, testes de unidade e build do Vite
npx playwright install chromium     # só na primeira vez
npm run test:e2e                    # gera o build, sobe o servidor na porta 4173 e testa
```

O Playwright reaproveita um servidor que já esteja rodando na porta 4173 (exceto no CI).
Relógio e idioma dos testes: `America/Sao_Paulo` e `pt-BR`. Os dados de demonstração são gerados a partir da data de hoje, então os testes calculam datas no próprio navegador em vez de usar datas fixas.

## Testes de unidade: 75

Cobrem as regras de negócio, que são funções puras e serão reaproveitadas no backend.

| Arquivo | Testes | O que garantem |
| ------- | -----: | -------------- |
| `src/lib/format.test.ts` | 9 | Leitura de valores em reais: "1.500" é mil e quinhentos, "235,90" tem centavos, valor ambíguo é recusado |
| `src/lib/metrics.test.ts` | 11 | Pendências contadas uma vez; o que aparece em cada mês do Financeiro; realizado × previsto; média só de meses fechados; resultado negativo |
| `src/lib/operations.test.ts` | 14 | Atendimento e lançamento sempre coerentes; exclusões sem referências quebradas; conserto de vínculos antigos; 400 operações aleatórias sem quebrar nenhuma regra |
| `src/components/charts/scale.test.ts` | 6 | Escala dos gráficos com prejuízo: o zero sempre aparece e valores negativos ficam abaixo dele |
| `src/data/data.test.ts` | 17 | Migração de um backup real da v0.1; validação de dados; importação de backup com mensagens para cada tipo de falha |
| `src/services/repository.test.ts` | 12 | Gravação e leitura; dados que não abrem nunca são sobrescritos; cópia antes de migrar ou consertar; falta de espaço avisada; ponto de restauração e quarentena |
| `src/app/routes.test.ts` | 6 | Navegação por caminho; links antigos `/#agenda`; retorno do login do Supabase; caminho base; âncoras da prévia |

## Testes de ponta a ponta: 28 testes, 38 execuções

Os fluxos completos rodam na tela de computador. Navegação e layout rodam também em tablet (900 × 1100, toque) e celular (Pixel 7).
Por isso 46 combinações aparecem como "puladas" de propósito.

| Arquivo | Testes | Tamanhos | O que garantem |
| ------- | -----: | -------- | -------------- |
| `navegacao.spec.ts` | 5 | os 3 | Todas as telas abrem sem erro e sem rolagem lateral; menu e botão voltar; links antigos; retorno do login; página não encontrada |
| `financeiro.spec.ts` | 4 | computador | "1.500" gravado como R$ 1.500,00; "A receber" do Painel; mês com prejuízo no gráfico; média de meses fechados |
| `agenda-financeiro.spec.ts` | 3 | computador | Valor do atendimento recebido protegido; mudança no Financeiro reflete no atendimento; excluir lançamento libera novo registro |
| `dados.spec.ts` | 6 | computador | Backup malformado recusado; recuperação sem apagar nada; atualização da v0.1; falta de espaço; outra aba; ponto de restauração |
| `erros.spec.ts` | 1 | computador | Falha numa tela fica isolada e o resto do app continua funcionando |
| `fluxos-v01.spec.ts` | 9 | computador | Os fluxos que já funcionavam na v0.1: cliente, agendamento com conflito e recebimento, baixa de conta, nova despesa, horários, tema escuro, relatório e planilha, agenda, backup |

## Execução de 20/11/2026

Feita no ambiente de nuvem do Claude, **sem acesso ao registro do npm**. Por isso, parte das ferramentas oficiais não pôde ser instalada e foi substituída de forma provisória, como descrito abaixo. Os executores provisórios não fazem parte do projeto e não estão no repositório.

| Verificação | Como rodou | Resultado |
| ----------- | ---------- | --------- |
| Testes de unidade | Os mesmos arquivos, num executor compatível com a API do Vitest montado com esbuild | 75 de 75 passaram |
| Ponta a ponta | Playwright 1.63 oficial, contra o app compilado com esbuild em modo de produção (navegação por caminho) e servido localmente. O servidor do Vite não foi usado | 38 passaram, 0 falharam, 46 pulados por tamanho de tela |
| Tipos dos testes de ponta a ponta | `tsc` com os tipos oficiais do Playwright | Sem erros |
| Tipos do app | `tsc` com os tipos do React simulados | 15 apontamentos, todos causados pela simulação (parâmetro `e` de eventos sem tipo) |
| Lint | | **Não executado** |
| Testes de unidade no Vitest oficial | | **Não executado** |
| Build do Vite | | **Não executado** |
| CI no GitHub | | **Não executado** (sem repositório conectado) |

Os pendentes são resolvidos por uma única rodada de `npm install && npm run check && npm run test:e2e` no computador do proprietário, ou pelo CI na primeira vez que o código chegar ao GitHub.

## Integração contínua

`.github/workflows/ci.yml` roda a cada envio para a `main` e em todo pull request:

1. **Tipos, lint, testes e build:** `npm ci`, `typecheck`, `lint`, testes de unidade e `vite build`.
2. **Testes de ponta a ponta:** instala o Chromium e roda `npm run test:e2e`. Se falhar, guarda o relatório do Playwright por 7 dias.

`npm ci` exige o `package-lock.json` no repositório: sem ele, o CI falha logo no começo.

## Proteger a main

O CI só impede que código com defeito entre na `main` se a ramificação estiver protegida. No GitHub, pelo proprietário:

1. No repositório, **Settings › Branches › Add branch protection rule** (ou **Settings › Rules › Rulesets** para criar uma regra de ramificação).
2. Ramificação: `main`.
3. Marque **Require a pull request before merging**.
4. Marque **Require status checks to pass** e escolha `Tipos, lint, testes e build` e `Testes de ponta a ponta`. Eles só aparecem na lista depois da primeira execução do CI.
5. Mantenha bloqueados o envio forçado (*force push*) e a exclusão da ramificação.

## Regras para novos testes

- Regra de negócio nova ou alterada: teste de unidade em `src/lib/` ou `src/data/`.
- Fluxo novo de tela: teste em `tests/e2e/`, por nomes acessíveis (rótulos e papéis), não por classes de CSS sempre que possível.
- Defeito corrigido: primeiro um teste que reproduz o defeito, depois a correção.
- Mudou o formato dos dados: nova migração em `src/data/migrations.ts` com teste a partir de dados reais da versão anterior.
- Somente dados fictícios. Nunca rodar testes destrutivos em produção.

## Retomada de 02/12/2026 — validação inicial pelo GitHub

A instalação neste ambiente também falhou por erro de resolução DNS (`EAI_AGAIN`) no registro npm. Não houve nova execução dos testes oficiais. O histórico Git do bundle foi verificado com `git fsck --full`, sem apontamentos.

O workflow adicional `.github/workflows/validacao-inicial.yml` roda automaticamente no envio da ramificação `etapa-1-estabilizacao`. Ele instala as dependências (gera o lockfile caso ausente), disponibiliza o lockfile como artefato, executa `npm run check` e os testes Playwright. Não publica a aplicação nem modifica a `main`. O lockfile gerado deve ser revisado e incluído na ramificação; depois, abrir PR e executar o CI regular com `npm ci`. Não aprovar a etapa enquanto qualquer verificação estiver pendente ou falhar. Esse workflow ainda não foi executado no GitHub.
