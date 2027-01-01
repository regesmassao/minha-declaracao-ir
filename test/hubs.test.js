'use strict';
/* Teste de hubs (understand 2026-12-24): os arquivos que tudo aponta.
   Se um hub some/renomeia, o app quebra inteiro — este teste pega antes.
   Ícones PNG não vivem binários no repo: nascem no build a partir de
   scripts/icones-base64.json (scripts/gerar-icones.mjs confere o
   SHA-256 e derruba o build se faltar/errar) — aqui eles contam como
   existentes só se estiverem no payload E no gerador.
   Rodar: node --test test/hubs.test.js (sem dependencia nova) */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.join(__dirname, '..');
const HUBS = ["index.html", "gate.js", "manifest.webmanifest"];
const existe = (p) => fs.existsSync(path.join(raiz, p));

const payloadIcones = existe('scripts/icones-base64.json')
  ? JSON.parse(fs.readFileSync(path.join(raiz, 'scripts/icones-base64.json'), 'utf8'))
  : {};
const geradorIcones = existe('scripts/gerar-icones.mjs')
  ? fs.readFileSync(path.join(raiz, 'scripts/gerar-icones.mjs'), 'utf8')
  : '';

function normalizar(r) {
  return String(r).split('?')[0].split('#')[0]
    .replace(/^\.\//, '')
    .replace(/^\/minha-declaracao-ir\//, '')
    .replace(/^\//, '');
}
function resolveRef(r) {
  const limpo = normalizar(r);
  if (!limpo) return true;
  if (existe(limpo) || existe(path.join('public', limpo))) return true;
  const nome = path.basename(limpo);
  return Boolean(payloadIcones[nome]) && geradorIcones.includes("'" + nome + "'");
}

test('hubs Meu IR: arquivos centrais existem e nao estao vazios', () => {
  for (const h of HUBS) {
    assert.ok(existe(h), 'hub sumiu: ' + h);
    assert.ok(fs.statSync(path.join(raiz, h)).size > 0, 'hub vazio: ' + h);
  }
});

test('hubs: toda referencia local do index.html resolve', () => {
  const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  for (const r of refs) {
    if (/^(https?:|data:|#|mailto:|tel:|shortcuts:)/.test(r)) continue;
    assert.ok(resolveRef(r), 'index aponta pra arquivo que nao existe: ' + r);
  }
});

test('hubs: service worker so cacheia arquivo que existe', () => {
  if (!existe('sw.js')) return;
  const sw = fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8');
  const refs = [...sw.matchAll(/['"](\.?\/?[\w./-]+\.(?:js|css|html|png|svg|webmanifest|json))['"]/g)].map((m) => m[1]);
  for (const r of refs) {
    assert.ok(resolveRef(r), 'sw cacheia arquivo que nao existe: ' + r);
  }
});

test('hubs: icones do manifest existem', () => {
  const nome = HUBS.find((h) => /manifest/.test(h));
  if (!nome) return;
  const man = JSON.parse(fs.readFileSync(path.join(raiz, nome), 'utf8'));
  for (const ic of man.icons || []) {
    if (/^(https?:|data:)/.test(String(ic.src))) continue;
    assert.ok(resolveRef(ic.src), 'icone do manifest nao existe: ' + ic.src);
  }
});
