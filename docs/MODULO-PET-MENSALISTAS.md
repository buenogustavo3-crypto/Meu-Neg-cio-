# Painel Pet — decisões aprovadas

Status: módulo em planejamento. Usuário aprovou a notificação de conclusão ao tutor e o painel de mensalistas em 02/12/2026. Implementação e homologação pendentes. Demais propostas do segmento ainda devem ser consolidadas antes da aprovação integral.

## Banho e tosa: controle operacional simplificado
- Três estados internos: pet recebido, em banho e/ou tosa, finalizado. Registrar horários, responsável e tempo de atendimento automaticamente. Retirada pelo tutor ou transportador registrada separadamente.
- Não exigir fotos nem acompanhamento em tempo real pelo tutor; não enviar notificações a cada etapa.
- Ao concluir atendimento, enviar opcionalmente uma única notificação de WhatsApp oficial pelo número comercial do próprio pet shop, mediante integração homologada, autorização do destinatário e configuração do estabelecimento. Informar pronto para retirada ou aguardando transporte contratado. Combinar saldo do pacote na mesma mensagem quando aplicável; deduplicar disparos.

## Mensalistas
- Painel com ativos, inadimplentes, renovações, receita recorrente contratada e efetivamente recebida separadas, saldo e histórico por tutor/pet.
- Planos configuráveis pelo estabelecimento: preço, periodicidade, quantidades por serviço (banho, tosa, hidratação, transporte etc.), benefícios, descontos, validade, regras de acúmulo, planos individuais ou familiares compartilhados por pets autorizados.
- Cobrança recorrente Asaas mediante autorização e homologação; status por webhook autenticado e idempotente; renovação de benefícios após confirmação do pagamento, sem duplicar créditos por reenvio. Controle de cancelamento, vencimento, inadimplência e conciliação.
- Reserva de benefício na marcação quando aplicável, baixa automática única na conclusão do serviço, liberação no cancelamento conforme política; impedir consumo acima do saldo e concorrência entre pets do mesmo plano. Reversões e exceções auditadas. Atendimento avulso permitido se pacote vencido/esgotado, ou exceção autorizada pelo proprietário; não bloquear atendimento integral.
- Agendamento recorrente opcional sujeito a disponibilidade, lembretes de vencimento/renovação e saldo/esgotamento configuráveis com consentimento, limites de mensageria e custos transparentes.
- Reaproveitar motor de mensalistas entre segmentos Meu Negócio e Navalha Barber, mantendo isolamento entre empresas e produtos.
- Testes: consumo concorrente do último benefício, plano familiar, renovação e webhook duplicado, cancelamentos, inadimplência, reversões, notificação única de conclusão, isolamento multiempresa e carga geral. Ambiente de homologação sem cobranças reais.
