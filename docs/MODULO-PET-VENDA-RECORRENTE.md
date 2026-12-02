# Painel Pet — venda recorrente de produtos

Status: aprovada pelo usuário em 02/12/2026; implementação e homologação pendentes.

- Dois modos opcionais: lembrete de recompra conforme histórico e intervalo configurável; assinatura de produto com entrega/retirada programada, cobrança recorrente expressamente autorizada e homologada pelo Asaas.
- Lembretes pelo WhatsApp oficial do próprio pet shop, com consentimento, opt-out, controle de custos e link de recompra. Não transformar lembrete em pedido ou cobrança sem confirmação.
- Configurar SKU, variação, quantidade, frequência, descontos, endereço/modalidade, frete, preço e data da próxima entrega. Permitir pausar, alterar e cancelar; comunicar reajustes antecipadamente e obter autorização quando necessária.
- Reservar estoque para assinantes dentro de janela configurável, com reserva transacional e expiração; não confirmar entrega sem disponibilidade. Em falta de estoque, notificar, oferecer reagendamento, substituição expressamente aprovada ou cancelamento/estorno conforme o caso.
- Cobrança, renovação, expedição, baixa de estoque e webhooks idempotentes; evitar pedidos/cobranças duplicados. Distinguir receita prevista e recebida. Reaproveitar módulos de comércio, logística, assinaturas e mensageria.
- Testar concorrência de estoque entre assinantes e vendas avulsas, cancelamento, reajuste, indisponibilidade, falhas de pagamento, reenvio de webhooks e isolamento multiempresa em homologação sem cobranças reais.
