# STATUS — Salro Meu IR (ler primeiro; evita reler tudo; nunca bloqueia publicar)

Atualizado: 2027-01-01, v32.13 aviso opcional de atualização.

## Já lido
- Repo main 66f2f93 (2026-12-29): produção React/TypeScript/Tailwind
  v4 (Vite, `base: './'`), deploy GitHub Pages via Actions em push na
  main (`.github/workflows/deploy-pages.yml`: roda
  `node --test test/untangle-minimo.test.js` e `npm run build` com
  gate Salro ligado). A cópia local antiga v32 (monolito) NÃO é a
  produção. AGENTS.md: tarefa vira issue, mudança em PR citando a
  issue, deploy só depois de teste; dados do casal sagrados, nunca
  apagar/migrar dado local; ¥/R$ separados; estimativa rotulada.
- Ícones antigos: `IMG_6761.png` (Apple), `IMG_6762.png` (192),
  `IMG_6763.png` (512 any+maskable) na raiz e em `public/`;
  favicon `icon.svg` verde "IR/R$"; cache `mdi-pwa-v32-react`
  (`public/sw.js`, o que vai ao dist) e `mdi-pwa-v32-ciclo1615`
  (raiz, legado); versão exibida `APP_VERSION='32'`
  (`src/lib/types.ts`), package 32.0.0. Não havia STATUS.md.

## Decidido (Reges, 2026-12-31)
- Ícone escuro papel claro aprovado (exemplo dos 6 ícones): fundo
  `#090E1C`, isotipo `#FFF8EC`, faísca Meu IR Verde Pinheiro
  `#0B7A55`. Autorização explícita 14:25 JST para processar os
  repos e subir os PNGs apesar do alerta de risco.

## Feito v32.1 (só ícone/tema/cache/versão; sem tocar em dados/lógica)
- `icon-180.png` (Apple), `icon-192.png` + `icon-512.png` (any),
  `icon-512-maskable.png` (respiro maior), favicon `icon.svg`
  (PNG 192 embutido) + `icon-192.png` no dist do Pages.
- `index.html`: apple-touch/favicon novos, theme `#090E1C`.
  Manifest (raiz e `public/`): ícones novos, fundo/tema `#090E1C`.
  SW (raiz e `public/`): cache `mdi-pwa-v32-1-icone-escuro`,
  lista de arquivos com os ícones novos. `APP_VERSION='32.1'`,
  package 32.1.0. Manual: `manual-meu-ir-v32.1.md`.
  Teste: `test/icone-escuro.test.js`.
- PNG binário (rota final, comprovada Manual v1.17.5/Central
  v3.3.5): o push do conector só aceita texto UTF-8 e o GitHub App
  não tem permissão de workflows neste repo (403, testado
  2026-12-31), então os 4 PNGs NÃO vão binários no repo. Eles vivem
  como payload base64 em `scripts/icones-base64.json` e
  `scripts/gerar-icones.mjs` os escreve byte a byte no `dist/` a
  cada build (`package.json`: `vite build && node
  scripts/gerar-icones.mjs dist`), conferindo o SHA-256 de cada um
  antes de escrever — hash errado derruba o build em vez de
  publicar ícone errado. SHA-256: icon-180
  `569ae401…c0245`, icon-192 `8709ec08…b5b3e`, icon-512
  `eca6490e…119b`, icon-512-maskable `03d24298…cc32f` (completos
  no gerador e no teste). A rota temporária anterior
  (`tools/icone-escuro-v321/` + workflow de uso único) foi removida
  e substituída por esta; não recriar. Não "consertar" subindo PNG
  pelo conector sem conferir o hash do blob.

## Falta / próximo
- Conferir no iPhone após o deploy: abrir com internet; se o
  atalho mantiver o ícone antigo, apagar só o atalho e readicionar
  (dados intactos). Ícones antigos IMG_6761/62/63 ficam no repo
  até limpeza aprovada.
