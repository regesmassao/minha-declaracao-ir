'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ler = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

test('isotipo oficial no rodapé: S-árvore, sem faísca genérica', () => {
  const mark = ler('src/lib/brand-mark.ts');
  assert.match(mark, /Isotipo oficial Salro \(S-árvore/);
  assert.match(mark, /#FFFCF5/);
  assert.match(mark, /#0B7A55/);
  assert.match(mark, /data:image\/png;base64,/);
  const comp = ler('src/components/SalroMark.tsx');
  assert.match(comp, /MARK_LIGHT/);
  assert.doesNotMatch(comp, /M16 2\.5C16\.9/);
  assert.doesNotMatch(comp, /✦|<svg/);
  assert.doesNotMatch(comp, /árvore luminosa|M32 52 V34/);
  const footer = comp.slice(comp.indexOf('export function SalroFooter'));
  assert.match(footer, /<SalroIsotipo className="h-14 w-auto" \/>/);
  assert.match(footer, /Valorizando cada momento\./);
  assert.doesNotMatch(footer, /Salro ·/);
});

test('versão 32.13, cache e manual novos', () => {
  assert.equal(JSON.parse(ler('package.json')).version, '32.13.0');
  assert.match(ler('src/lib/types.ts'), /APP_VERSION = '32\.13'/);
  for (const p of ['sw.js', 'public/sw.js']) assert.match(ler(p), /mdi-pwa-v32-13-aviso-atualizacao/, p);
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'manual-meu-ir-v32.13.md')));
});
