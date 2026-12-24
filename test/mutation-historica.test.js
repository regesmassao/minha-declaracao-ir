'use strict';
/* Mutation histórica (2026-12-24): bugs reais já acontecidos viram teste.
   Gate pago (2026-12-24): visitante novo trava; casal com dados neste
   celular entra direto (aviso discreto); conta com o produto liberado
   entra; conta sem o produto / sessão vencida / erro do servidor NÃO
   entra. O gate.js roda de verdade num DOM mínimo (vm), sem rede:
   fetch é stub. Rodar: node --test test/mutation-historica.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const gateCodigo = fs.readFileSync(path.join(raiz, 'gate.js'), 'utf8');
const PRODUTO = 'meu-ir';
const PRECO = 'R$ 74,80';
const URL_COMPRA = 'https://salro.com.br/meu-ir/';
const CHAVE_DADOS = 'mdi-v1';

const AUTO_IDS = new Set(['salroEmailLink', 'salroEmail', 'salroSenha', 'salroSite',
  'salroMsg', 'salroPedirLink', 'salroEntrar', 'salroCriar', 'salroEsqueci',
  'salroReset', 'salroCodigo', 'salroSenhaNova', 'salroRedefinir',
  'salroAvisoEntrar', 'salroAvisoFechar']);

function rodarGate({ storage = {}, fetchResposta = null } = {}) {
  const registro = new Map();
  const autos = new Map();
  const classes = new Set();
  function elemento() {
    return {
      id: '', className: '', innerHTML: '', textContent: '', value: '', hidden: false,
      style: {}, children: [],
      appendChild(filho) { this.children.push(filho); if (filho.id) registro.set(filho.id, filho); return filho; },
      remove() { if (this.id) registro.delete(this.id); },
      focus() {}, setAttribute() {},
    };
  }
  const document = {
    readyState: 'complete',
    head: elemento(), body: elemento(),
    documentElement: {
      classList: {
        add: (c) => classes.add(c), remove: (c) => classes.delete(c),
        contains: (c) => classes.has(c),
      },
    },
    createElement: () => elemento(),
    getElementById(id) {
      if (registro.has(id)) return registro.get(id);
      if (AUTO_IDS.has(id)) {
        if (!autos.has(id)) autos.set(id, elemento());
        return autos.get(id);
      }
      return null;
    },
    addEventListener() {},
  };
  const mapa = new Map(Object.entries(storage));
  const localStorage = {
    getItem: (k) => (mapa.has(k) ? mapa.get(k) : null),
    setItem: (k, v) => mapa.set(k, String(v)),
    removeItem: (k) => mapa.delete(k),
  };
  const sessionStorage = { getItem: () => null, setItem() {} };
  const fetch = async () => {
    if (!fetchResposta) throw new Error('sem rede no teste');
    return { status: fetchResposta.status, json: async () => fetchResposta.body };
  };
  const sandbox = {
    document, localStorage, sessionStorage, fetch, console,
    location: { hash: '', pathname: '/', search: '' },
    history: { replaceState() {} },
  };
  vm.runInNewContext(gateCodigo, sandbox, { filename: 'gate.js' });
  return { classes, registro, mapa, autos };
}
const esperar = () => new Promise((r) => setTimeout(r, 20));
const conta = { 'sm-conta': JSON.stringify({ email: 'a@b.c', token: 'tok' }) };

test('gate: visitante novo (sem dados, sem conta) vê a trava com preço e compra', async () => {
  const g = rodarGate();
  await esperar();
  assert.equal(g.classes.has('salro-travado'), true);
  const trava = g.registro.get('salroTrava');
  assert.ok(trava, 'trava não apareceu');
  assert.match(trava.innerHTML, new RegExp(PRECO.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.ok(trava.innerHTML.includes(URL_COMPRA), 'link de compra errado');
});

test('gate: dado vazio ({}/[]) não conta como casal — trava igual', async () => {
  const g = rodarGate({ storage: { [CHAVE_DADOS]: '{}' } });
  await esperar();
  assert.equal(g.classes.has('salro-travado'), true);
  assert.ok(g.registro.get('salroTrava'));
});

test('gate: casal com dados neste celular entra direto, só aviso discreto', async () => {
  const g = rodarGate({ storage: { [CHAVE_DADOS]: '{"x":1}' } });
  await esperar();
  assert.equal(g.classes.has('salro-travado'), false);
  assert.equal(g.registro.get('salroTrava'), undefined);
  assert.ok(g.registro.get('salroAvisoConta'), 'aviso discreto não apareceu');
});

test('gate: conta com o produto liberado entra (200 + liberados)', async () => {
  const g = rodarGate({ storage: conta, fetchResposta: { status: 200, body: { email: 'a@b.c', liberados: [PRODUTO] } } });
  await esperar();
  assert.equal(g.classes.has('salro-travado'), false);
  assert.equal(g.registro.get('salroTrava'), undefined);
});

test('gate: conta SEM este produto não entra (outro produto liberado não basta)', async () => {
  const g = rodarGate({ storage: conta, fetchResposta: { status: 200, body: { email: 'a@b.c', liberados: ['outro-produto'] } } });
  await esperar();
  assert.equal(g.classes.has('salro-travado'), true);
  assert.match(g.registro.get('salroTrava').innerHTML, /ainda não tem/);
});

test('gate: sessão vencida (401) não entra', async () => {
  const g = rodarGate({ storage: conta, fetchResposta: { status: 401, body: { liberados: [PRODUTO] } } });
  await esperar();
  assert.equal(g.classes.has('salro-travado'), true);
  assert.match(g.registro.get('salroTrava').innerHTML, /sessão venceu/);
});

test('gate: erro do servidor (500) não libera nem com liberados no corpo', async () => {
  const g = rodarGate({ storage: conta, fetchResposta: { status: 500, body: { email: 'a@b.c', liberados: [PRODUTO] } } });
  await esperar();
  assert.equal(g.classes.has('salro-travado'), true);
  assert.match(g.registro.get('salroTrava').innerHTML, /Não deu para conferir/);
});

/* ---- Meu IR: regra inline no monolito index.html ----
   Limite honesto: a regra mora no <script> do index.html (sem app.js).
   Em vez de refatorar o monolito, o teste EXTRAI as funções puras do
   HTML publicado (brace-matching) e as executa — mutante na meta/%/
   falta/preço-médio/ciclo morre aqui, sem tocar produção. */
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
function extrairFuncao(nome) {
  const ini = html.indexOf('function ' + nome + '(');
  assert.ok(ini >= 0, 'função sumiu do index.html: ' + nome);
  let i = html.indexOf('{', ini), profundidade = 0;
  for (let j = i; j < html.length; j++) {
    if (html[j] === '{') profundidade++;
    else if (html[j] === '}' && --profundidade === 0) return html.slice(ini, j + 1);
  }
  throw new Error('chave não fechou: ' + nome);
}
function contextoIR(state, storage = {}) {
  const el = { innerHTML: '' };
  const sandbox = {
    state, console,
    localStorage: { getItem: (k) => (k in storage ? storage[k] : null), setItem() {}, removeItem() {} },
    REB_PADRAO: { aporte: 500, alvos: { acao: 25, fii: 30, etf: 20, tesouro: 25 } },
    b3Itens: [['BBSE3', 'BB Seguridade'], ['MXRF11', 'Maxi Renda']],
    document: { getElementById: () => el },
  };
  sandbox.$ = () => el;
  const nomes = ['fmt', 'pct', 'formatarPorcento', 'metaObjetivo', 'renderMeta2M',
    'computePositions', 'cicloInicioParaFechamento', 'cicloFechamentoParaInicio',
    'ultimoDiaMes', 'cicloDiaFechamento', 'cicloFechamento', 'periodoChaveDe', 'parseNumBR',
    'parseBrapiQuotes', 'rebCfg', 'syncPendente', 'b3Norm', 'buscarB3Local'];
  vm.runInNewContext(nomes.map(extrairFuncao).join('\n'), sandbox);
  return { sandbox, el };
}

