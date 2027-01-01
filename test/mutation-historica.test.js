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

/* ---- Meu IR: regras de dinheiro em src/lib/ (React/TypeScript) ----
   Limite honesto: as regras puras moram em src/lib/*.ts, sem build no
   teste. O teste EXTRAI as funções reais do fonte (removendo só
   anotações de tipo) e as executa — mutante na meta/%/falta/preço-
   médio/ciclo morre aqui, sem tocar produção. A parte de tela (card
   da meta na CarteiraTab) é amarrada por asserção da fórmula exata
   que liga a tela às funções testadas. */
const ler = (p) => fs.readFileSync(path.join(raiz, p), 'utf8');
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
const FUNCOES_IR = [
  ['src/lib/format.ts', 'fmt'], ['src/lib/format.ts', 'pct'],
  ['src/lib/format.ts', 'formatarPorcento'], ['src/lib/format.ts', 'parseNumBR'],
  ['src/lib/format.ts', 'b3Norm'],
  ['src/lib/calculations.ts', 'metaObjetivo'],
  ['src/lib/calculations.ts', 'computePositions'],
  ['src/lib/calculations.ts', 'rebCfg'],
  ['src/lib/cycle.ts', 'cicloInicioParaFechamento'],
  ['src/lib/cycle.ts', 'cicloFechamentoParaInicio'],
  ['src/lib/cycle.ts', 'ultimoDiaMes'], ['src/lib/cycle.ts', 'cicloDiaFechamento'],
  ['src/lib/cycle.ts', 'cicloFechamento'], ['src/lib/cycle.ts', 'periodoChaveDe'],
  ['src/lib/brapi.ts', 'parseBrapiQuotes'], ['src/lib/brapi.ts', 'buscarB3Local'],
  ['src/lib/storage.ts', 'syncPendente'],
];
const CODIGO_IR = [
  extrairConst('src/lib/types.ts', 'REB_PADRAO'),
  extrairConst('src/lib/cycle.ts', 'CICLO_FECH_KEY'),
  extrairConst('src/lib/storage.ts', 'SYNC_PENDENTE_KEY'),
  ...FUNCOES_IR.map(([arquivo, nome]) => extrairFuncao(arquivo, nome)),
].join('\n');
function contextoIR(storage = {}) {
  const sandbox = {
    console,
    localStorage: { getItem: (k) => (k in storage ? storage[k] : null), setItem() {}, removeItem() {} },
  };
  vm.runInNewContext(CODIGO_IR, sandbox);
  return sandbox;
}

test('IR meta: editável pelo usuário — meta dele vale, 2M é só exemplo inicial', () => {
  const s = contextoIR();
  assert.equal(s.metaObjetivo({ metaObjetivo: 500000 }), 500000);
  assert.equal(s.metaObjetivo({}), 2000000);
  assert.equal(s.metaObjetivo({ metaObjetivo: 0 }), 2000000);
  assert.equal(s.metaObjetivo({ metaObjetivo: -10 }), 2000000);
  assert.equal(s.metaObjetivo({ metaObjetivo: 'abc' }), 2000000);
});

test('IR meta: % e falta saem da meta DELE (500 mil), não de 2M fixo', () => {
  const s = contextoIR();
  const state = { metaObjetivo: 500000, meta2mAtual: 125000 };
  const metaObj = s.metaObjetivo(state);
  const atualSalvo = Number(state.meta2mAtual);
  assert.equal(s.formatarPorcento(atualSalvo, metaObj), '25,0%'); // 125k/500k; com 2M fixo seria 6,3%
  const faltaMeta = Math.max(0, metaObj - atualSalvo);
  assert.equal(s.fmt(faltaMeta), s.fmt(375000)); // falta = 500k-125k
  assert.notEqual(s.fmt(faltaMeta), s.fmt(1875000)); // falta de 2M fixo não vaza
  const carteira = ler('src/components/tabs/CarteiraTab.tsx');
  assert.ok(carteira.includes('const metaObj = metaObjetivo(state);'), 'tela fora da meta dele');
  assert.ok(carteira.includes('const faltaMeta = temAtual ? Math.max(0, metaObj - atualSalvo) : 0;'), 'falta da tela fora da meta dele');
  assert.ok(carteira.includes('formatarPorcento(atualSalvo, metaObj)'), '% da tela fora da meta dele');
  assert.match(carteira, /Faltam/);
});

test('IR meta: atingida não mostra falta negativa; sem valor, sem % inventada', () => {
  const s = contextoIR();
  const metaObj = s.metaObjetivo({ metaObjetivo: 100000 });
  assert.equal(Math.max(0, metaObj - 150000), 0);
  const carteira = ler('src/components/tabs/CarteiraTab.tsx');
  assert.ok(carteira.includes('faltaMeta > 0'), 'tela mostra falta mesmo atingida');
  assert.match(carteira, /Meta atingida/);
  assert.ok(carteira.includes('const temAtual = atualSalvo !== null'), 'sem valor vira % inventada');
  assert.match(carteira, /Sem valor digitado, sem barra/);
});

