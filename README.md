# Minha Declaração de IR — Salro

PWA pessoal para controle de preço médio, proventos, rebalanceamento e blocos da DIRPF, reconstruído com **React**, **TypeScript**, **Tailwind CSS v4**, componentes estilo **shadcn/ui** e ícones **Lucide**, preservando a identidade **Salro** ("Valorizando cada momento.") e todos os dados locais no aparelho (`localStorage`).

## Desenvolvimento local

```bash
npm install
npm run dev
```

## Build e GitHub Pages

O build usa `base: './'` no Vite e inclui o workflow `.github/workflows/deploy-pages.yml` pronto para publicar automaticamente a pasta `dist/` no GitHub Pages em cada push na branch `main` (com `VITE_ENABLE_SALRO_GATE=true` para manter a trava Salro ativa em produção).

```bash
npm run build
```

## Dados locais preservados

Todas as chaves originais de `localStorage` são mantidas sem apagar ou migrar dados:

- `mdi-v1` (ativos, operações, proventos, cotações, metas, rebalanceamento, fechamento e snapshots)
- `mdi-tema`, `salro-valores-ocultos`, `mdi-brapi-token`, `mdi-nuvem`, `mdi-sync-pendente`, `mdi-cot-auto`, `mdi-b3lista`
- `mdi-cycleStartDay`, `mdi-cycleCloseDay`, `mdi-cycleFix1615`, `mdi-decisao-aporte-adiado-ate`, `sm-conta`

## Testes e guardas

```bash
node --test test/untangle-minimo.test.js
node --test test/mutation-historica.test.js
```
