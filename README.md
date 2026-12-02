# Nexora by Zênite

> Nome oficial do produto: **Nexora** (anteriormente Meu Negócio). O histórico e os documentos anteriores continuam válidos; a mudança de marca não altera os requisitos aprovados. Para colaboração entre agentes, consulte [`AGENTS.md`](AGENTS.md).

Gestão simples para autônomos e pequenos empreendedores: agenda, clientes, serviços, financeiro e relatórios num só lugar.
Um produto **Zênite**.

> **Versão 0.2 — Etapa 1 (estabilização), em validação.**
> Não há servidor, login, sincronização nem cobranças nesta versão. Os dados ficam no navegador de quem usa (`localStorage`).
> Situação de cada etapa e o que falta para o aceite: [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Primeiros passos do proprietário

Requisitos: Node.js 22 (ou 20.19+), Git e uma conta no GitHub.

```bash
# 1. Instalar as dependências. Isso cria o package-lock.json.
npm install

# 2. Guardar o lockfile no repositório (o CI depende dele).
git add package-lock.json
git commit -m "Adiciona package-lock.json"

# 3. Conferir tudo: tipos, lint, testes de unidade e build.
npm run check

# 4. Testes de ponta a ponta (a primeira linha só na primeira vez).
npx playwright install chromium
npm run test:e2e
```

Depois:

5. Crie um repositório **privado** no GitHub e envie o código com todas as ramificações e a tag `v0.1.0`
   (`git push -u origin --all` e `git push origin --tags`).
6. Proteja a ramificação `main` exigindo o CI (passo a passo em [`docs/TESTES.md`](docs/TESTES.md#proteger-a-main)).

Se algum passo falhar, guarde a mensagem de erro completa: ela indica exatamente o que ajustar.

## Comandos

| Comando | O que faz |
| ------- | --------- |
| `npm run dev` | Abre o app em modo de desenvolvimento em http://localhost:5173 |
| `npm run build` | Confere os tipos e gera a versão de produção em `dist/` |
| `npm run preview` | Serve a pasta `dist/` localmente para conferência |
| `npm run typecheck` | Confere os tipos (app, configurações e testes) |
| `npm run lint` | Procura erros e más práticas no código |
| `npm test` | Testes de unidade (Vitest) |
| `npm run test:watch` | Testes de unidade, rodando de novo a cada alteração |
| `npm run test:e2e` | Testes de ponta a ponta (Playwright) em computador, tablet e celular |
| `npm run check` | Tipos, lint, testes de unidade e build: o mesmo que o CI exige |
| `npm run build:previa` | Gera a prévia de testes num único HTML (não é o build de produção) |

## Hospedagem

A pasta `dist/` é um site estático. As telas têm endereços próprios (`/agenda`, `/clientes`), então a hospedagem precisa devolver o `index.html` para qualquer caminho.
O [`vercel.json`](vercel.json) já faz isso e define cabeçalhos de segurança. Em outra hospedagem (Netlify, Cloudflare Pages, Nginx), configure o equivalente.
Links antigos no formato `/#agenda` continuam funcionando.

Nada foi publicado em produção. Publicar exige autorização do proprietário.

## Tecnologias

- React 19 + TypeScript em modo estrito, empacotado com Vite 7.
- CSS puro com variáveis (tokens) para os temas claro e escuro. Sem framework de CSS.
- Gráficos e ícones próprios em SVG. **Nenhuma biblioteca de execução além do React.**
- Fontes Jost e Inter (Google Fonts), com fontes do sistema como alternativa.
- Qualidade: Vitest, Playwright, ESLint e CI no GitHub Actions.

## Organização do código

```
src/
  app/
    routes.ts              Rotas e navegação por endereço (/agenda); converte links antigos (/#agenda)
    RecoveryScreen.tsx     Tela de recuperação quando os dados salvos não abrem
    env.ts                 Configuração pública (nunca coloque segredos em variáveis VITE_*)
  components/
    ui/                    Botões, campos, modal, avisos, selos, cartões, filtros
    charts/                Gráficos (Charts.tsx) e escala com valores negativos (scale.ts)
    layout/                Menu lateral e barra superior
    ErrorBoundary.tsx      Isola falhas por tela e por janela
    icons.tsx              Conjunto de ícones
  features/                Formulários e detalhes reutilizados entre telas (FormsHost abre qualquer um deles)
  pages/                   Painel, Agenda, Clientes, Serviços, Financeiro, Relatórios, Configurações e "não encontrada"
  store/AppStore.tsx       Estado global e todas as ações que alteram dados
  services/repository.ts   Persistência: gravação, ponto de restauração, quarentena e uso de espaço
  lib/
    operations.ts          Regras entre agenda e financeiro (funções puras)
    metrics.ts             Cálculos do Painel, Financeiro e Relatórios
    format.ts, dates.ts    Dinheiro, textos e datas no padrão brasileiro
  data/
    migrations.ts          Versões do formato dos dados e atualizações
    validate.ts            Validação completa dos dados
    backup.ts              Leitura e geração de backups
    demo.ts                Dados fictícios de demonstração
    fixtures/              Backup real da v0.1 usado nos testes
  types/index.ts           Modelo de dados (espelha as futuras tabelas do banco)
  styles/                  tokens.css (cores, fontes), base, componentes, layout, telas
tests/e2e/                 Testes de ponta a ponta (Playwright)
scripts/build-preview.mjs  Gera a prévia de testes
docs/                      Documentação do projeto
.github/workflows/ci.yml   Integração contínua
```

Testes de unidade ficam ao lado do código, em arquivos `*.test.ts`.

Regras que mantêm o projeto fácil de evoluir:

1. **Telas não gravam dados diretamente.** Toda alteração passa pelas ações de `useStore()`, que usam as regras de `src/lib/operations.ts`.
2. **Todo dado lido passa por migração e validação** (`src/data/`). Dados que não abrem nunca são apagados.
3. **A persistência fica atrás de uma interface** (`DataRepository`). Trocar o navegador pelo Supabase não exige mudar telas.
4. **Regras de negócio são funções puras com testes**, fáceis de levar para o backend.
5. **Valores em dinheiro são inteiros em centavos.** Datas são `AAAA-MM-DD`; horários, `HH:MM`.
6. **Cores só pelos tokens** de `styles/tokens.css`. A identidade visual (grafite, preto, champanhe, branco e Jost) começa por lá.

## Dados de demonstração e backup

- Todos os nomes, telefones, e-mails, CNPJ e valores são fictícios (negócio-exemplo "Studio Aurora Estética").
- As datas são geradas a partir do dia de hoje, cobrindo os últimos 6 meses e as próximas 2 semanas.
- Em **Configurações › Dados e backup**: resumo dos dados, espaço usado, baixar ou copiar backup, restaurar de arquivo ou texto colado, voltar ao ponto de restauração, recarregar a demonstração ou começar do zero.
- Antes de substituir todos os dados, o app guarda os atuais como ponto de restauração. Detalhes em [`docs/SEGURANCA.md`](docs/SEGURANCA.md).

## O que não está implementado (de propósito)

| Recurso | Situação nesta versão |
| ------- | --------------------- |
| Login e contas de usuário | Não existe. Previsto nas Etapas 2 e 3 |
| Banco PostgreSQL / Supabase | Não conectado. Dados só no navegador |
| Sincronização entre aparelhos | Não existe. Prevista na Etapa 5 |
| Cobranças Pix, boleto e cartão (Asaas) | Não existe. "Receber" é só um registro manual |
| Envio automático de lembretes | Não existe. O app só **copia** o texto |

Nenhuma dessas integrações é simulada na interface: a tela de Configurações mostra cada uma como "não implementada".

## Documentação

| Documento | Conteúdo |
| --------- | -------- |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Etapas, situação e critérios de aceitação |
| [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) | Como o app está organizado hoje e para onde vai |
| [`docs/DECISOES_TECNICAS.md`](docs/DECISOES_TECNICAS.md) | Decisões e seus motivos |
| [`docs/SEGURANCA.md`](docs/SEGURANCA.md) | Proteção dos dados, segredos e riscos conhecidos |
| [`docs/TESTES.md`](docs/TESTES.md) | Testes, como rodar, resultados e proteção da `main` |
| [`docs/CHANGELOG.md`](docs/CHANGELOG.md) | Histórico de versões |

## Propriedade

Código-fonte proprietário da Zênite. Todos os direitos reservados.
O projeto não depende de nenhuma ferramenta ou serviço do Claude/Anthropic para ser executado, mantido ou transferido.