test('IR %: todo zero/ausente é null; ínfimo é <0,1%, nunca 0,0% mentiroso', () => {
  const s = contextoIR();
  assert.equal(s.formatarPorcento(10, 0), null);
  assert.equal(s.formatarPorcento(10, -5), null);
  assert.equal(s.formatarPorcento(1, 100000), '<0,1%');
  assert.equal(s.formatarPorcento(1, 4), '25,0%');
  assert.equal(s.formatarPorcento(0, 4), '0,0%');
});

test('IR preço médio: compra soma taxas; venda reduz pelo PM sem mudá-lo', () => {
  const s = contextoIR();
  const pos = s.computePositions([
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
  const s = contextoIR();
  assert.equal(s.cicloInicioParaFechamento(25), 26);
  assert.equal(s.cicloInicioParaFechamento(31), 1);
  assert.equal(s.cicloFechamentoParaInicio(26), 25);
  assert.equal(s.cicloFechamentoParaInicio(1), 31);
  assert.equal(s.periodoChaveDe('2026-12-25', 25), '2026-12');
  assert.equal(s.periodoChaveDe('2026-12-26', 25), '2027-01');
  assert.equal(s.periodoChaveDe('2026-02-28', 31), '2026-02'); // mês curto fecha no último dia
  assert.equal(s.periodoChaveDe('2026-12-10', null), '2026-12'); // sem ciclo = calendário
});

test('IR parseNumBR: formato brasileiro não vira outro número', () => {
  const s = contextoIR();
  assert.equal(s.parseNumBR('1.234,56'), 1234.56);
  assert.equal(s.parseNumBR('R$ 47,00'), 47);
  assert.equal(s.parseNumBR(''), 0);
  assert.equal(s.parseNumBR(',5'), 0.5);
});

test('IR fonte: versão 32 exibida e Excel da meta usa a meta do usuário', () => {
  assert.match(ler('src/lib/types.ts'), /APP_VERSION = '32\./);
  assert.ok(ler('src/components/SalroMark.tsx').includes('Meu IR · versão {APP_VERSION}'), 'versão sumiu do rodapé');
  const excel = ler('src/lib/excel.ts');
  assert.ok(excel.includes('const metaObjX = metaObjetivo(state);'), 'Excel fora da meta dele');
  assert.ok(excel.includes('pctX(atualMeta, metaObjX)'), 'Excel % fora da meta dele');
  assert.ok(excel.includes('Math.max(0, metaObjX - atualMeta)'), 'Excel falta fora da meta dele');
  assert.ok(ler('src/components/tabs/CarteiraTab.tsx').includes('id="meta-objetivo"'), 'campo de editar a meta sumiu');
});

test('IR brapi: cotação inválida/ausente vira faltante, nunca preço inventado', () => {
  const s = contextoIR();
  const r = s.parseBrapiQuotes({ results: [
    { symbol: 'BBSE3', regularMarketPrice: 35.5, regularMarketTime: 123 },
    { symbol: 'MXRF11', regularMarketPrice: 0 },
  ] }, ['BBSE3', 'MXRF11', 'XXXX3']);
  assert.equal(r.aplicadas.length, 1);
  assert.equal(r.aplicadas[0].price, 35.5);
  assert.deepEqual([...r.faltantes], ['MXRF11', 'XXXX3']);
});

test('IR rebalanceamento: aporte zerado/negativo cai no padrão, dele vale', () => {
  const s = contextoIR();
  assert.equal(s.rebCfg({ rebalance: { aporte: 0 } }).aporte, 500);
  assert.equal(s.rebCfg({ rebalance: { aporte: -50 } }).aporte, 500);
  assert.equal(s.rebCfg({ rebalance: { aporte: 900 } }).aporte, 900);
});

test('IR sync: pendente só com a marca exata; busca B3 exige 2 letras', () => {
  assert.equal(contextoIR({ 'mdi-sync-pendente': '1' }).syncPendente(), true);
  assert.equal(contextoIR({ 'mdi-sync-pendente': '0' }).syncPendente(), false);
  assert.equal(contextoIR().syncPendente(), false);
  const s = contextoIR();
  const itens = [
    { ticker: 'BBSE3', name: 'BB Seguridade', type: 'acao' },
    { ticker: 'MXRF11', name: 'Maxi Renda', type: 'fii' },
  ];
  assert.equal(s.buscarB3Local(itens, 'b').length, 0);
  assert.equal(s.buscarB3Local(itens, 'bb')[0].ticker, 'BBSE3');
});

test('gate: pedir link mágico mostra o aviso do servidor (texto, não objeto)', async () => {
  const g = rodarGate({ fetchResposta: { status: 200, body: { aviso: 'Link enviado, confira o e-mail.' } } });
  await esperar();
  g.autos.get('salroEmailLink').value = 'a@b.c';
  await g.autos.get('salroPedirLink').onclick();
  await esperar();
  assert.equal(g.autos.get('salroMsg').textContent, 'Link enviado, confira o e-mail.');
});
