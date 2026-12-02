# Painel alimentício — funcionamento e disponibilidade de pedidos

Status: requisito de horários confirmado pelo usuário; implementação pendente. Demais detalhes abaixo são propostas técnicas para validação.

- Horários por dia da semana e modalidade (delivery, retirada e atendimento presencial); permitir múltiplos intervalos por dia, horários após meia-noite, exceções por data/feriados, fuso horário do estabelecimento e fechamento temporário.
- Cardápio consultável fora do expediente, com indicação de fechado e próxima abertura. Bloquear criação de novos pedidos imediatos e início de cobrança fora do horário, inclusive por requisição direta à API. Validar novamente na confirmação do pedido no servidor; relógio do navegador não é autoridade.
- Permitir pausa temporária ou fechamento manual antecipado, por modalidade ou geral, com motivo opcional, prazo de reabertura e permissões de funcionário. Não abrir fora da programação automaticamente. Tempo de preparo/entrega configurável e limite de novos pedidos por intervalo.
- Antecedência de encerramento configurável por modalidade (ex.: parar de aceitar pedidos 30 minutos antes do fechamento); informar prazo real ao consumidor. Pedidos já aceitos permanecem no fluxo até conclusão; não cancelar ou estornar automaticamente apenas por fechar a loja.
- Pedidos agendados fora do expediente somente se habilitados pelo proprietário e destinados a horário futuro válido, com disponibilidade e capacidade verificadas. Desabilitados por padrão.
- Tratar corrida entre fechamento e checkout/pagamento: revalidar antes de criar pedido e cobrança, reservar atomicamente quando aplicável; pedidos previamente aceitos seguem fluxo; pagamentos tardios de pedidos expirados entram em conciliação/estorno conforme política. Nunca perder dinheiro ou pedido silenciosamente.
- Aceite: limites de abertura/fechamento, virada de dia, exceções, pausas, reabertura, modalidades independentes, corrida concorrente com checkout, preservação de pedidos aceitos e rejeição no backend. Incluir testes de carga de pedidos e estoque em homologação, sem pagamentos reais.
