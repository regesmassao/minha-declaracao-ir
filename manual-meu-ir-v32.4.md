# Manual Meu IR v32.4 — login memorizado, só na primeira vez

O que mudou (2026-12-31):

1. **Entrou uma vez, fica dentro.** Depois do primeiro login (link do
   e-mail da compra ou senha), o app guarda a sessão neste aparelho e
   abre direto nas próximas vezes — sem pedir e-mail/senha de novo,
   sem esperar a internet e até sem internet.
2. A conferência da conta continua acontecendo em fundo, sem travar a
   tela. Só volta a pedir login se a sessão vencer/for revogada ou se
   a conta deixar de ter o Meu IR liberado. A senha nunca fica
   guardada — só a sessão da conta Salro.
3. O atalho da Tela de Início continua com endereço absoluto
   (`/minha-declaracao-ir/`, corrigido na v32.2), sem página não
   encontrada.

Nada muda nos seus dados: declaração, nuvem, token e chave continuam
os mesmos, no mesmo aparelho, sem migração. Se o app antigo ficar em
cache, feche e reabra com internet (cache novo
`mdi-pwa-v32-4-login-memorizado`). Nunca apague os dados do Safari
para atualizar.
