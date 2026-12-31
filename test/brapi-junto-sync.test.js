// v32.7: chave brapi junto do link/chave da sincronizacao (issue #18).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const ajustes = fs.readFileSync(path.join(root, 'src/components/tabs/AjustesTab.tsx'), 'utf8');
const controls = fs.readFileSync(path.join(root, 'src/components/ui/controls.tsx'), 'utf8');
test('cartao unico, brapi depois da chave secreta', () => {
  assert.match(ajustes, /Sincronização e cotações automáticas/);
  assert.ok(ajustes.indexOf('id="nv-chave"') < ajustes.indexOf('id="br-token"'));
  assert.strictEqual((ajustes.match(/id="br-token"/g) || []).length, 1);
  assert.match(ajustes, /Chave brapi \(cotações automáticas\)/);
});
test('mascarado com olho, copiar e ajuda, nunca logar', () => {
  assert.match(controls, /type=\{show \? 'text' : 'password'\}/);
  assert.match(ajustes, /QuadradinhosCopiarColar rotulo="chave brapi"/);
  assert.doesNotMatch(ajustes, /Copiar acesso/);
  assert.match(ajustes, /Como pegar a chave grátis/);
  assert.match(ajustes, /https:\/\/brapi\.dev/);
  assert.doesNotMatch(ajustes, /console\./);
});
test('salvar aparelho, versao/cache 32.8', () => {
  assert.match(ajustes, /saveBrapiToken\(t\)/);
  assert.match(fs.readFileSync(path.join(root,'src/lib/types.ts'),'utf8'), /APP_VERSION = '32\.8'/);
  for (const sw of ['sw.js','public/sw.js'])
    assert.match(fs.readFileSync(path.join(root,sw),'utf8'), /mdi-pwa-v32-8-copiar-colar-quadradinhos/);
});