test('IR meta: editável pelo usuário — meta dele vale, 2M é só exemplo inicial', () => {
  assert.equal(contextoIR({ metaObjetivo: 500000 }).sandbox.metaObjetivo(), 500000);
  assert.equal(contextoIR({}).sandbox.metaObjetivo(), 2000000);
  assert.equal(contextoIR({ metaObjetivo: 0 }).sandbox.metaObjetivo(), 2000000);
  assert.equal(contextoIR({ metaObjetivo: -10 }).sandbox.metaObjetivo(), 2000000);
  assert.equal(contextoIR({ metaObjetivo: 'abc' }).sandbox.metaObjetivo(), 2000000);
});

test('IR meta: % e falta saem da meta DELE (500 mil), não de 2M fixo', () => {
  const { sandbox, el } = contextoIR({ metaObjetivo: 500000, meta2mAtual: 125000 });
  sandbox.renderMeta2M(0, 0);
  assert.match(el.innerHTML, /25,0%/); // 125k/500k; com 2M fixo seria 6,3%
  assert.match(el.innerHTML, /Faltam/);
  assert.ok(el.innerHTML.includes(sandbox.fmt(375000)), 'falta = 500k-125k');
  assert.ok(!el.innerHTML.includes(sandbox.fmt(1875000)), 'falta de 2M fixo vazou');
});

test('IR meta: atingida não mostra falta negativa; sem valor, sem % inventada', () => {
  const a = contextoIR({ metaObjetivo: 100000, meta2mAtual: 150000 });
  a.sandbox.renderMeta2M(0, 0);
  assert.match(a.el.innerHTML, /Meta atingida/);
  const b = contextoIR({ metaObjetivo: 100000 });
  b.sandbox.renderMeta2M(0, 0);
  assert.match(b.el.innerHTML, /Sem valor digitado, sem barra/);
});

