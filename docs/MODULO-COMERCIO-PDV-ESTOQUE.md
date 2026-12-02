# Módulo comércio — PDV, caixa, produtos e estoque

Status: requisitos aprovados pelo usuário em 02/12/2026; implementação pendente. Primeiro segmento detalhado: mercados, adegas, mercearias e similares. Outros segmentos terão planejamento próprio.

## Painel modular
- Ativar PDV, abertura/fechamento de caixa e estoque conforme ramo e configuração da empresa; não impor a todos os segmentos.
- Dashboard: vendas do dia, caixa, faturamento, margem gerencial quando houver custos suficientes, produtos mais vendidos, alertas de reposição, estoque e recebíveis.
- Operadores com permissões por empresa/unidade; registrar responsável, horário e trilha de auditoria.

## Modos de gestão — decisão aprovada
- Modo simplificado como padrão e modo avançado opcional, ambos incluídos no preço base de R$ 29,90/mês. O proprietário pode alternar a qualquer momento sem perder dados.
- Separar cadastro de produto de entrada de mercadorias: cadastrar uma vez; nas reposições, identificar por código de barras ou busca e informar apenas a quantidade recebida (unidades ou embalagens previamente configuradas). Reutilizar fator de conversão e preço de venda; permitir alteração explícita quando necessário.
- Cadastro rápido: nome/identificação, preço de venda, unidade/embalagem e quantidade inicial se houver. Código de barras quando disponível. Não exigir custo de aquisição, fornecedor, nota fiscal ou valor total da compra para cadastrar, repor ou vender.
- Modo avançado: custos opcionais por entrada, custo médio ponderado, importação de XML de NF-e e relatórios de rentabilidade. Importação deve validar duplicidade, correspondência de produtos e conversões antes de confirmar. Não alterar preço de venda sem autorização.
- Custo desconhecido não equivale a custo zero. Não exibir margem ou lucro por produto como apurado quando faltarem custos; informar que são indisponíveis/incompletos. Faturamento e fluxo de caixa permanecem disponíveis.
- Aceite: cadastro, reposição e venda completos sem custo informado; alternância de modo preserva movimentos, preços, códigos e dados de custo; reposição de embalagem conhecida requer somente identificação e quantidade; modo avançado não interfere na operação simplificada.

## Cadastro e conversão automática
- Produto com nome, SKU, GTIN/código de barras opcional, categoria, unidade-base, custo opcional, preço de venda, fornecedor, validade e lote quando aplicável.
- Permitir entrada por unidade, fardo, caixa, pacote ou embalagem personalizada. Cada embalagem tem fator de conversão positivo em unidades-base; permitir embalagem com código de barras e preço de venda próprios, quando aplicável. Ex.: 5 fardos x 9 latas = 45 latas; vender um fardo abate 9 latas e vender uma lata abate 1.
- Cálculo automático do total de unidades e, quando os dados opcionais de aquisição estiverem disponíveis, custo por unidade (custo total de aquisição dividido pelas unidades), preço e margem estimada; distinguir custo por embalagem, custo total e preço de venda. Arredondamento monetário consistente, sem misturar preço de venda e custo.
- Entradas, vendas, devoluções, perdas, transferências e ajustes em livro de movimentos; nunca sobrescrever saldo sem movimento auditável. Registrar estoque por unidade/local.

## Alerta de reposição
- Padrão: alertar quando 70% do estoque de referência tiver sido consumido (saldo <= 30% da referência); parametrizável por produto futuramente.
- Para quantidades inteiras, disparar na primeira quantidade que cruza o limiar. Ex.: referência 45 latas, 70% = 31,5; alerta na saída da 32ª lata, saldo 13 (71,11% consumido). Aos 31 vendidos ainda não atingiu 70%.
- Regra proposta para reposições: iniciar ciclo com saldo total após entrada de reposição confirmada, registrar referência e rearmar alerta apenas se saiu da condição de estoque baixo. Não resetar a referência por venda, devolução ou simples edição do cadastro; tratar ajustes com auditoria e política de referência explícita. Evitar alertas duplicados por ciclo e alertar também falta de estoque.
- Dashboard de reposição com saldo atual, referência, percentual, fornecedores e sugestão de compra; alertas no sistema, notificações externas opcionais.

## Leitura de códigos
- Leitura via câmera em HTTPS com permissão e biblioteca de decodificação compatível com iOS/Android, leitores USB/Bluetooth em modo teclado e digitação manual.
- Suportar EAN-13, EAN-8, UPC-A e Code 128 conforme scanner; preservar zeros à esquerda e validar dígitos verificadores quando aplicável. Associar códigos únicos por empresa a SKU e embalagem; código desconhecido oferece cadastro sem inventar preço/dados. Buscar primeiro no catálogo próprio; consulta externa opcional, sujeita a licença/cobertura.
- No PDV, leitura adiciona item com preço cadastrado, incrementa quantidade e mostra subtotal; confirmar venda antes de baixar estoque. Evitar leituras repetidas involuntárias.

## Caixa e vendas
- Abrir caixa com operador, unidade, horário e saldo inicial; registrar vendas por dinheiro, Pix, cartão e outros, entradas/suprimentos, sangrias e estornos.
- Fechar caixa com total esperado por meio de pagamento, valor contado em dinheiro, divergência, justificativa e responsável. Não confundir recebíveis de cartão com dinheiro físico.
- Venda confirmada grava itens e snapshot de preço, movimentação de estoque e lançamento financeiro de forma transacional/idempotente. Vendas com pagamento eletrônico pendente têm estado próprio e política de reserva/expiração; confirmação de Asaas via webhook autenticado. Não duplicar baixa por webhook repetido. Cancelamento/devolução reverte movimentos conforme condição do produto e pagamento; bloquear estoque negativo indevido.
- Comprovante gerencial, não documento fiscal; fiscalidade a planejar separadamente conforme operação.
- Testes obrigatórios: conversão 5x9, saída unidade e fardo, cruzamento de 70%, reposição parcial, devoluções, código desconhecido e duplicado, abertura/fechamento e divergência, venda concorrente da última unidade, isolamento multiempresa, idempotência e teste de 200 usuários simultâneos.

## Comercial
- Preço base aprovado: R$ 29,90/mês; exclusivamente pago; 14 dias promocionais por código admin. Planos adicionais, anual e tarifas ainda a definir. Sem cobrança real até homologação.
