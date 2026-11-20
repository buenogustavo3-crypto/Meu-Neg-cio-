# Segurança e proteção dos dados

Situação da versão 0.2 (Etapa 1). Este documento descreve o que existe de fato. Ele não é uma declaração de conformidade com a LGPD nem com qualquer outra norma: isso exige revisão jurídica, prevista antes do lançamento.

## Onde os dados ficam hoje

- Não há servidor, login nem banco de dados. Tudo fica no `localStorage` do navegador de quem usa, no próprio aparelho.
- O `localStorage` **não é criptografado**. Qualquer pessoa com acesso ao mesmo usuário do navegador naquele aparelho consegue ver os dados.
- Limpar os dados do navegador apaga tudo. A única proteção contra isso, nesta versão, é o backup feito pela pessoa.
- O limite de espaço é de cerca de 5 MB por site. O app mostra o espaço usado em **Configurações › Dados e backup**.

Recomendação até a Etapa 3: usar só em aparelho pessoal e fazer backup com frequência. Em computador compartilhado, há risco de outra pessoa ver os dados.

## Proteções contra perda de dados (Etapa 1)

| Situação | O que o app faz |
| -------- | --------------- |
| Dados salvos que não abrem (corrompidos ou inválidos) | Não apaga nada. Abre a tela de recuperação, com as opções de copiar os dados salvos, voltar ao ponto de restauração, restaurar um backup ou começar com a demonstração. Antes de aplicar a escolha, guarda os dados que não abriram numa quarentena; se nem isso for possível, pede uma confirmação a mais |
| Dados de uma versão mais nova do app | Não abre e não sobrescreve. A tela de recuperação explica o motivo e não oferece a demonstração |
| Dados de uma versão anterior (v0.1) | Atualiza o formato sem perda, guarda antes uma cópia da versão anterior e avisa o que mudou |
| Vínculos quebrados entre agenda e financeiro | Conserta ao abrir ou importar, sem apagar lançamentos, e lista os ajustes |
| Backup malformado ou de outro formato | Recusa antes de aplicar, com mensagem clara e detalhes técnicos opcionais |
| Restaurar backup, recarregar a demonstração ou começar do zero | Antes, guarda os dados atuais como ponto de restauração. Se não houver espaço para isso, a ação não é feita |
| Falta de espaço ou armazenamento bloqueado | Aviso fixo no topo com botão para copiar o backup. Se o navegador não permitir gravar, o app avisa que os dados estão só na memória |
| Mesmo app aberto em outra aba que alterou os dados | Esta aba para de salvar e pede para recarregar, em vez de sobrescrever a outra |
| Erro inesperado numa tela ou janela | Só aquela parte mostra o erro, com opção de tentar de novo e copiar detalhes; os dados não são afetados |

## Segredos e chaves

- O código não contém senhas, chaves ou tokens.
- Toda variável `VITE_*` é embutida no JavaScript que vai para o navegador. **Nunca** coloque nelas a chave `service_role` do Supabase, chaves do Asaas ou de IA. Essas chaves ficarão só no servidor (Edge Functions), a partir da Etapa 2.
- Arquivos `.env` e `.env.*` estão no `.gitignore`.
- Nenhum segredo deve ser enviado em mensagens, issues, commits ou capturas de tela.

## Código

- A interface não usa `dangerouslySetInnerHTML`, `innerHTML` nem `eval`. O React escapa todo texto exibido, o que reduz o risco de injeção de scripts (XSS), que hoje exporia os dados do `localStorage`.
- Única dependência de execução: React. Ferramentas de desenvolvimento declaradas no `package.json`.
- **Pendente:** gerar o `package-lock.json` e rodar `npm audit` após o primeiro `npm install`.
- Recomendação: ativar o Dependabot no GitHub para alertas de vulnerabilidade nas dependências.

## Hospedagem

`vercel.json` já define cabeçalhos de segurança para quando o app for publicado:

| Cabeçalho | Efeito |
| --------- | ------ |
| `X-Content-Type-Options: nosniff` | O navegador não "adivinha" o tipo de arquivo |
| `Referrer-Policy: strict-origin-when-cross-origin` | Não envia o endereço completo para outros sites |
| `X-Frame-Options: DENY` | O app não pode ser embutido em outro site (proteção contra *clickjacking*) |
| `Permissions-Policy` | Câmera, microfone e localização desligados |

**Pendente (Etapa 3):** política de segurança de conteúdo (CSP). Ela depende dos domínios definitivos (Supabase, fontes, monitoramento) e precisa ser testada para não bloquear o próprio app.

Nada foi publicado em produção. Publicar exige autorização do proprietário.

## Prévia de testes no claude.ai

- Existe uma prévia publicada no claude.ai, acessível a quem tiver o link, apenas com dados fictícios.
- O que alguém digita nela fica só no navegador dessa pessoa. Não há servidor nem compartilhamento de dados entre visitantes.
- A prévia é gerada por `npm run build:previa`, não é o build de produção, e não deve receber dados reais de clientes.

## Ações que exigem autorização explícita do proprietário

Publicar em produção, apagar dados, excluir repositórios, alterar credenciais, realizar cobranças, alterar recursos financeiros, executar migrações destrutivas e tornar informações públicas.

## Próximas etapas de segurança

- **Etapa 2:** Row Level Security em todas as tabelas, isolando os dados de cada negócio; chaves só no servidor.
- **Etapa 3:** login, recuperação de senha, sessões, permissões validadas no servidor, CSP e revisão de segurança.
- **Etapa 6:** limites de plano e situação da assinatura sempre validados no servidor, nunca só na tela.
- **Etapa 9:** termos de uso, política de privacidade e LGPD com revisão jurídica antes do lançamento.
