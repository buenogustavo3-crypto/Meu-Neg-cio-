# Arquitetura

Situação da versão 0.2 (Etapa 1) e o caminho até a arquitetura-alvo. As etapas estão em [ROADMAP.md](ROADMAP.md); os motivos de cada escolha, em [DECISOES_TECNICAS.md](DECISOES_TECNICAS.md).

## Hoje (versão 0.2)

Tudo roda no navegador. Não há servidor.

```
Telas (src/pages) e janelas (src/features)
        │  só leem dados e chamam ações
        ▼
useStore()  ─ src/store/AppStore.tsx
        │  aplica as regras e trata o resultado (ok ou mensagem de erro)
        ├──► src/lib/operations.ts   regras entre agenda e financeiro (funções puras)
        ├──► src/lib/metrics.ts      cálculos do Painel, Financeiro e Relatórios
        ▼
DataRepository ─ src/services/repository.ts (LocalStorageRepository)
        │  grava, avisa falhas, guarda ponto de restauração e quarentena
        ▼
localStorage do navegador
```

### Abertura dos dados

Toda leitura, seja dos dados salvos ou de um backup, segue o mesmo caminho:

```
texto salvo ─► JSON ─► migrar (src/data/migrations.ts) ─► validar (src/data/validate.ts) ─► consertar vínculos (repairLinks)
                                                                                             │
                     falhou em qualquer passo ─► nada é gravado ─► tela de recuperação ◄─────┘ (se não der para abrir)
```

- Formato atual: `schemaVersion` 2, com `meta` (origem dos dados e data de criação).
- Antes de gravar dados migrados ou consertados, o app guarda a versão anterior como ponto de restauração. Sem espaço para essa cópia, só grava mudanças que não descartam nada, e avisa. A pessoa sempre vê um aviso com o que mudou e se algo não pôde ser gravado.
- Dados de versão mais nova do app nunca são abertos nem alterados.

### Chaves no `localStorage`

| Chave | Conteúdo |
| ----- | -------- |
| `meu-negocio:dados:v1` | Os dados do negócio. O nome foi mantido para encontrar os dados da v0.1; a versão real fica dentro dos dados |
| `meu-negocio:ponto-de-restauracao` | Cópia guardada antes de restaurar backup, recarregar a demonstração, começar do zero ou migrar |
| `meu-negocio:quarentena` | Cópia dos dados que não abriram, guardada antes de substituí-los pela tela de recuperação |

### Navegação

- Produção: endereços por caminho (`/agenda`, `/clientes`) com a History API, em `src/app/routes.ts`.
- Links antigos (`/#agenda`) são convertidos. A âncora do retorno do login (`#access_token=...`) é ignorada pelo roteador, deixando-a livre para o Supabase Auth.
- Endereço desconhecido mostra "Página não encontrada".
- A prévia de testes no claude.ai usa âncoras (`VITE_PREVIEW_CLAUDE=1`), por limitação daquele ambiente.

### Falhas

ErrorBoundary em três níveis: raiz do app, cada tela e cada janela. Uma falha mostra só naquela parte uma mensagem com "Tentar de novo" e "Copiar detalhes". Trocar de tela limpa o erro.

### Avisos de persistência

Faixa fixa no topo quando não é possível salvar (falta de espaço ou armazenamento bloqueado), quando os dados estão só na memória ou quando outra aba alterou os dados. Nunca há falha silenciosa.

## Alvo

```
Navegador / app instalável (React + TypeScript)
        │  supabase-js (HTTPS, sessão do usuário)
        ▼
Supabase
  ├─ Auth ............ login, recuperação de senha
  ├─ PostgreSQL ...... dados de cada negócio, isolados por Row Level Security
  ├─ Realtime ........ atualização entre aparelhos
  └─ Edge Functions .. regras sensíveis e integrações (chaves secretas nunca vão ao navegador)
        │
        ▼
Asaas (cobranças Pix, boleto, cartão) ──webhook──► Edge Function ──► transactions
```

Hospedagem do frontend preparada para a Vercel (`vercel.json`). Código em repositório GitHub privado da Zênite, com CI.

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
O vínculo único entre atendimento e lançamento (DT-05) deverá ser garantido também no banco, com restrições de unicidade e validação no servidor.

## Como a troca de persistência vai funcionar (Etapa 2)

1. Criar uma versão assíncrona do `DataRepository` e a implementação `SupabaseRepository`.
2. O `AppStore` passa a carregar os dados após o login e a gravar cada alteração na tabela correspondente.
3. Na primeira entrada, oferecer a importação do backup local. A leitura de backup (`parseAppData`) já migra, valida e conserta os dados, e pode ser reaproveitada.
4. As regras de `src/lib/operations.ts` são repetidas no servidor, para que não dependam só da tela.

As telas e componentes não precisam ser reescritos.