- Rollback: reverter o merge da v32.1 na main (o Actions republica
  a v32); dados locais não são afetados em nenhum dos sentidos.

## v32.2 (2026-12-31, #9) — atalho iOS 404
- Causa: Vite emite manifest linkado em `assets/manifest-*.webmanifest`;
  `start_url: ./index.html`, `scope: ./` e ícones relativos resolviam
  para `/minha-declaracao-ir/assets/...` (404), embora a raiz abrisse.
- Correção: manifest raiz+public com `start_url`/`scope`
  `/minha-declaracao-ir/` e ícones absolutos; cache
  `mdi-pwa-v32-2-manifest-start-url`; versão 32.2; teste novo.
- Dados locais intactos. Rollback: reverter merge v32.2.

## v32.3 (2026-12-31) — chave/token/senha mascarados com olho
- Auditoria: token brapi (`br-token`) e chave da nuvem (`nv-chave`) já
  eram `type=password` + `autoComplete=off`, mas sem olho; senhas da
  trava (`salroSenha`/`salroSenhaNova`, gate.js raiz+public) eram
  `type=password` com `current/new-password`, sem olho. Nenhum
  `console.*` em produção (segredo nunca logado).
- Correção: `SecretInput` (controls.tsx) nasce mascarado, autocomplete
  off, olho rotulado Mostrar/Ocultar (`aria-pressed`/`aria-controls`),
  remascara ao sair do app; usado no token e na chave. Trava: olho
  rotulado nas duas senhas + `autocomplete=off`. Cache
  `mdi-pwa-v32-3-chave-secreta`; versão 32.3; teste
  `test/chave-secreta.test.js`; manual `manual-meu-ir-v32.3.md`.
- Dados/sync/login intactos: nenhuma chave de localStorage tocada.
  Rollback: reverter o merge da v32.3.

## v32.4 (2026-12-31) — login memorizado só na primeira vez
- Auditoria: token já ficava em localStorage `sm-conta` com renovação
  `tokenNovo`, mas TODA abertura esperava `GET /conta/eu` atrás da
  trava; offline/erro do servidor, comprador sem dado local caía na
  tela de login de novo. Manifest já absoluto desde a v32.2
  (conferido raiz+public); chave/token/senha mascarados com olho da
  v32.3 conferidos.
- Correção gate.js+public/gate.js (iguais): liberação confirmada é
  memorizada em `sm-conta.liberados['meu-ir']` (merge, não apaga
  outros apps; senha nunca guardada, só token). Abertura com
  liberação memorizada entra direto sem esperar rede (offline
  inclusive); confirmação em fundo; só revogação definitiva trava
  (401 apaga a sessão; sem liberação apaga só o cache deste app).
  Erro passageiro/offline mantém aberto. Quem tem dado local
  continua entrando direto (regra da casa).
- Versão 32.4, cache mdi-pwa-v32-4-login-memorizado, manual
  manual-meu-ir-v32.4.md, teste test/login-memorizado.test.js
  (comportamento vm: offline abre, 500 não desloga, 401 trava).
- Dados do casal intactos, nenhuma migração. Rollback: reverter o
  merge da v32.4 (Actions republica a v32.3).

## v32.5 (2026-12-31) — padrão OJO (aprovado no Salário V6.7.12)
- Hero benefício gigante: "Quanto você tem hoje · Patrimônio total ·
  ESTIMATIVA", clamp 44–64px, faixa Verde Pinheiro #0B7A55 no topo do
  cartão marinho; verde dinheiro #4ADE80 só no total positivo,
  vermelho #F87171 no negativo e na diferença negativa (diferença
  positiva volta ao creme; % da meta não é mais pintada pelo acento —
  acento nunca pinta valor).
- Papel claro #FFF8EC (surface #FFFDF8), cartões sem sombra, fonte
  base 17px, botões 58px, campos/olho de segredo 52px, abas 68px com
  indicador pinheiro, olho Ocultar/Mostrar rotulado visível 48px.
