'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ler = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

test('rodapé centrado padrão Manual: isotipo h-14, frase, versão 14px, ajuda 44px', () => {
  const comp = ler('src/components/SalroMark.tsx');
  const footer = comp.slice(comp.indexOf('export function SalroFooter'));
  assert.match(footer, /text-center/);
  assert.match(footer, /flex flex-col items-center/);
  assert.match(footer, /<SalroIsotipo className="h-14 w-auto" \/>/);
  assert.equal((footer.match(/Valorizando cada momento\./g) || []).length, 1);
  assert.match(footer, /text-sm text-\[#FFFCF5\]\/85/); // versão 14px, contraste alto
  assert.doesNotMatch(footer, /text-xs/);
  assert.match(footer, /href="https:\/\/salro\.com\.br\/faq\/"/);
  assert.match(footer, /min-h-\[44px\]/);
  assert.match(footer, /Ajuda · dúvidas frequentes/);
  assert.doesNotMatch(footer, /#CD9264/); // cobre é acento do Salário, não do Meu IR
  assert.doesNotMatch(footer, /Salro ·/); // isotipo assina sozinho
});

test('frase só no rodapé', () => {
  assert.doesNotMatch(ler('src/components/AppShell.tsx'), /Valorizando cada momento/);
});

test('versão 32.13, cache e manual novos', () => {
  assert.equal(JSON.parse(ler('package.json')).version, '32.13.0');
  assert.match(ler('src/lib/types.ts'), /APP_VERSION = '32\.13'/);
  for (const p of ['sw.js', 'public/sw.js']) assert.match(ler(p), /mdi-pwa-v32-13-aviso-atualizacao/, p);
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'manual-meu-ir-v32.13.md')));
  assert.match(ler('STATUS.md'), /v32\.13/);
});
