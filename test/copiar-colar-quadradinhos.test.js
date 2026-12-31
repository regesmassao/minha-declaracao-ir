'use strict';
/* v32.8 (#22): quadradinhos copiar/colar por campo, sem botao grande. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.join(__dirname, '..');
const ler = (p) => fs.readFileSync(path.join(raiz, p), 'utf8');

test('componente: dois quadradinhos rotulados, clipboard read/write + fallback', () => {
  const c = ler('src/components/ui/controls.tsx');
  assert.match(c, /export function QuadradinhosCopiarColar/);
  assert.match(c, /aria-label=\{`Copiar \$\{rotulo\}/);
  assert.match(c, /aria-label=\{`Colar no campo \$\{rotulo\}`\}/);
  assert.match(c, /title=\{`Copiar \$\{rotulo\}/);
  assert.match(c, /trate como senha: cole só onde confiar/);
  assert.match(c, /Toque e segure no campo/);
  assert.match(c, /h-\[38px\] w-\[38px\]/);
  assert.doesNotMatch(c, /console\./);
  const lib = ler('src/lib/copiarAcesso.ts');
  assert.match(lib, /navigator\.clipboard\.writeText/);
  assert.match(lib, /navigator\.clipboard\.readText/);
  assert.doesNotMatch(lib, /console\./);
});

test('Ajustes: 3 campos com quadradinhos, sem Copiar acesso/chave brapi', () => {
  const a = ler('src/components/tabs/AjustesTab.tsx');
  for (const r of ['link do script', 'chave secreta', 'chave brapi'])
    assert.ok(a.includes(`QuadradinhosCopiarColar rotulo="${r}"`), r);
  assert.match(a, /rotulo="chave secreta" valor=\{nvKey\} secreto/);
  assert.match(a, /rotulo="chave brapi" valor=\{tokInput\} secreto/);
  assert.doesNotMatch(a, /Copiar acesso|Copiar chave brapi/);
  assert.match(a, /<SecretInput\s+id="nv-chave"/);
  assert.match(a, /<SecretInput\s+id="br-token"/);
});

test('versao 32.8, cache, manual e STATUS', () => {
  assert.equal(JSON.parse(ler('package.json')).version, '32.8.0');
  assert.match(ler('src/lib/types.ts'), /APP_VERSION = '32\.8'/);
  for (const p of ['sw.js', 'public/sw.js'])
    assert.match(ler(p), /mdi-pwa-v32-8-copiar-colar-quadradinhos/, p);
  assert.ok(fs.existsSync(path.join(raiz, 'manual-meu-ir-v32.8.md')));
  assert.match(ler('STATUS.md'), /v32\.8/);
});