- Início curto: atalhos (operação/provento/Declaração/cotações) +
  4 janelinhas na frente e dobra "Ver tudo da carteira" com as 11
  preservadas. Zero função removida: dados locais mdi-v1, backup/
  sync, token brapi e chave mascarados com olho, olho ocultar
  valores, login memorizado v32.4 e manifest start_url absoluto
  /minha-declaracao-ir/ intactos (gate.js/manifest não tocados).
- Versão 32.5, cache mdi-pwa-v32-5-ojo, manual manual-meu-ir-v32.5.md,
  teste test/ojo-v325.test.js. Testes legados ciclo/hubs/mutation já
  falhavam antes (miram o monolito antigo); relevantes verdes.
- Foto antes/depois (valores fictícios) e FIGMA-NOTA.md em
  goals/novas-fontes-de-renda-online/files/meu-ir-antes-depois-2026-12-31/.
- Rollback: reverter o merge da v32.5 (Actions republica a v32.4);
  dados locais não são afetados em nenhum dos sentidos.

## v32.6 (2026-12-31, #17) — botão Copiar acesso / Copiar token
- Falta da v32.3: chave mascarada sem botão copiar. Ajustes → Nuvem ganha
  "Copiar acesso" (link+chave juntos, `src/lib/copiarAcesso.ts`, clipboard
  com fallback iOS, desabilitado sem link/chave) com aviso "inclui a chave
  secreta: trate como senha, cole só onde confiar"; token brapi ganha
  "Copiar token" com o mesmo aviso. Campos seguem SecretInput mascarados
  com olho Mostrar/Ocultar; valor nunca exibido/logado (sem console.*).
- Versão 32.6, cache mdi-pwa-v32-6-copiar-acesso, manual
  manual-meu-ir-v32.6.md, teste test/copiar-acesso.test.js; asserts de
  versão/cache dos testes antigos atualizados. Dados/sync/login/manifest
  absoluto intactos. Rollback: reverter o merge da v32.6.

## v32.7 (2026-12-31, #18) — chave brapi junto da sincronização
- Reges configurando do zero não achou o campo da chave brapi: ele
  existia em cartão separado, longe do link/chave secreta da
  sincronização. Cliente precisa do campo para cotações automáticas.
- Ajustes: cartão único "Sincronização e cotações automáticas" —
  link do script, chave secreta (Copiar acesso v32.6 preservado) e,
  logo abaixo, "Chave brapi (cotações automáticas)" mascarada com
  olho Mostrar/Ocultar, Salvar/Copiar chave brapi/Remover (copiar da
  v32.6 preservado, aviso tratar como senha, nunca mostra/loga).
  Ajuda passo a passo para pegar a chave grátis em brapi.dev.
- Salvar continua em `mdi-brapi-token` só neste aparelho, fora do
  backup; cotações automáticas existentes usam a mesma chave.
  Sem chave, app segue 100% manual.
- Versão 32.7, cache mdi-pwa-v32-7-brapi-junto-sync, manual
  manual-meu-ir-v32.7.md, teste test/brapi-junto-sync.test.js.
- Dados/sync/login intactos. Rollback: reverter merge v32.7.

## v32.8 (2026-12-31, #22) — quadradinhos copiar/colar por campo
- Reges: botão azul gigantão "Copiar acesso" fora. Ajustes →
  Sincronização e cotações automáticas: dois quadradinhos pequenos
  (38px, copiar = dois quadrados, colar = prancheta) ao lado de CADA
  campo — link do script, chave secreta e chave brapi. Copia/cola só
  aquele campo (clipboard write/read + fallback manual toque-e-segure),
  aria-label/title por campo, aviso tratar como senha ao copiar
  chave/brapi, mascarado+olho mantidos, valor nunca exibido/logado.
  Botões "Copiar acesso" e "Copiar chave brapi" removidos; Salvar/
  Enviar/Baixar/Remover e ajuda brapi intactos. Regra da casa nova:
  campo que pode precisar copiar/colar nasce com quadradinhos, sem
  botão/cartão grande escrito.