test('IR %: todo zero/ausente é null; ínfimo é <0,1%, nunca 0,0% mentiroso', () => {
  const { sandbox } = contextoIR({});
  assert.equal(sandbox.formatarPorcento(10, 0), null);
  assert.equal(sandbox.formatarPorcento(10, -5), null);
  assert.equal(sandbox.formatarPorcento(1, 100000), '<0,1%');
  assert.equal(sandbox.formatarPorcento(1, 4), '25,0%');
  assert.equal(sandbox.formatarPorcento(0, 4), '0,0%');
});

test('IR preço médio: compra soma taxas; venda reduz pelo PM sem mudá-lo', () => {
  const { sandbox } = contextoIR({});
  const pos = sandbox.computePositions([
    { assetId: 'a', date: '2026-01-01', side: 'compra', qty: 10, price: 10, fees: 10 },
    { assetId: 'a', date: '2026-01-02', side: 'compra', qty: 10, price: 20, fees: 0 },
    { assetId: 'a', date: '2026-01-03', side: 'venda', qty: 5, price: 30, fees: 5 },
  ], null);
  // custo 110+200=310, PM 15,5; venda 5: resultado 5*(30-15,5)-5=67,5; restam 15 a 232,5
  assert.equal(pos.a.qty, 15);
  assert.equal(pos.a.cost, 232.5);
  assert.equal(pos.a.pm, 15.5);
  assert.equal(pos.a.sellResult, 67.5);
});

test('IR ciclo editável: início é dia seguinte ao fechamento, fronteira certa', () => {
  const { sandbox } = contextoIR({});
  assert.equal(sandbox.cicloInicioParaFechamento(25), 26);
  assert.equal(sandbox.cicloInicioParaFechamento(31), 1);
  assert.equal(sandbox.cicloFechamentoParaInicio(26), 25);
  assert.equal(sandbox.cicloFechamentoParaInicio(1), 31);
  assert.equal(sandbox.periodoChaveDe('2026-12-25', 25), '2026-12');
  assert.equal(sandbox.periodoChaveDe('2026-12-26', 25), '2027-01');
  assert.equal(sandbox.periodoChaveDe('2026-02-28', 31), '2026-02'); // mês curto fecha no último dia
  assert.equal(sandbox.periodoChaveDe('2026-12-10', null), '2026-12'); // sem ciclo = calendário
});

test('IR parseNumBR: formato brasileiro não vira outro número', () => {
  const { sandbox } = contextoIR({});
  assert.equal(sandbox.parseNumBR('1.234,56'), 1234.56);
  assert.equal(sandbox.parseNumBR('R$ 47,00'), 47);
  assert.equal(sandbox.parseNumBR(''), 0);
  assert.equal(sandbox.parseNumBR(',5'), 0.5);
});

test('IR fonte: versão 31 exibida e Excel da meta usa a meta do usuário', () => {
  assert.match(html, /versão 31/);
  assert.ok(html.includes('pctX(atualMeta,metaObjX)'), 'Excel % fora da meta dele');
  assert.ok(html.includes('Math.max(0,metaObjX-atualMeta)'), 'Excel falta fora da meta dele');
  assert.ok(html.includes('id="meta-objetivo"'), 'campo de editar a meta sumiu');
});

test('IR brapi: cotação inválida/ausente vira faltante, nunca preço inventado', () => {
  const { sandbox } = contextoIR({});
  const r = sandbox.parseBrapiQuotes({ results: [
    { symbol: 'BBSE3', regularMarketPrice: 35.5, regularMarketTime: 123 },
    { symbol: 'MXRF11', regularMarketPrice: 0 },
  ] }, ['BBSE3', 'MXRF11', 'XXXX3']);
  assert.equal(r.aplicadas.length, 1);
  assert.equal(r.aplicadas[0].price, 35.5);
  assert.deepEqual([...r.faltantes], ['MXRF11', 'XXXX3']);
});

test('IR rebalanceamento: aporte zerado/negativo cai no padrão, dele vale', () => {
  assert.equal(contextoIR({ rebalance: { aporte: 0 } }).sandbox.rebCfg().aporte, 500);
  assert.equal(contextoIR({ rebalance: { aporte: 900 } }).sandbox.rebCfg().aporte, 900);
});

test('IR sync: pendente só com a marca exata; busca B3 exige 2 letras', () => {
  assert.equal(contextoIR({}, { 'mdi-sync-pendente': '1' }).sandbox.syncPendente(), true);
  assert.equal(contextoIR({}, { 'mdi-sync-pendente': '0' }).sandbox.syncPendente(), false);
  assert.equal(contextoIR({}).sandbox.syncPendente(), false);
  const { sandbox } = contextoIR({});
  assert.equal(sandbox.buscarB3Local('b').length, 0);
  assert.equal(sandbox.buscarB3Local('bb')[0][0], 'BBSE3');
});

test('gate: pedir link mágico mostra o aviso do servidor (texto, não objeto)', async () => {
  const g = rodarGate({ fetchResposta: { status: 200, body: { aviso: 'Link enviado, confira o e-mail.' } } });
  await esperar();
  g.autos.get('salroEmailLink').value = 'a@b.c';
  await g.autos.get('salroPedirLink').onclick();
  await esperar();
  assert.equal(g.autos.get('salroMsg').textContent, 'Link enviado, confira o e-mail.');
});
