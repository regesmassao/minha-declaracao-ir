'use strict';
/* Regressão v32: correção única do ciclo 26→25 para 16→15 (holerite
   fecha dia 15, paga dia 25). Extrai a migração do index.html publicado
   e roda com localStorage falso — nenhum dado real é tocado.
   Rodar: node --test test/ciclo-1615.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');

function migracao() {
  const ini = html.indexOf('(function(){try{\n  if(localStorage.getItem("mdi-cycleFix1615"))');
  assert.ok(ini >= 0, 'migração mdi-cycleFix1615 sumiu do index.html');
  const fim = html.indexOf('}})();', ini);
  assert.ok(fim > ini, 'migração não fecha');
  return html.slice(ini, fim + 5);
}
function rodar(storage) {
  const mapa = new Map(Object.entries(storage));
  const localStorage = {
    getItem: (k) => (mapa.has(k) ? mapa.get(k) : null),
    setItem: (k, v) => mapa.set(k, String(v)),
    removeItem: (k) => mapa.delete(k),
  };
  new Function('localStorage', 'CICLO_INICIO_KEY', 'CICLO_FECH_KEY', migracao())(
    localStorage, 'mdi-cycleStartDay', 'mdi-cycleCloseDay');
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

test('migração roda antes da leitura do ciclo e versão é 32', () => {
  assert.ok(html.indexOf('mdi-cycleFix1615') < html.indexOf('function cicloFechamento()'));
  assert.match(html, /Meu IR · versão 32/);
  assert.doesNotMatch(html, /versão 31/);
  assert.match(sw, /mdi-pwa-v32-ciclo1615/);
});