- Versão 32.8, cache mdi-pwa-v32-8-copiar-colar-quadradinhos, manual
  manual-meu-ir-v32.8.md, teste test/copiar-colar-quadradinhos.test.js
  (+ copiar-acesso/brapi atualizados; asserts APP_VERSION defasados
  32.6 corrigidos p/ 32.8).
- Dados/sync/login intactos (nenhuma chave tocada; colar só preenche
  o campo, salvar continua manual). Rollback: reverter merge v32.8.

## Feito v32.9 (2026-12-31)
- Papel #FFFCF5 em tokens e textos sobre marinho; bege/creme removidos, sem grade. Verde-pinheiro acento, pouco dourado. Só cor/versão; dado/login/chave intactos. Deploy Actions no merge main.

## v32.10 (2026-12-31) — rodapé com isotipo oficial
- Reges percebeu isotipo errado no rodapé: era uma faísca solta verde,
  não a árvore oficial. `SalroIsotipo` (SalroMark.tsx) agora desenha a
  árvore luminosa oficial (#FFFCF5 sobre marinho) com a faísca da copa
  em Verde Pinheiro #0B7A55 (acento Meu IR, só detalhe, nunca dinheiro);
  vale para rodapé e topo. Rodapé assina com o isotipo SOZINHO (saiu
  "Salro ·" da linha de versão; fica "Meu IR · versão 32.10") e
  "Valorizando cada momento." continua só no rodapé. Sem link de
  suporte no app (não havia padrão; não inventado).
- Versão 32.10, cache mdi-pwa-v32-10-rodape-isotipo, manual
  manual-meu-ir-v32.10.md, teste test/rodape-isotipo-v3210.test.js
  (+ asserts de versão/cache dos testes antigos atualizados).
- Dados/login/chave brapi/preço intactos. Foto antes/depois (valores
  fictícios) em goals/novas-fontes-de-renda-online/files/
  meu-ir-rodape-antes-depois-2026-12-31/. Rollback: reverter merge v32.10.

## v32.11 (2026-12-31, #28) — isotipo oficial de verdade no rodapé
- A v32.10 trocou a faísca genérica por uma árvore desenhada em SVG — ainda
  não é a marca oficial. Correção: isotipo oficial aprovado (S-árvore)
  derivado do arquivo oficial transparente, traço papel #FFFCF5, faísca da
  coroa Verde Pinheiro #0B7A55 (acento Meu IR, só detalhe), em
  `src/lib/brand-mark.ts` (data URI), o mesmo desenho do ícone do app.
  Rodapé assina com o isotipo sozinho (h-14, sem quadradinho nem palavra
  Salro ao lado), linha "Valorizando cada momento." mantida; topo usa a
  mesma marca. Manual `manual-meu-ir-v32.11.md`; teste
  test/isotipo-rodape.test.js barra faísca genérica e árvore SVG voltarem.
- Versão 32.11, cache mdi-pwa-v32-11-isotipo-oficial. Dados/sync/login/
  chave intactos, zero função removida. Rollback: reverter merge v32.11
  (Actions republica a v32.10).
- Falta: conferência do Reges no iPhone (fechar/reabrir pelo ícone).

## v32.12 (2026-12-31) — rodapé centrado, padrão do Manual
- Reges: isotipo no MEIO em todos os rodapés, igual ao Manual. Meu IR já
  estava centrado; faltava o resto do padrão: versão 12px/65% virou 14px
  (#FFFCF5/85), filete cobre #CD9264 (acento do Salário) virou dourado
  #C9A227 do Manual, e entrou ajuda centrada >=44px "Ajuda · dúvidas
  frequentes" -> https://salro.com.br/faq/ (rota real conferida ao vivo;
  não existe página suporte/contato no site nem rota de suporte no app —
  rótulo honesto, nenhum contato inventado). Isotipo oficial sozinho
  h-14 centrado e frase só no rodapé mantidos.
- Versão 32.12, cache mdi-pwa-v32-12-rodape-centro, manual
  manual-meu-ir-v32.12.md, teste test/rodape-centro.test.js (+ asserts de
  versão/cache dos testes antigos atualizados). Dados/login/chave/preço
  intactos, zero função removida. Rollback: reverter merge v32.12
  (Actions republica a v32.11).
- Falta: conferência do Reges no iPhone; Figma.

## v32.13 (2027-01-01) — aviso opcional de atualização
- Reges: avisar quem usa versão anterior, sem forçar, linguagem
  leigo/idoso, dados seguros (igual nos 6 apps). Novo
  `public/aviso-atualizacao.js` (raiz igual, legado) +
  `public/versao.json`: ao abrir, ao voltar para a aba e a cada 30 min
  busca `./versao.json` sem cache; versão publicada maior = banner no
  topo (papel #FFFCF5, marinho, Verde Pinheiro #0B7A55 só detalhe,
  botões >=52px) "Tem uma versão nova do Meu IR", dados continuam
  salvos neste aparelho, "Atualizar agora" (recarrega com
  ?atualizado=<versao>) ou "Agora não" (avisa de novo só depois de
  3 dias para aquela versão; versão ainda mais nova avisa na hora;
  dispensa em `salro-aviso-atualizacao-meu-ir`). Nunca apaga/migra
  dado, nunca força; sem internet = silêncio.
- `index.html` carrega o aviso (defer, relativo p/ subpath); SW (raiz e
  public) guarda o aviso no cache novo e NÃO cacheia `versao.json`
  (importante aqui: o resto é cache-first). Versão 32.13 (package
  32.13.0, APP_VERSION), cache mdi-pwa-v32-13-aviso-atualizacao,
  manual manual-meu-ir-v32.13.md, teste test/aviso-atualizacao.test.js
  (+ pins antigos atualizados).
- Limite honesto: versão antiga sem este código não mostra o banner
  desta vez (página network-first já traz a nova ao abrir com
  internet); daqui em diante toda versão futura avisa dentro do app.
- Dados/login/chave/preço intactos, zero função removida. Rollback:
  reverter merge v32.13 (Actions republica a v32.12).
- Falta: conferência do Reges no iPhone; site Atualizações na mesma
  entrega (outro agente); Figma.

## Testes da main corrigidos (2027-01-01, #34) — sem bump de versão
- Reges autorizou processar o checkout e corrigir: suíte completa
  `node --test test/*.test.js` saiu de 80 testes/60 ok/20 falhas para
  **80/80**. Nenhuma falha era bug para o usuário; eram testes da era
  monolito que não acompanharam o React nem o build de ícones.
- Só testes + este STATUS mudaram (produção, dados, versão 32.13,
  cache e manual intactos): ciclo-1615 extrai
  `aplicarMigracaoCiclo1615` de `src/lib/cycle.ts` e confere a chamada
  antes de ler estado/ciclo + consistência de versão/cache;
  mutation-historica extrai as regras de dinheiro de `src/lib/`
  (meta/%/falta, preço médio, ciclo, parseNumBR, brapi, rebalanceamento,
  sync/B3) com os mesmos valores esperados e amarra o card da meta e o
  Excel à fórmula da meta do usuário; hubs aceita ícone que nasce no
  build (`scripts/icones-base64.json` + gerador) e o prefixo absoluto
  `/minha-declaracao-ir/` do manifest; rodape-isotipo-v3210 parou de
  exigir o SVG antigo (isotipo oficial PNG, guarda em
  isotipo-rodape.test.js).
- Prova de guarda: mutantes de propósito (meta padrão 2M→1M e migração
  de ciclo 25→26) fazem a suíte falhar de novo. CI continua rodando só
  untangle-minimo (workflow fora do alcance do conector); rodar a
  suíte completa localmente antes de publicar.
- Rollback: reverter o merge desta correção (só testes/STATUS; o app
  publicado não muda).
