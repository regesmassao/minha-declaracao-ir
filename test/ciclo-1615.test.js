'use strict';
/* Regressão v32: correção única do ciclo 26→25 para 16→15 (holerite
   fecha dia 15, paga dia 25). Desde a migração React a regra mora em
   src/lib/cycle.ts (aplicarMigracaoCiclo1615, chamada no AppContext
   antes de ler estado/ciclo); o teste extrai a função real do fonte
   TypeScript (removendo só anotações de tipo) e roda com localStorage
   falso — nenhum dado real é tocado.
   Rodar: node --test test/ciclo-1615.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const ler = (p) => fs.readFileSync(path.join(raiz, p), 'utf8');

/* Extrator mínimo de função TS -> JS: brace-matching ignorando
   strings/comentários, parâmetros e variáveis sem anotação de tipo.
   O corpo executado é o do fonte publicado, sem reescrever a regra. */
function fimDoBloco(src, ini, abre, fecha) {
  let prof = 0;
  for (let i = ini; i < src.length; i++) {
    const c = src[i];
    const n = src[i + 1];
    if (c === '/' && n === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && n === '*') { i = src.indexOf('*/', i + 2) + 1; continue; }
    if (c === "'" || c === '"' || c === '`') {
      for (i++; i < src.length; i++) {
        if (src[i] === '\\') i++;
        else if (src[i] === c) break;
      }
      continue;
    }
    if (c === abre) prof++;
    else if (c === fecha && --prof === 0) return i;
  }
  throw new Error('bloco não fechou: ' + abre + fecha);
}
function dividirTopo(src) {
  const partes = [];
  let prof = 0;
  let ini = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if ('([{<'.includes(c)) prof++;
    else if (')]}>'.includes(c)) prof--;
    else if (c === ',' && prof === 0) { partes.push(src.slice(ini, i)); ini = i + 1; }
  }
  partes.push(src.slice(ini));
  return partes;
}
function semTiposParams(params) {
  if (!params.trim()) return '';
  return dividirTopo(params).map((p) => {
    let prof = 0;
    for (let i = 0; i < p.length; i++) {
      const c = p[i];
      if ('([{<'.includes(c)) prof++;
      else if (')]}>'.includes(c)) prof--;
      else if (c === ':' && prof === 0) return p.slice(0, i).replace(/\?\s*$/, '').trim();
      else if (c === '=' && prof === 0) return p.trim();
    }
    return p.trim();
  }).join(', ');
}
function semTiposVariaveis(corpo) {
  let saida = '';
  let resto = corpo;
  for (;;) {
    const m = resto.match(/(^|[;{\n]\s*)(const|let|var)\s+([A-Za-z_$][\w$]*)\s*:/);
    if (!m) return saida + resto;
    const iniTipo = m.index + m[0].length;
    let prof = 0;
    let i = iniTipo;
    for (; i < resto.length; i++) {
      const c = resto[i];
      if ('([{<'.includes(c)) prof++;
      else if (')]}>'.includes(c)) prof--;
      else if (c === '=' && prof === 0 && resto[i + 1] !== '>') break;
    }
    assert.ok(i < resto.length, 'anotação de tipo sem inicializador');
    saida += resto.slice(0, m.index) + m[1] + m[2] + ' ' + m[3] + ' ';
    resto = resto.slice(i);
  }
}
function extrairFuncao(arquivo, nome) {
  const src = ler(arquivo);
  const m = src.match(new RegExp('(?:export\\s+)?function\\s+' + nome + '\\s*\\('));
  assert.ok(m, 'função sumiu de ' + arquivo + ': ' + nome);
  const iniParen = m.index + m[0].lastIndexOf('(');
  const fimParen = fimDoBloco(src, iniParen, '(', ')');
  let pos = fimParen + 1;
  while (/\s/.test(src[pos])) pos++;
  if (src[pos] === ':') { // tipo de retorno
    pos++;
    while (/\s/.test(src[pos])) pos++;
    if (src[pos] === '{') { pos = fimDoBloco(src, pos, '{', '}') + 1; while (/\s/.test(src[pos])) pos++; }
    else { while (src[pos] !== '{') pos++; }
  }
  assert.equal(src[pos], '{', 'corpo não achado: ' + nome);
  const fimCorpo = fimDoBloco(src, pos, '{', '}');
  const params = semTiposParams(src.slice(iniParen + 1, fimParen));
  const corpo = semTiposVariaveis(src.slice(pos, fimCorpo + 1));
  return 'function ' + nome + '(' + params + ') ' + corpo;
}
function extrairConst(arquivo, nome) {
  const src = ler(arquivo);
  const m = src.match(new RegExp('(?:export\\s+)?const\\s+' + nome + '\\b'));
  assert.ok(m, 'constante sumiu de ' + arquivo + ': ' + nome);
  const iniIgual = src.indexOf('=', m.index);
  let prof = 0;
  for (let i = iniIgual + 1; i < src.length; i++) {
    const c = src[i];
    if ('([{'.includes(c)) prof++;
    else if (')]}'.includes(c)) prof--;
    else if (c === ';' && prof === 0) return 'const ' + nome + ' =' + src.slice(iniIgual + 1, i) + ';';
  }
  throw new Error('constante não fecha: ' + nome);
}

const codigo = [
  extrairConst('src/lib/cycle.ts', 'CICLO_INICIO_KEY'),
  extrairConst('src/lib/cycle.ts', 'CICLO_FECH_KEY'),
  extrairConst('src/lib/cycle.ts', 'CICLO_FIX_1615_KEY'),
  extrairFuncao('src/lib/cycle.ts', 'aplicarMigracaoCiclo1615'),
].join('\n');

function rodar(storage) {
  const mapa = new Map(Object.entries(storage));
  const localStorage = {
    getItem: (k) => (mapa.has(k) ? mapa.get(k) : null),
    setItem: (k, v) => mapa.set(k, String(v)),
    removeItem: (k) => mapa.delete(k),
  };
  const sandbox = { localStorage, console };
  vm.runInNewContext(codigo + '\naplicarMigracaoCiclo1615();', sandbox);
  return mapa;
}

test('ciclo 26→25 vira 16→15 uma vez, com flag gravada', () => {
  const m = rodar({ 'mdi-cycleStartDay': '26', 'mdi-cycleCloseDay': '25', 'mdi-v1': '{"x":1}' });
  assert.equal(m.get('mdi-cycleStartDay'), '16');
  assert.equal(m.get('mdi-cycleCloseDay'), '15');
  assert.equal(m.get('mdi-cycleFix1615'), '1');
  assert.equal(m.get('mdi-v1'), '{"x":1}'); // lançamento intacto
});

test('flag impede repetir: quem volta a 26→25 nos Ajustes fica', () => {
  const m = rodar({ 'mdi-cycleStartDay': '26', 'mdi-cycleCloseDay': '25', 'mdi-cycleFix1615': '1' });
  assert.equal(m.get('mdi-cycleStartDay'), '26');
  assert.equal(m.get('mdi-cycleCloseDay'), '25');
});

test('outro ciclo fica intacto (só a flag é gravada)', () => {
  const m = rodar({ 'mdi-cycleStartDay': '1', 'mdi-cycleCloseDay': '31' });
  assert.equal(m.get('mdi-cycleStartDay'), '1');
  assert.equal(m.get('mdi-cycleCloseDay'), '31');
  assert.equal(m.get('mdi-cycleFix1615'), '1');
});

test('sem ciclo salvo continua sem ciclo (mês do calendário)', () => {
  const m = rodar({});
  assert.equal(m.has('mdi-cycleStartDay'), false);
  assert.equal(m.has('mdi-cycleCloseDay'), false);
  assert.equal(m.get('mdi-cycleFix1615'), '1');
});

test('migração roda antes da leitura do estado/ciclo e versão é consistente', () => {
  const ctx = ler('src/context/AppContext.tsx');
  const migracao = ctx.indexOf('aplicarMigracaoCiclo1615();');
  assert.ok(migracao >= 0, 'migração não é chamada no AppContext');
  assert.ok(migracao < ctx.indexOf('loadState()'), 'migração depois de ler o estado');
  assert.ok(migracao < ctx.indexOf('cicloFechamento()'), 'migração depois de ler o ciclo');
  const versao = ler('src/lib/types.ts').match(/APP_VERSION = '([\d.]+)'/)[1];
  assert.equal(JSON.parse(ler('package.json')).version, versao + '.0');
  assert.equal(JSON.parse(ler('versao.json')).versao, versao);
  assert.equal(JSON.parse(ler('public/versao.json')).versao, versao);
  const cache = 'mdi-pwa-v' + versao.replace('.', '-') + '-';
  assert.ok(ler('sw.js').includes(cache), 'cache raiz fora da versão ' + versao);
  assert.ok(ler('public/sw.js').includes(cache), 'cache public fora da versão ' + versao);
});
