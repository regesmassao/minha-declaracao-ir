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

test('Ajustes tem Copiar acesso e Copiar token rotulados com aviso', () => {
  const a = ler('src/components/tabs/AjustesTab.tsx');
  assert.match(a, /Copiar acesso/);
  assert.match(a, /aria-label="Copiar acesso da nuvem \(inclui a chave secreta: trate como senha\)"/);
  assert.match(a, /disabled=\{!nvUrl\.trim\(\) \|\| !nvKey\.trim\(\)\}/);
  assert.match(a, /Copiar token/);
  assert.match(a, /Inclui a chave secreta: trate como senha, cole só onde confiar/);
  assert.doesNotMatch(a, /console\./);
});

test('campos seguem SecretInput mascarados; versao 32.7', () => {
  const a = ler('src/components/tabs/AjustesTab.tsx');
  assert.match(a, /<SecretInput\s+id="nv-chave"/);
  assert.match(a, /<SecretInput\s+id="br-token"/);
  assert.equal(JSON.parse(ler('package.json')).version, '32.7.0');
  assert.match(ler('src/lib/types.ts'), /APP_VERSION = '32\.6'/);
  for (const p of ['sw.js', 'public/sw.js']) assert.match(ler(p), /mdi-pwa-v32-7-brapi-junto-sync/, p);
  assert.match(ler('STATUS.md'), /v32\.6/);
  assert.ok(fs.existsSync(path.join(raiz, 'manual-meu-ir-v32.7.md')));
});
