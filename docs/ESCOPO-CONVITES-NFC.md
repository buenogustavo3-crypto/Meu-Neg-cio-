# Escopo comercial — convites e loja NFC

Status: requisitos de implementação; não ativos em produção.

## Modelo comercial obrigatório
- Plataforma exclusivamente paga, sem plano Free permanente. Cadastro sem convite direciona à contratação de um plano; acesso operacional depende de assinatura ativa ou teste promocional válido.
- Preço base aprovado de R$ 29,90/mês. Planos adicionais, preços e periodicidades administráveis pela Zênite; demais valores ainda sujeitos à definição. Cobrança e confirmação pelo Asaas; não conceder acesso operacional com pagamento pendente ou não confirmado.
- Após expiração do teste ou assinatura, bloquear operações no servidor, manter os dados protegidos e permitir acesso restrito à contratação, regularização, suporte e exportação. Política de retenção a definir; não excluir dados automaticamente.
- Lembretes de expiração sugeridos para 3 dias e 1 dia antes, respeitando preferências e consentimento. Reativação após confirmação autenticada e idempotente do pagamento.

## Convites do admin Zênite
- Código comercial inicial `ZENITE14`, criado e habilitado por administrador autorizado no backend, sem segredo no frontend.
- Concede 14 dias de acesso promocional ao plano pago elegível a partir da ativação autenticada da empresa, sem cobrança automática não autorizada. Custos externos (mensagens, IA acima da franquia, tarifas Asaas, produtos físicos) não inclusos.
- Uma utilização promocional por empresa; normalizar código; validação e resgate transacionais no servidor; limitação de tentativas; controles de validade, limite de resgates, habilitação e auditoria; verificação de elegibilidade e de isolamento por empresa; não confiar no relógio do navegador.
- No término, bloquear o acesso operacional e apresentar contratação de plano pago mediante consentimento, preservando dados e acesso restrito de exportação. Não converter para plano gratuito nem cobrar automaticamente sem autorização.
- Painel administrativo: criar/revogar códigos, ver resgates, expiração e conversões. Não registrar dados sensíveis desnecessários.
- Aceite: testes de código inválido, expirado, revogado, duplicado, concorrente, autorização, isolamento, expiração, bloqueio efetivo no backend e reativação após confirmação de pagamento.

## Loja de NFC
- Produtos: Google Avaliações, Instagram, WhatsApp, cardápio/catálogo, página de pagamento Pix, MultiLink; opção de personalização/configuração. Avaliações espontâneas sem incentivo por nota.
- Administrar catálogo, fornecedores, custo, margem, preço, disponibilidade, prazo por CEP, aprovação da arte, pedido e rastreio. Inicialmente sob encomenda; nunca alegar pronta entrega sem estoque. Taxa de configuração Google proposta R$ 15, sujeita a aprovação.
- Inicialmente habilitar compra apenas após cotação e confirmação de disponibilidade e prazo. Cobrança Asaas na conta Zênite, separada dos pagamentos dos lojistas; confirmação via webhook autenticado e idempotente. Cancelamentos, devoluções, reembolsos, garantia e suporte.
- Fornecimento direto ao cliente somente após acordo escrito de envio neutro, tratamento de dados, responsabilidades fiscais, prazo e trocas. Alternativa: envio à Zênite para programar/testar e despachar. Não compartilhar dados do cliente além do necessário e sem base legal.
- Preferir chips regraváveis NTAG213 ou equivalente e QR Code para URL estável sob controle Zênite; testar iOS/Android, compatibilidade e destino correto. Para Pix, usar página segura da empresa, nunca chave arbitrária sem validação.
- Candidatos não homologados: 3BM NFC Sales (https://3bmnfcsales.com.br/revenda?aba=nfc), TapFácil BR (https://tapfacilbr.com.br/), NexTap (https://www.nextapbrasil.com.br/fornecedor-placas-nfc-google), Atacado da Avaliação (https://atacadodaavaliacao.com.br/), Wistag (https://wistag.com.br/produtos/placa-nfc-avaliacao-personalizada?origem=revenda). Nenhum acordo firmado.
- Não habilitar pagamentos reais ou anunciar prazos fixos antes da homologação, validação de checkout, amostras e fornecedores.

## Dependências
Autenticação, banco multiempresa com RLS, regras de autorização e entitlements no backend, integração Asaas homologada. Este documento não modifica a aplicação demonstrativa nem implementa os módulos.
