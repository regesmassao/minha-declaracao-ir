'use strict';
/* Chave/token/senha nunca visíveis por padrão (auditoria 2026-12-31):
   type=password, autocomplete off, olho rotulado mostrar/ocultar e
   nenhum console.* logando segredo. Rodar: node --test test/chave-secreta.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.join(__dirname, '..');
const ler = (p) => fs.readFileSync(path.join(raiz, p), 'utf8');

test('SecretInput nasce mascarado, autocomplete off, olho rotulado', () => {
  const c = ler('src/components/ui/controls.tsx');
  assert.match(c, /export function SecretInput/);
  assert.match(c, /useState\(false\)/);
  assert.match(c, /type=\{show \? 'text' : 'password'\}/);
  assert.match(c, /autoComplete="off"/);
  assert.match(c, /aria-pressed=\{show\}/);
  assert.match(c, /aria-label=\{`\$\{show \? 'Ocultar' : 'Mostrar'\} \$\{label\}`\}/);
  assert.match(c, /visibilitychange/);
  assert.doesNotMatch(c, /console\./);
});

test('token brapi e chave da nuvem usam SecretInput rotulado', () => {
  const a = ler('src/components/tabs/AjustesTab.tsx');
  assert.match(a, /<SecretInput\s+id="br-token"\s+label="chave brapi"/);
  assert.match(a, /<SecretInput\s+id="nv-chave"\s+label="chave secreta da nuvem"/);
  assert.doesNotMatch(a, /id="(br-token|nv-chave)"\s+type="text"/);
});

test('senhas da trava (login e nova) mascaradas, autocomplete off, com olho', () => {
  for (const p of ['gate.js', 'public/gate.js']) {
    const g = ler(p);
    for (const id of ['salroSenha', 'salroSenhaNova']) {
      assert.match(g, new RegExp(`<input id="${id}" type="password" autocomplete="off"`), `${p} ${id}`);
      assert.match(g, new RegExp(`id="${id}Toggle"[^>]*aria-controls="${id}"[^>]*aria-pressed="false"`), `${p} ${id}Toggle`);
    }
    assert.match(g, /Mostrar senha/);
    assert.match(g, /Ocultar /);
    assert.match(g, /visibilitychange/);
    assert.doesNotMatch(g, /autocomplete="(current|new)-password"/, p);
  }
  assert.equal(ler('gate.js'), ler('public/gate.js'));
});

test('nenhum console.* em produção (segredo nunca logado)', () => {
  const arquivos = [];
  (function anda(dir) {
    for (const nome of fs.readdirSync(dir)) {
      const p = path.join(dir, nome);
      if (fs.statSync(p).isDirectory()) anda(p);
      else if (/\.(ts|tsx|js)$/.test(nome)) arquivos.push(p);
    }
  })(path.join(raiz, 'src'));
  arquivos.push(path.join(raiz, 'gate.js'), path.join(raiz, 'public/gate.js'));
  for (const p of arquivos) {
    assert.doesNotMatch(fs.readFileSync(p, 'utf8'), /console\.(log|debug|info|warn|error)\s*\(/, path.relative(raiz, p));
  }
});

test('versão 32.8 e cache novos', () => {
  assert.equal(JSON.parse(ler('package.json')).version, '32.8.0');
  assert.match(ler('src/lib/types.ts'), /APP_VERSION = '32\.8'/);
  for (const p of ['sw.js', 'public/sw.js']) assert.match(ler(p), /mdi-pwa-v32-8-copiar-colar-quadradinhos/, p);
});
