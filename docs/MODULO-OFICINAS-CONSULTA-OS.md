# Oficinas — consulta de OS, recibo e experiência pública

Status: requisitos abaixo aprovados pelo usuário em 02/12/2026; implementação pendente. Layout conceitual proposto, sujeito à aprovação. Emissão fiscal integrada descartada para este módulo.

## Consulta e comunicação
- Cliente sem cadastro obrigatório. Página pública individual por oficina, com consulta destacada de OS, número sequencial curto por oficina, sem reutilização; linguagem simples, botões grandes, alto contraste, acessibilidade e alternativa presencial.
- Ao abrir OS, gerar automaticamente número e link individual protegido e enviar uma única mensagem pelo WhatsApp oficial da própria oficina ao contato autorizado, conforme configuração, consentimento, integração homologada e limites de consumo. Reenvio manual autorizado, histórico e deduplicação.
- Busca manual na página pública com número da OS e últimos quatro caracteres da placa OU quatro dígitos do celular cadastrado, à escolha do cliente. Aceitar letras e números da placa Mercosul; normalizar caixa/espaços. Não considerar identificadores curtos segredos fortes. Limitar tentativas e impedir enumeração, exposição entre oficinas e indexação. Consulta básica com informações mínimas; link de alta entropia, revogável/expirável, e confirmação adicional de posse do telefone quando necessária para acessar dados detalhados ou autorizar operações sensíveis. Não exigir conta, senha ou e-mail. Alternativa de auxílio presencial e impressão com OS/QR protegido.
- Área protegida: veículo, andamento, estimativa de entrega, peças propostas/aprovadas/efetivamente substituídas, valores unitários e totais, mão de obra, sinal, saldo, garantia, recibo e contato. Atualização de previsão, aviso de atraso com motivo e nova estimativa. Sem prometer prazo não confirmado.

## Recibo automático (não fiscal)
- Substitui a proposta anterior de emissão integrada de NFS-e/NF-e/NFC-e. Não implementar emissor fiscal neste escopo. Recibo gerencial não é nota fiscal e não substitui obrigações fiscais do estabelecimento.
- Gerar documento imprimível e PDF com dados preenchidos pela oficina: identificação do estabelecimento e da OS, veículo, data, peças efetivamente trocadas (quantidade, valor unitário e total), serviços/mão de obra, descontos, total, pagamentos confirmados, saldo, garantia e observações. Não declarar pagamento integral se houver saldo; emitir recibo apenas do valor efetivamente recebido, com demonstrativo dos serviços e saldo quando aplicável. Se não houve pagamento, gerar resumo/ordem de serviço, não recibo de quitação.
- Gerar automaticamente na confirmação do pagamento, vincular à OS e disponibilizar por link protegido; atualizar por eventos de pagamento/estorno com histórico, sem duplicidade ou alteração silenciosa de recibos anteriores. Impressão e compartilhamento opcionais. Não declarar garantia que não foi informada; respeitar direitos legais.

## Ideias adicionais aprovadas
- Aprovação parcial de orçamento respeitando dependências técnicas, aceite por versão e trilha de auditoria; orçamento complementar para novos reparos; alternativa presencial assistida. Não executar serviços adicionais sem autorização.
- Aviso de atraso com motivo e nova previsão, histórico por veículo, garantia digital, impressão da OS, registro de retirada (responsável e horário), registro de devolução das peças substituídas quando aplicável e pagamento pelo link via Asaas homologado.

## Layout proposto
- Página pública mobile-first com identidade da oficina, horário e situação de atendimento, consulta de OS em destaque acima da dobra, dois modos de verificação (placa/celular), serviços, agendamento/orçamento, contato WhatsApp, endereço e horários. Não colocar dashboard financeiro/administrativo na página pública.
- Após consulta, tela objetiva de status, previsão e, após autorização adequada, orçamento, peças, valores, recibo, garantia e pagamento. Acesso por link direto evita digitação desnecessária; não exigir interação digital.
- Testes: acessibilidade com idosos, consulta por placa e telefone sem cadastro, enumeração e revogação, orçamento concorrente/versionado, atualização de previsão, recibo parcial/integral/estorno, deduplicação de notificações, isolamento multiempresa e carga. Homologação sem cobranças reais.

## Identidade visual — opções aprovadas
- Disponibilizar quatro estilos de página pública da oficina: Industrial (preto/laranja), Premium (azul-marinho/prata), Clean (branco/azul) e Esportivo (preto/vermelho). Personalizar logo, banner, cores e informações comerciais, preservando acessibilidade e destaque da consulta de OS. Estilos são opções do proprietário, não páginas independentes. Implementação pendente.
