const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');const path=require('node:path');
const ler=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('rodapé: isotipo oficial árvore+faísca pinheiro, sozinho, frase só no rodapé',()=>{
  const m=ler('src/components/SalroMark.tsx');
  assert.match(m,/M32 52 V34/); // tronco da árvore oficial
  assert.match(m,/M32 8 l1\.9 4\.3/); // faísca da copa
  assert.match(m,/color="#0B7A55"/); // faísca verde-pinheiro (acento Meu IR)
  assert.doesNotMatch(m,/M16 2\.5C16\.9/); // faísca solta errada removida
  assert.match(m,/Valorizando cada momento\./);
  assert.doesNotMatch(m,/Salro · Meu IR/); // isotipo assina sozinho, sem "Salro" ao lado
  assert.match(m,/Meu IR · versão \{APP_VERSION\}/);
  const shell=ler('src/components/AppShell.tsx');
  assert.doesNotMatch(shell,/Valorizando cada momento/);
});
test('versão 32.13, cache, manual e STATUS',()=>{
  assert.equal(JSON.parse(ler('package.json')).version,'32.13.0');
  assert.match(ler('src/lib/types.ts'),/APP_VERSION = '32\.13'/);
  for(const p of ['sw.js','public/sw.js']) assert.match(ler(p),/mdi-pwa-v32-13-aviso-atualizacao/,p);
  assert.ok(fs.existsSync(path.join(__dirname,'..','manual-meu-ir-v32.13.md')));
  assert.match(ler('STATUS.md'),/v32\.13/);
});
