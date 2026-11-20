# Decisões técnicas

Registro das decisões que moldam o código, com o motivo de cada uma. Uma decisão só muda com um novo registro explicando por quê.

---

## DT-01 · Nenhuma biblioteca de execução além do React

**Versão 0.1 · 10/11/2026**

- **Contexto:** produto pequeno no início, que precisa ser fácil de manter, auditar e transferir.
- **Decisão:** roteador, gráficos e ícones são próprios e simples. Só React e React DOM em `dependencies`.
- **Consequências:** menos dependências e menos superfície de ataque. Se a necessidade crescer, cada peça pode ser trocada (por exemplo, por um roteador ou uma biblioteca de gráficos) sem afetar o resto.

## DT-02 · Dinheiro em centavos inteiros e digitação no padrão brasileiro

**Versão 0.1, revisada na 0.2 · 20/11/2026**

- **Contexto:** a auditoria encontrou "1.500" sendo gravado como R$ 1,50.
- **Decisão:** valores sempre em centavos (`integer`). Na digitação, ponto seguido de três dígitos é milhar ("1.500" = R$ 1.500,00) e vírgula é decimal. Ponto com uma ou duas casas é aceito como decimal ("19.9"). O que for ambíguo é recusado, com exemplo do formato certo, em vez de adivinhado. Ao sair do campo, o valor interpretado aparece formatado ("1.500,00") para a pessoa conferir.
- **Consequências:** nenhuma conta com ponto flutuante. O banco usará `integer`/`bigint`.

## DT-03 · Regime de caixa para o realizado, vencimento para o previsto

**Versão 0.1, revisada na 0.2 · 20/11/2026**

- **Contexto:** o Painel somava duas vezes as pendências que venciam no mês.
- **Decisão:** o realizado conta na data de pagamento; o previsto, na data de vencimento. "A receber" e "A pagar" são calculados por uma única função (`openAmounts`), que conta cada pendência uma vez. O mês atual do Financeiro também mostra as pendências atrasadas de meses anteriores.
- **Consequências:** Painel, Financeiro e Relatórios usam as mesmas funções de `src/lib/metrics.ts` e não divergem.

## DT-04 · Média de faturamento só com meses fechados

**Versão 0.2 · 20/11/2026**

- **Decisão:** a média ignora o mês corrente (incompleto) e os meses anteriores ao primeiro movimento.
- **Consequências:** um negócio novo não tem a média puxada para baixo por meses vazios ou pelo mês pela metade.

## DT-05 · Vínculo único entre atendimento e lançamento

**Versão 0.2 · 20/11/2026**

- **Contexto:** a auditoria encontrou atendimentos recebidos com valor diferente do lançamento e exclusões que impediam registrar o recebimento de novo.
- **Decisão:** as regras ficam em `src/lib/operations.ts`, como funções puras que devolvem os novos dados ou uma mensagem de erro, e as telas só chamam essas operações. Regras:
  - um atendimento tem no máximo um lançamento, e vice-versa, sempre com o mesmo valor;
  - só atendimento concluído tem lançamento; com lançamento, não pode ser reaberto;
  - o valor de um atendimento já recebido só muda pelo Financeiro;
  - excluir um lado remove o vínculo do outro, sem apagar dinheiro registrado.
- **Consequências:** `checkInvariants` verifica as regras nos testes, inclusive em 400 operações aleatórias. `repairLinks` conserta dados antigos ao abrir ou importar. As mesmas regras deverão existir no servidor (Etapa 2).

## DT-06 · Formato dos dados versionado, com migrações sem perda

**Versão 0.2 · 20/11/2026**

- **Decisão:** os dados têm `schemaVersion` (agora 2) e `meta` (origem: demonstração ou próprio negócio; data de criação). Toda mudança de formato ganha uma migração N → N+1 com teste. A chave do `localStorage` continua `meu-negocio:dados:v1`, para que os dados da v0.1 sejam encontrados; a versão real fica dentro dos dados.
- **Consequências:** antes de gravar dados migrados, o app guarda a versão anterior como ponto de restauração. Dados de versão mais nova nunca são abertos nem alterados, o que protege contra uso de uma versão antiga do app.

## DT-07 · Nunca apagar dados que não abrem

**Versão 0.2 · 20/11/2026**

