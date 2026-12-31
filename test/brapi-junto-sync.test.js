// v32.6: chave brapi junto do link/chave da sincronizacao (issue #18).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const ajustes = fs.readFileSync(path.join(root, 'src/components/tabs/AjustesTab.tsx'), 'utf8');
const controls = fs.readFileSync(path.join(root, 'src/components/ui/controls.tsx'), 'utf8');

test('cartao unico sincronizacao + cotacoes, brapi depois da chave secreta', () => {
  assert.match(ajustes, /Sincronização e cotações automáticas/);
  assert.ok(ajustes.indexOf('id="nv-chave"') < ajustes.indexOf('id="br-token"'));
  assert.strictEqual((ajustes.match(/id="br-token"/g) || []).length, 1);
  assert.match(ajustes, /Chave brapi \(cotações automáticas\)/);
});

test('campo mascarado com olho (SecretInput nasce password)', () => {
  assert.match(controls, /type=\{show \? 'text' : 'password'\}/);
  assert.match(controls, /autoComplete="off"/);
  assert.match(ajustes, /label="chave brapi"/);
});

test('copiar com aviso, ajuda obter chave, nunca logar', () => {
  assert.match(ajustes, /Copiar chave brapi/);
  assert.match(ajustes, /Copiar acesso \(link \+ chave\)/);
  assert.match(ajustes, /Trate como senha/);
  assert.match(ajustes, /https:\/\/brapi\.dev/);
  assert.match(ajustes, /Como pegar a chave grátis/);
  assert.doesNotMatch(ajustes, /console\./);
});

test('salvar no aparelho e versao/cache 32.6', () => {
  assert.match(ajustes, /saveBrapiToken\(t\)/);
  const types = fs.readFileSync(path.join(root, 'src/lib/types.ts'), 'utf8');
  assert.match(types, /APP_VERSION = '32\.6'/);
  for (const sw of ['sw.js', 'public/sw.js']) {
    assert.match(fs.readFileSync(path.join(root, sw), 'utf8'), /mdi-pwa-v32-6-brapi-junto-sync/);
  }
});
