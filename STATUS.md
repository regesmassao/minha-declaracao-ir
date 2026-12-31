# STATUS — Salro Meu IR (ler primeiro; evita reler tudo; nunca bloqueia publicar)

Atualizado: 2026-12-31, v32.1 ícone escuro papel claro.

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
  (PNG 192 embutido) + `icon-192.png`, na raiz e em `public/`
  (o Vite copia `public/` para o dist do Pages).
- `index.html`: apple-touch/favicon novos, theme `#090E1C`.
  Manifest (raiz e `public/`): ícones novos, fundo/tema `#090E1C`.
  SW (raiz e `public/`): cache `mdi-pwa-v32-1-icone-escuro`,
  lista de arquivos com os ícones novos. `APP_VERSION='32.1'`,
  package 32.1.0. Manual: `manual-meu-ir-v32.1.md`.
- PNG binário: o push do conector só aceita texto UTF-8. Os 4 PNGs
  viajaram em base64 em `tools/icone-escuro-v321/` com SHA256SUMS;
  o workflow temporário de uso único decodificou, conferiu o
  SHA-256, commitou os binários (raiz + `public/`) e se apagou.
  Se o GitHub App não tiver permissão de workflows (403), subir os
  PNGs pelo site do GitHub na branch e conferir os bytes antes de
  mergear. NÃO publicar referências sem os PNGs no lugar (o SW
  cachearia 404 e o ícone quebraria).

## Falta / próximo
- Conferir no iPhone após o deploy: abrir com internet; se o
  atalho mantiver o ícone antigo, apagar só o atalho e readicionar
  (dados intactos). Ícones antigos IMG_6761/62/63 ficam no repo
  até limpeza aprovada.
- Rollback: reverter o merge da v32.1 na main (o Actions republica
  a v32); dados locais não são afetados em nenhum dos sentidos.
