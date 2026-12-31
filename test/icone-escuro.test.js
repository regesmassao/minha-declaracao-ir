'use strict';
/* Ícone escuro papel claro v32.1 (aprovado 2026-12-31, #7): fundo
   #090E1C, isotipo papel claro #FFF8EC, faísca Meu IR Verde Pinheiro
   #0B7A55. Os PNGs vivem como payload base64
   (scripts/icones-base64.json) e nascem no build
   (scripts/gerar-icones.mjs, com SHA-256 conferido) porque o conector
   GitHub só sobe texto UTF-8 — rota comprovada no Manual v1.17.5 e na
   Central v3.3.5. Este teste garante payload, tamanhos, SHA-256,
   referências e que o gerador escreve os bytes exatos.
   Rodar: node --test test/icone-escuro.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const raiz = path.join(__dirname, '..');
const ler = (p) => fs.readFileSync(path.join(raiz, p), 'utf8');
const payload = JSON.parse(ler('scripts/icones-base64.json'));
const TAMANHOS = {
  'icon-180.png': 180, 'icon-192.png': 192, 'icon-512.png': 512,
  'icon-512-maskable.png': 512,
};
const SHA256 = {
  'icon-180.png': '569ae40133b9c26023455c0555d761d1031bab269c4940314af88d9434ac0245',
  'icon-192.png': '8709ec08c151c3e001fd254ced23ecd8dd8b81ff8ef1142852a9f5efb3cb5b3e',
  'icon-512.png': 'eca6490e18b460fd5c7ab56e5853e47d83ae38942a60d74152ce2b1c833a119b',
  'icon-512-maskable.png': '03d242983bc196e922faf746cb39ee2eee1841e6dfb637ffcb837a81a8ccc32f',
};

test('payloads decodificam para PNG nos tamanhos e SHA-256 certos', () => {
  assert.deepEqual(Object.keys(payload).sort(), Object.keys(TAMANHOS).sort());
  for (const [nome, lado] of Object.entries(TAMANHOS)) {
    const b = Buffer.from(payload[nome], 'base64');
    assert.equal(b.subarray(1, 4).toString('ascii'), 'PNG', `${nome} não é PNG`);
    assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [lado, lado], nome);
    assert.equal(crypto.createHash('sha256').update(b).digest('hex'), SHA256[nome], nome);
  }
});

test('gerador escreve os PNGs byte a byte no destino', () => {
  const destino = fs.mkdtempSync(path.join(os.tmpdir(), 'icones-meu-ir-'));
  execFileSync(process.execPath, [path.join(raiz, 'scripts/gerar-icones.mjs'), destino]);
  for (const nome of Object.keys(TAMANHOS)) {
    const escrito = fs.readFileSync(path.join(destino, nome));
    assert.ok(escrito.equals(Buffer.from(payload[nome], 'base64')), nome);
    assert.equal(crypto.createHash('sha256').update(escrito).digest('hex'), SHA256[nome], nome);
  }
});

test('build roda o gerador depois do vite', () => {
  const pkg = JSON.parse(ler('package.json'));
  assert.equal(pkg.scripts.build, 'vite build && node scripts/gerar-icones.mjs dist');
});

test('manifest (public e raiz iguais) declara any + maskable escuros', () => {
  const pub = ler('public/manifest.webmanifest');
  assert.equal(pub, ler('manifest.webmanifest'));
  const m = JSON.parse(pub);
  assert.equal(m.background_color, '#090E1C');
  assert.equal(m.theme_color, '#090E1C');
  const chaves = m.icons.map((i) => `${i.purpose}:${i.sizes}:${i.src}`);
  for (const c of ['any:192x192:/minha-declaracao-ir/icon-192.png', 'any:512x512:/minha-declaracao-ir/icon-512.png',
    'maskable:512x512:/minha-declaracao-ir/icon-512-maskable.png']) {
    assert.ok(chaves.includes(c), `manifest sem ${c}`);
  }
  for (const i of m.icons) {
    assert.ok(payload[i.src.split('/').pop()], `manifest aponta para ${i.src} sem payload no build`);
  }
});

test('index aponta apple-touch 180, favicon e tema escuros', () => {
  const html = ler('index.html');
  assert.match(html, /apple-touch-icon" href="\.\/icon-180\.png" sizes="180x180"/);
  assert.match(html, /rel="icon" type="image\/png" sizes="192x192" href="\.\/icon-192\.png"/);
  assert.match(html, /name="theme-color" content="#090E1C"/);
});

test('cache do service worker subiu e lista os ícones novos (raiz e public)', () => {
  for (const p of ['public/sw.js', 'sw.js']) {
    assert.match(ler(p), /mdi-pwa-v32-8-copiar-colar-quadradinhos/, p);
    for (const nome of Object.keys(TAMANHOS)) {
      assert.ok(ler(p).includes(`./${nome}`), `${p} sem ${nome}`);
    }
  }
});

test('versão 32.8 consistente (package e APP_VERSION)', () => {
  assert.equal(JSON.parse(ler('package.json')).version, '32.8.0');
  assert.match(ler('src/lib/types.ts'), /APP_VERSION = '32\.8'/);
});

test('icon.svg (public e raiz iguais) embute o mesmo PNG 192 do payload', () => {
  const svg = ler('public/icon.svg');
  assert.equal(svg, ler('icon.svg'));
  assert.ok(svg.includes(`data:image/png;base64,${payload['icon-192.png']}`));
});

test('rota temporária antiga removida (sem tools/ nem workflow de uso único)', () => {
  assert.ok(!fs.existsSync(path.join(raiz, 'tools/icone-escuro-v321')));
  assert.ok(!fs.existsSync(path.join(raiz, '.github/workflows/icone-escuro-v321.yml')));
});

test('manifest start_url/scope absolutos (atalho iOS nao cai em assets/ 404)', () => {
  const m = JSON.parse(ler('public/manifest.webmanifest'));
  assert.equal(m.start_url, '/minha-declaracao-ir/');
  assert.equal(m.scope, '/minha-declaracao-ir/');
  for (const i of m.icons) assert.ok(i.src.startsWith('/minha-declaracao-ir/icon-'), i.src);
});