- **Contexto:** na v0.1, dados que não abriam (ou de outra versão do formato) eram trocados pela demonstração sem aviso, falhas ao gravar eram ignoradas em silêncio e um backup malformado deixava a tela em branco.
- **Decisão:** toda leitura passa por ler → migrar → validar → consertar vínculos. Se falhar, o app abre a tela de recuperação e nada é gravado. Ao escolher uma saída, os dados problemáticos vão antes para uma quarentena.
- **Consequências:** a pessoa sempre consegue copiar o que estava salvo, mesmo quando o app não consegue abrir.

## DT-08 · Ponto de restauração antes de substituir todos os dados

**Versão 0.2 · 20/11/2026**

- **Decisão:** restaurar backup, recarregar a demonstração e começar do zero guardam antes os dados atuais. Se não houver espaço para essa cópia, a ação é recusada.
- **Consequências:** essas ações viram reversíveis. Ocupa espaço extra no navegador, mostrado em Configurações.

## DT-09 · Navegação por caminho (`/agenda`) em produção

**Versão 0.2 · 20/11/2026**

- **Contexto:** a v0.1 usava âncoras (`#agenda`). O retorno do login do Supabase também usa a âncora (`#access_token=...`), o que causaria conflito. Aplicativos instaláveis e lojas também funcionam melhor com endereços normais.
- **Decisão:** produção usa caminhos com a History API. Links antigos `/#agenda` são convertidos automaticamente; âncoras de login são ignoradas pelo roteador. Endereço desconhecido mostra "Página não encontrada". Só a prévia do claude.ai usa âncoras (`VITE_PREVIEW_CLAUDE=1`), por limitação daquele ambiente.
- **Consequências:** a hospedagem precisa devolver o `index.html` para qualquer caminho. O `vercel.json` já faz isso; em outra hospedagem, é preciso configurar o equivalente.

## DT-10 · Falhas isoladas em três níveis

**Versão 0.2 · 20/11/2026**

- **Decisão:** ErrorBoundary na raiz do app, em cada tela e em cada janela (formulários e detalhes). A tela com falha mostra o erro com "Tentar de novo" e "Copiar detalhes"; trocar de tela limpa o erro.
- **Consequências:** uma falha num gráfico não derruba o app inteiro nem impede o acesso aos dados.

## DT-11 · Repositório de dados síncrono por enquanto

**Versão 0.2 · 20/11/2026**

- **Decisão:** a interface `DataRepository` continua síncrona, porque o `localStorage` é síncrono.
- **Consequências:** na Etapa 2 será criada uma versão assíncrona para o Supabase. As telas não mudam, porque só falam com as ações de `useStore()`.

## DT-12 · Ferramentas de qualidade

**Versão 0.2 · 20/11/2026**

- **Decisão:** TypeScript 5.9 em modo estrito com `noUncheckedIndexedAccess`, `noImplicitReturns` e `noImplicitOverride`; Vite 7; Vitest 3 para unidade; ESLint 9 com typescript-eslint e regras de hooks; Playwright em computador, tablet e celular; CI no GitHub Actions; Node 22 (`.nvmrc`).
- **Consequências:** o CI só funciona com o `package-lock.json` no repositório. Vite 7 exige Node 20.19 ou 22.12 em diante.

## DT-13 · Prévia de testes separada do build de produção

**Versão 0.2 · 20/11/2026**

- **Decisão:** `scripts/build-preview.mjs` gera, com esbuild, um único HTML para a prévia no claude.ai: navegação por âncora e sem botão de download, que aquele ambiente bloqueia. O build de produção é sempre o do Vite.
- **Consequências:** a prévia serve para testar a interface com dados fictícios, nunca para dados reais.

## DT-14 · Hospedagem preparada para a Vercel

**Versão 0.2 · 20/11/2026**

- **Decisão:** `vercel.json` com reescrita para o `index.html`, cabeçalhos de segurança e cache longo para `/assets`. Nada foi publicado.
- **Consequências:** publicar exige autorização do proprietário. A política de segurança de conteúdo (CSP) fica para a Etapa 3.

## DT-15 · Gráficos sempre mostram o zero

**Versão 0.2 · 20/11/2026**

- **Contexto:** meses com prejuízo apareciam como zero.
- **Decisão:** a escala (`src/components/charts/scale.ts`) sempre inclui o zero, cobre valores negativos e desenha a linha do zero quando há valor abaixo dela.
- **Consequências:** o gráfico de resultado mostra prejuízo de forma honesta.
