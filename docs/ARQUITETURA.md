# Arquitetura e próximas fases

## Visão geral (alvo)

```
Navegador / app (React + TypeScript)
        │  supabase-js (HTTPS, sessão do usuário)
        ▼
Supabase
  ├─ Auth ............ login, recuperação de senha
  ├─ PostgreSQL ...... dados de cada negócio, isolados por Row Level Security
  ├─ Realtime ........ atualização entre aparelhos
  └─ Edge Functions .. integração Asaas (chave secreta nunca vai ao navegador)
        │
        ▼
Asaas (cobranças Pix, boleto, cartão) ──webhook──► Edge Function ──► transactions
```

Hospedagem do frontend: qualquer serviço de site estático. Código em repositório GitHub privado da Zênite.

## Fases

| Fase | Entrega | Situação |
| ---- | ------- | -------- |
| 1. Interface | Todas as telas, formulários, filtros, gráficos e dados fictícios | **Esta versão** |
| 2. Backend | Projeto Supabase, tabelas, RLS, login, `SupabaseRepository`, migração do backup local | A fazer |
| 3. Sincronização | Realtime entre aparelhos, tratamento de conflitos e modo sem internet | A fazer |
| 4. Pagamentos | Asaas: cobranças, links de pagamento, webhooks e baixa automática | A fazer |
| 5. Publicação | Domínio, hospedagem, monitoramento de erros, termos de uso e LGPD | A fazer |

## Modelo de dados planejado (PostgreSQL)

Os tipos em `src/types/index.ts` já seguem este desenho. Toda tabela terá `business_id` e política RLS limitando o acesso aos membros do negócio.

| Tabela | Campos principais |
| ------ | ----------------- |
| `businesses` | id, nome, responsável, documento, contato, endereço, configurações (horários, meta, categorias, modelo de lembrete) |
| `business_members` | business_id, user_id, papel (dono, equipe) |
| `clients` | id, business_id, nome, telefone, e-mail, nascimento, etiquetas, observações, situação, criado_em |
| `services` | id, business_id, nome, categoria, descrição, duração_min, preço_centavos, custo_centavos, ativo, cor |
| `appointments` | id, business_id, client_id, service_id, data, início, duração_min, valor_centavos, situação, observações, transaction_id |
| `transactions` | id, business_id, tipo, descrição, categoria, valor_centavos, vencimento, pago_em, situação, forma, client_id, appointment_id, asaas_payment_id |

Valores sempre em centavos (`integer`/`bigint`), datas em `date`, horários em `time`.

## Como a troca de persistência vai funcionar

1. Criar `src/services/supabaseRepository.ts` implementando `DataRepository` (ou uma versão assíncrona dela).
2. O `AppStore` passa a carregar os dados após o login e a gravar cada alteração na tabela correspondente.
3. Na primeira entrada, oferecer a importação do backup local (o mesmo JSON de **Configurações › Dados e backup**).

As telas e componentes não precisam ser reescritos.

## Decisões desta versão

- **Sem bibliotecas além do React**: menos dependências para manter e auditar. Roteador, gráficos e ícones são simples e podem ser trocados (por exemplo, React Router ou uma biblioteca de gráficos) sem afetar o resto.
- **Roteamento por âncora** (`#agenda`): funciona em qualquer hospedagem estática.
- **Regime de caixa no financeiro**: receitas e despesas contam na data em que foram pagas; pendentes, pela data de vencimento.
- **Clientes e serviços com histórico não são excluídos**, só inativados, para não quebrar relatórios.
