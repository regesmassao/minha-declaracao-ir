'use strict';
/* Copiar acesso v32.7 (#17): botao copia link+chave com aviso de senha,
   token copiavel, campos seguem mascarados, nada logado.
   Rodar: node --test test/copiar-acesso.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.join(__dirname, '..');
const ler = (p) => fs.readFileSync(path.join(raiz, p), 'utf8');

test('textoAcessoNuvem junta link+chave com aviso, vazio sem os dois', () => {
  const c = ler('src/lib/copiarAcesso.ts');
  assert.match(c, /export function textoAcessoNuvem/);
  assert.match(c, /if \(!u \|\| !k\) return ''/);
  assert.match(c, /trate como senha/);
  assert.match(c, /navigator\.clipboard\.writeText/);
  assert.doesNotMatch(c, /console\./);
});

test('Ajustes sem botao grande: quadradinhos por campo (v32.8)', () => {
  const a = ler('src/components/tabs/AjustesTab.tsx');
  assert.doesNotMatch(a, /Copiar acesso/);
  assert.doesNotMatch(a, /Copiar chave brapi/);
  for (const r of ['link do script', 'chave secreta', 'chave brapi'])
    assert.match(a, new RegExp(`QuadradinhosCopiarColar rotulo="${r}"`));
  assert.match(a, /os quadradinhos ao lado de cada campo copiam e colam só aquele campo/i);
  assert.doesNotMatch(a, /console\./);
});

test('campos seguem SecretInput mascarados; versao 32.8', () => {
  const a = ler('src/components/tabs/AjustesTab.tsx');
  assert.match(a, /<SecretInput\s+id="nv-chave"/);
  assert.match(a, /<SecretInput\s+id="br-token"/);
  assert.equal(JSON.parse(ler('package.json')).version, '32.8.0');
  assert.match(ler('src/lib/types.ts'), /APP_VERSION = '32\.8'/);
  for (const p of ['sw.js', 'public/sw.js']) assert.match(ler(p), /mdi-pwa-v32-8-copiar-colar-quadradinhos/, p);
  assert.match(ler('STATUS.md'), /v32\.8/);
  assert.ok(fs.existsSync(path.join(raiz, 'manual-meu-ir-v32.8.md')));
});
