# Meu Negócio

Gestão simples para autônomos e pequenos empreendedores: agenda, clientes, serviços, financeiro e relatórios num só lugar.
Um produto **Zênite**.

> **Etapa atual: versão 0.1 — interface completa com dados fictícios.**
> Não há servidor, login, sincronização nem cobranças nesta versão. Os dados ficam salvos no navegador de quem usa (localStorage).
> As integrações reais (Supabase e Asaas) entram nas próximas fases, descritas em [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

## Como rodar

Requisitos: Node.js 20 ou mais novo.

```bash
npm install
npm run dev        # abre em http://localhost:5173
```

Outros comandos:

| Comando             | O que faz                                                |
| ------------------- | -------------------------------------------------------- |
| `npm run build`     | Confere os tipos e gera a versão de produção em `dist/`  |
| `npm run preview`   | Serve a pasta `dist/` localmente para conferência        |
| `npm run typecheck` | Só confere os tipos TypeScript                           |

A pasta `dist/` é um site estático: pode ser publicada em qualquer hospedagem (Vercel, Netlify, Cloudflare Pages, um servidor próprio com Nginx etc.). O roteamento usa âncoras (`#agenda`, `#clientes`), então não precisa de configuração especial no servidor.

## Tecnologias

- React 19 + TypeScript (modo estrito), empacotado com Vite.
- CSS puro com variáveis (tokens) para os temas claro e escuro. Sem framework de CSS.
- Gráficos e ícones próprios em SVG. **Nenhuma biblioteca de terceiros além do React.**
- Fontes Jost e Inter (Google Fonts), com fontes do sistema como alternativa.

## Organização do código

```
src/
  app/routes.ts            Rotas (menu lateral) e navegação por âncora
  components/
    ui/                    Botões, campos, modal, avisos, selos, cartões, filtros
    charts/Charts.tsx      Gráficos de barras, área, rosca e barras horizontais
    layout/                Menu lateral e barra superior
    icons.tsx              Conjunto de ícones
  features/                Formulários e detalhes reutilizados entre telas
    FormsHost.tsx          Abre qualquer formulário a partir de qualquer tela
    clients/ services/ appointments/ finance/
  pages/                   As 7 telas: Painel, Agenda, Clientes, Serviços, Financeiro, Relatórios, Configurações
  store/AppStore.tsx       Estado global e todas as ações que alteram dados
  services/repository.ts   Persistência (hoje: navegador; amanhã: Supabase)
  lib/                     Datas, formatação, cálculos de negócio, rótulos
  data/demo.ts             Gerador dos dados fictícios de demonstração
  types/index.ts           Modelo de dados (espelha as futuras tabelas do banco)
  styles/                  tokens.css (cores, fontes), base, componentes, layout, telas
```

Regras que mantêm o projeto fácil de evoluir:

1. **Telas não gravam dados diretamente.** Toda alteração passa pelas ações de `useStore()`.
2. **A persistência fica atrás de uma interface** (`DataRepository`). Trocar o navegador pelo Supabase não exige mudar telas.
3. **Cálculos de negócio são funções puras** em `src/lib/metrics.ts` (faturamento, comparecimento, conflitos de horário etc.), fáceis de testar e de levar para o backend.
4. **Valores em dinheiro são inteiros em centavos.** Datas são `AAAA-MM-DD`; horários, `HH:MM`.
5. **Cores só pelos tokens** de `styles/tokens.css`. Para ajustar a identidade visual, comece por lá.

## Dados de demonstração

- Todos os nomes, telefones, e-mails, CNPJ e valores são fictícios (negócio-exemplo "Studio Aurora Estética").
- As datas são geradas a partir do dia de hoje, cobrindo os últimos 6 meses e as próximas 2 semanas.
- Em **Configurações › Dados e backup** é possível restaurar a demonstração, começar do zero, copiar um backup (JSON) e restaurá-lo.

## O que não está implementado (de propósito)

| Recurso                                   | Situação nesta versão                         |
| ----------------------------------------- | --------------------------------------------- |
| Login e contas de usuário                 | Não existe. Previsto na fase de backend.      |
| Banco PostgreSQL / Supabase               | Não conectado. Dados só no navegador.          |
| Sincronização entre aparelhos             | Não existe.                                    |
| Cobranças Pix, boleto e cartão (Asaas)    | Não existe. "Receber" é só um registro manual. |
| Envio automático de lembretes             | Não existe. O app só **copia** o texto.        |

Nenhuma dessas integrações é simulada na interface: a tela de Configurações mostra cada uma como "não implementada".

## Propriedade

Código-fonte proprietário da Zênite. Todos os direitos reservados.
O projeto não depende de nenhuma ferramenta ou serviço do Claude/Anthropic para ser executado, mantido ou transferido.
