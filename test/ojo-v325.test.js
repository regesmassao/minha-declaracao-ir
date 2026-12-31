'use strict';
/* Meu IR v32.5 OJO: hero beneficio gigante, papel claro, acento Verde
   Pinheiro nunca pintando valor, fonte/toque maiores, Inicio curto com
   atalhos e dobra toque-abre, zero funcao removida. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.join(__dirname, '..');
const ler = (p) => fs.readFileSync(path.join(raiz, p), 'utf8');

test('hero beneficio gigante: quanto voce tem hoje, clamp 44-64', () => {
  const t = ler('src/components/tabs/CarteiraTab.tsx');
  assert.match(t, /Quanto você tem hoje · Patrimônio total · ESTIMATIVA/);
  assert.match(t, /text-\[clamp\(44px,12vw,64px\)\]/);
  assert.match(t, /border-t-4 border-t-\[#0B7A55\]/);
});

test('verde dinheiro so no total do hero; negativo vermelho; acento nao pinta valor', () => {
  const t = ler('src/components/tabs/CarteiraTab.tsx');
  assert.match(t, /totMerc < 0 \? 'text-\[#F87171\]' : 'text-\[#4ADE80\]'/);
  // diferenca positiva nao usa verde (so saldo/total usa)
  assert.doesNotMatch(t, /difM >= 0 \? 'text-\[#4ade80\]'/i);
  // % da meta nao pintada pelo acento pinheiro
  assert.doesNotMatch(t, /font-extrabold text-\[#0B7A55\][^>]*>\s*\{maskText\(formatarPorcento\(atualSalvo/);
});

test('papel claro #FFF8EC e fonte base maior', () => {
  const css = ler('src/index.css');
  assert.match(css, /--bg: #fff8ec;/);
  assert.match(css, /--surface: #fffdf8;/);
  assert.match(css, /font-size: 17px;/);
});

test('toque maior: botoes 58, campos 52, abas 68, olho rotulado 48', () => {
  assert.match(ler('src/components/ui/button.tsx'), /min-h-\[58px\]/);
  assert.match(ler('src/components/ui/controls.tsx'), /min-h-\[52px\]/);
  const shell = ler('src/components/AppShell.tsx');
  assert.match(shell, /grid grid-cols-5 h-\[68px\]/);
  assert.match(shell, /salro-eye-btn[^"]*min-h-\[48px\]/);
  assert.match(shell, /Ocultar os valores na tela/);
});

test('inicio curto: atalhos + dobra, 11 janelinhas preservadas', () => {
  const t = ler('src/components/tabs/CarteiraTab.tsx');
  assert.match(t, /Atalhos rápidos/);
  for (const rotulo of ['Lançar operação', 'Lançar provento', 'Declaração', 'Atualizar cotações']) {
    assert.match(t, new RegExp(rotulo));
  }
  assert.match(t, /maisAberto \? JANELINHAS : JANELINHAS\.slice\(0, 4\)/);
  assert.match(t, /Ver tudo da carteira/);
  for (const id of ['evolucao','aportes','rebalance','comparar','proventos','provmes','prox','alocacao','atualizar','cotacao','resumo']) {
    assert.match(t, new RegExp(`id: '${id}'`), id);
  }
});

test('zero funcao removida: dados mdi-v1, backup/sync, token mascarado, login memorizado, manifest absoluto', () => {
  assert.match(ler('src/lib/storage.ts'), /LS_KEY = 'mdi-v1'/);
  assert.match(ler('src/components/ui/controls.tsx'), /SecretInput/);
  assert.match(ler('src/components/tabs/AjustesTab.tsx'), /SecretInput/);
  for (const p of ['gate.js', 'public/gate.js']) {
    assert.match(ler(p), /liberados/, p);
    assert.match(ler(p), /mdi-v1/, p);
  }
  for (const p of ['manifest.webmanifest', 'public/manifest.webmanifest']) {
    const m = JSON.parse(ler(p));
    assert.equal(m.start_url, '/minha-declaracao-ir/', p);
    assert.equal(m.scope, '/minha-declaracao-ir/', p);
  }
});

test('versao 32.8 e cache OJO consistentes', () => {
  assert.equal(JSON.parse(ler('package.json')).version, '32.8.0');
  assert.match(ler('src/lib/types.ts'), /APP_VERSION = '32\.8'/);
  for (const p of ['sw.js', 'public/sw.js']) assert.match(ler(p), /mdi-pwa-v32-8-copiar-colar-quadradinhos/, p);
});
