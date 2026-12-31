# Manual Meu IR v32.3 — chave, token e senha mascarados

O que mudou (2026-12-31, auditoria de chave secreta):

1. **Token brapi.dev** (Ajustes → Cotações automáticas) e **Chave secreta**
   da nuvem (Ajustes → Nuvem) continuam nascendo mascarados (bolinhas),
   agora com botão **👁 Mostrar / 🙈 Ocultar** ao lado, com rótulo.
   Toque só quando precisar conferir; ao sair do app, mascara sozinho.
2. **Senha de login** e **senha nova** da trava Salro: mesmo olho
   rotulado ao lado do campo.
3. Nesses campos o preenchimento automático fica desligado
   (`autocomplete off`) e o valor nunca é registrado em log.

Dados, sincronização com a nuvem, token salvo e login: nada muda —
nenhuma chave de armazenamento foi tocada. Se o app antigo ficar em
cache, feche e reabra com internet (cache novo `mdi-pwa-v32-3-chave-secreta`).
Nunca apague os dados do Safari para atualizar.
