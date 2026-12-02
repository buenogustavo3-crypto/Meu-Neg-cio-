# Requisito obrigatório de lançamento — capacidade e testes de carga

Status: critérios de aceitação propostos; não executados. A meta aprovada é suportar pelo menos 200 clientes simultâneos.

## Capacidade mínima
- 200 usuários virtuais autenticados e ativos simultaneamente durante 30 minutos, distribuídos por empresas distintas e pelos principais segmentos, com dados sintéticos, pausas realistas (1–5 s) e operações reais do backend.
- Não confundir usuários simultâneos com 200 cadastros, 200 requisições isoladas ou visitantes da demonstração.
- Incluir cenário específico de concorrência dentro da mesma empresa (PDV, baixa de estoque, pedidos, caixa, agenda) e cenário de pico de usuários finais nos catálogos públicos. A carga dos visitantes deve ser medida separadamente da meta de 200 usuários de gestão.

## Cenários obrigatórios
1. Smoke: 5 usuários, 5 min.
2. Ramp-up: 25, 50, 100, 150 e 200 usuários; 5 min por patamar.
3. Carga de aceite: 200 usuários ativos durante 30 min.
4. Pico: 300 usuários ativos durante 10 min; verificar degradação controlada e recuperação após retorno a 200.
5. Estresse: aumentar gradualmente em ambiente autorizado até identificar o limite, com teto de 500 usuários e interrupção automática por erros, custo ou saturação.
6. Resistência: 200 usuários ativos durante 2 h; verificar conexões, memória, filas e latência.
7. Integridade: concorrência na última unidade em estoque, mesmo horário de agenda, vendas simultâneas, reenvio de webhooks, tentativa de acesso entre empresas, expiração de assinatura e código promocional concorrente.

## Perfil inicial de tráfego
- 40% leitura de dashboards, listas e relatórios leves.
- 25% vendas, pedidos e estoque.
- 20% clientes, serviços e agendamentos.
- 10% operações financeiras internas e consulta de cobranças.
- 5% autenticação, convites, navegação de catálogo e outras operações.
- Ajustar com dados reais de utilização quando disponíveis. Cobrir os segmentos habilitados no lançamento.

## Metas propostas para aceite a 200 usuários
- p95 das APIs de leitura <= 500 ms; p95 das gravações <= 1 s (medidos no gerador de carga na região-alvo).
- p95 de navegação das telas principais <= 2 s em condições de rede e dispositivo previamente especificadas; medir em teste de navegador separado.
- Taxa de falhas inesperadas < 0,5%; contabilizar timeouts e HTTP 5xx; não contar rejeições de negócio esperadas como falhas técnicas.
- Zero vendas/lançamentos duplicados, estoque negativo indevido, reservas conflitantes, perdas de dados ou vazamento entre empresas.
- Sem saturação sustentada de conexões, CPU, memória, filas, limites de plataforma ou orçamento. Monitorar banco, funções, erros e custos por execução.
- Pico acima de 200 é margem de segurança proposta, não requisito comercial garantido. Registrar resultados, gargalos e retestar após correções.

## Infraestrutura e segurança
- Usar k6 ou ferramenta equivalente para APIs e Playwright para jornadas de navegador. Versionar scripts, massa de teste e relatório com commit, ambiente, configuração e resultados.
- Testar apenas em ambiente dedicado de homologação, com Supabase isolado e dados sintéticos. Nunca disparar cobranças, mensagens ou transferências reais.
- Simular Asaas e mensageria na carga principal; homologar contratos e webhooks separadamente no sandbox com respeito aos limites do provedor. Não submeter APIs de terceiros a teste de estresse sem autorização.
- Usar índices adequados, paginação, pooling de conexões quando aplicável, cache seguro por empresa, transações, idempotência e filas para tarefas assíncronas.
- Confirmar limites e custos dos planos Vercel, Supabase e Asaas antes da execução; definir orçamento e stop conditions.
- Exigir aceite da capacidade mínima de 200 usuários após implementação real dos módulos e antes de disponibilização comercial. Reexecutar após alterações relevantes de backend, infraestrutura ou fluxo de pagamento.

## Bateria dedicada de estoque (obrigatória, adicional ao teste geral)
- Carga inicial proposta: 50 empresas sintéticas, 5.000 SKUs por empresa, incluindo variações, códigos de barras e embalagens com fatores de conversão; incluir uma empresa com 20.000 SKUs para testar catálogos grandes. Usar dados sintéticos e ajustar volumetria com métricas reais.
- 200 usuários virtuais ativos durante 30 min dedicados a operações de estoque: 35% consultas e leitura de código, 35% baixas por vendas/pedidos, 15% reposições, 10% devoluções/perdas/ajustes, 5% consultas aos alertas. Incluir importação em lote separadamente quando disponível; medir impacto nas vendas e executar pico de 300 usuários e resistência conforme protocolo geral.
- Cenário de contenção na mesma empresa e SKU: 50 tentativas concorrentes de venda de uma unidade com apenas 10 unidades disponíveis; exatamente 10 confirmações (sem reposição), 40 rejeições de negócio esperadas, saldo zero e 10 movimentos de saída; não duplicar vendas em retries.
- Validar 5 fardos x 9 unidades = 45, venda por unidade e fardo, atualização após reposição, concorrência entre entrada e saída, cruzamento dos 70% e disparo único por ciclo, saldo de referência e histórico. Simular eventos duplicados e fora de ordem, cancelamentos e webhooks repetidos; reconciliar saldo = entradas menos saídas (incluindo reversões).
- No setor alimentício, testar concorrência de pedidos no mesmo item/insumo, reserva de estoque e expiração, baixa no marco de produção definido, cancelamento antes/depois do preparo, indisponibilidade do cardápio e itens compartilhados por vários sabores, sem baixa dupla. Testar estoque simplificado e avançado separadamente.
- Aceite: mesmas metas de latência e erros do protocolo geral; nenhum estoque negativo indevido, divergência entre livro de movimentos e saldo, baixa duplicada, venda confirmada sem saldo/reserva válida ou vazamento de dados entre empresas. Medir p95, p99, throughput de vendas/movimentos, bloqueios, deadlocks, filas e tempo de atualização da interface. Rejeições por falta de saldo não são erros técnicos.
- Executar em homologação isolada; medir custos e definir orçamento e limites antes de executar. Não executar cobranças reais.
