import { periodoChaveAtual, periodoChaveDe, periodoIntervalo, periodoIntervaloDeChave } from './cycle';
import { mesRotulo, num } from './format';
import {
  ASSET_TYPES,
  CORES_CLASSE,
  REB_MOTIVO,
  REB_MULT,
  REB_PADRAO,
  type AppState,
  type Asset,
  type AssetType,
  type IrMensalRow,
  type Operation,
  type Position,
  type PositionRow,
  type Proceed,
  type RebalanceConfig,
  type RebalanceResult,
  type RebalanceSuggestion,
} from './types';

export function assetById(assets: Asset[], id: string): Asset | undefined {
  return assets.find((a) => a.id === id);
}

export function metaObjetivo(state: AppState): number {
  const v = Number(state.metaObjetivo);
  return isFinite(v) && v > 0 ? v : 2000000;
}

export function rebCfg(state: AppState): RebalanceConfig {
  const r = state.rebalance;
  const a = r?.alvos;
  return {
    aporte: r && Number(r.aporte) > 0 ? Number(r.aporte) : REB_PADRAO.aporte,
    alvos: {
      acao: a?.acao != null ? Number(a.acao) : REB_PADRAO.alvos.acao,
      fii: a?.fii != null ? Number(a.fii) : REB_PADRAO.alvos.fii,
      etf: a?.etf != null ? Number(a.etf) : REB_PADRAO.alvos.etf,
      tesouro: a?.tesouro != null ? Number(a.tesouro) : REB_PADRAO.alvos.tesouro,
    },
  };
}

export function computePositions(ops: Operation[], upto: string | null): Record<string, Position> {
  const pos: Record<string, Position> = {};
  const sorted = ops
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  for (const op of sorted) {
    if (upto && op.date > upto) continue;
    if (!pos[op.assetId]) {
      pos[op.assetId] = { qty: 0, cost: 0, pm: 0, sellResult: 0, soldQty: 0 };
    }
    const p = pos[op.assetId];
    const q = Number(op.qty) || 0;
    const pr = Number(op.price) || 0;
    const f = Number(op.fees) || 0;
    if (op.side === 'compra') {
      p.cost += q * pr + f;
      p.qty += q;
    } else {
      const res = q * (pr - p.pm) - f;
      p.sellResult += res;
      p.soldQty += q;
      p.cost -= q * p.pm;
      p.qty -= q;
      if (p.qty < 1e-9) {
        p.qty = 0;
        p.cost = 0;
      }
    }
    p.pm = p.qty > 0 ? p.cost / p.qty : 0;
  }
  return pos;
}

export function proceedsByAsset(list: Proceed[]): Record<string, number> {
  const m: Record<string, number> = {};
  for (const p of list) {
    m[p.assetId] = (m[p.assetId] || 0) + (Number(p.value) || 0);
  }
  return m;
}

export function patrimonioMercado(state: AppState): number {
  const pos = computePositions(state.operations, null);
  let tot = 0;
  for (const id of Object.keys(pos)) {
    if (!(pos[id].qty > 0)) continue;
    const a = assetById(state.assets, id);
    if (!a) continue;
    const q = state.quotes[id];
    tot += q
      ? a.type === 'tesouro'
        ? Number(q.value) || 0
        : pos[id].qty * (Number(q.value) || 0)
      : pos[id].cost;
  }
  return tot;
}

export function mercadoTotalComCotacao(state: AppState): number | null {
  const pos = computePositions(state.operations, null);
  let tot = 0;
  let tem = false;
  for (const id of Object.keys(pos)) {
    const a = assetById(state.assets, id);
    const p = pos[id];
    if (!a || !(p.qty > 0)) continue;
    const q = state.quotes[id];
    if (q && (Number(q.value) || 0) > 0) {
      tem = true;
      tot += a.type === 'tesouro' ? Number(q.value) || 0 : p.qty * (Number(q.value) || 0);
    } else {
      tot += p.cost;
    }
  }
  return tem ? tot : null;
}

export function buildPositionSummary(state: AppState): {
  pos: Record<string, Position>;
  ids: string[];
  dadosPos: PositionRow[];
  totalCusto: number;
  totMerc: number;
  semCot: number;
  difM: number;
  difMPct: number;
  porTipoCusto: Record<AssetType, number>;
  qtdTipo: Record<AssetType, number>;
  pbA: Record<string, number>;
  pv12map: Record<string, number>;
} {
  const pos = computePositions(state.operations, null);
  const pbA = proceedsByAsset(state.proceeds);
  const corte12 = new Date();
  corte12.setMonth(corte12.getMonth() - 12);
  const corte12S = corte12.toISOString().slice(0, 10);
  const pv12map = proceedsByAsset(state.proceeds.filter((p) => p.date > corte12S));

  const ids = Object.keys(pos).filter((id) => pos[id].qty > 0 && !!assetById(state.assets, id));
  const totalCusto = ids.reduce((s, id) => s + pos[id].cost, 0);

  let totMerc = 0;
  let semCot = 0;
  const porTipoCusto: Record<AssetType, number> = { acao: 0, fii: 0, etf: 0, tesouro: 0 };
  const qtdTipo: Record<AssetType, number> = { acao: 0, fii: 0, etf: 0, tesouro: 0 };

  const dadosPos: PositionRow[] = ids.map((id) => {
    const asset = assetById(state.assets, id)!;
    const p = pos[id];
    const q = state.quotes[id];
    porTipoCusto[asset.type] += p.cost;
    qtdTipo[asset.type] += 1;

    let merc: number | null = null;
    let dif: number | null = null;
    if (q) {
      merc = asset.type === 'tesouro' ? Number(q.value) || 0 : p.qty * (Number(q.value) || 0);
      dif = merc - p.cost;
      totMerc += merc;
    } else {
      totMerc += p.cost;
      semCot += 1;
    }

    const valor = merc !== null ? merc : p.cost;
    return {
      id,
      ticker: asset.ticker,
      asset,
      pos: p,
      quote: q,
      merc,
      dif,
      difPct: dif !== null && p.cost ? (dif / p.cost) * 100 : 0,
      valor,
      pctCarteira: 0,
      cor: CORES_CLASSE[asset.type] || '#4E7CA6',
    };
  });

  const totValor = dadosPos.reduce((s, d) => s + d.valor, 0);
  for (const d of dadosPos) {
    d.pctCarteira = totValor ? (d.valor / totValor) * 100 : 0;
  }
  dadosPos.sort((a, b) => b.valor - a.valor);

  const difM = totMerc - totalCusto;
  const difMPct = totalCusto ? (difM / totalCusto) * 100 : 0;

  return {
    pos,
    ids,
    dadosPos,
    totalCusto,
    totMerc,
    semCot,
    difM,
    difMPct,
    porTipoCusto,
    qtdTipo,
    pbA,
    pv12map,
  };
}

export function serieProv12(
  state: AppState,
  fechamento?: number | null,
): Array<{ k: string; v: number; rot: string; intervalo: string; hist: boolean }> {
  const formal: Record<string, number> = {};
  for (const p of state.proceeds) {
    const m = periodoChaveDe(p.date, fechamento);
    formal[m] = (formal[m] || 0) + (Number(p.value) || 0);
  }
  const hist = state.histProventos || {};
  const meses: Array<{ k: string; v: number; rot: string; intervalo: string; hist: boolean }> = [];
  const chaveAtual = periodoChaveAtual(fechamento);
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Number(chaveAtual.slice(0, 4)), Number(chaveAtual.slice(5, 7)) - 1 - i, 1);
    const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    const v = hist[k] != null ? hist[k] : formal[k] || 0;
    meses.push({
      k,
      v,
      rot: mesRotulo(k),
      intervalo: periodoIntervaloDeChave(k, fechamento),
      hist: hist[k] != null,
    });
  }
  return meses;
}

export function buildEvolutionSeries(
  state: AppState,
  fechamento?: number | null,
): Array<{ mes: string; custo: number; aportes: number; mercado: number | null }> {
  if (!state.operations.length) return [];
  const ops = state.operations.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
  const ini = periodoChaveDe(ops[0].date, fechamento);
  const fimMes = periodoChaveAtual(fechamento);
  const meses: string[] = [];
  const c = new Date(ini.slice(0, 4) + '-' + ini.slice(5, 7) + '-01T12:00:00');
  while (true) {
    const ch = c.getFullYear() + '-' + String(c.getMonth() + 1).padStart(2, '0');
    meses.push(ch);
    if (ch === fimMes || meses.length >= 48) break;
    c.setMonth(c.getMonth() + 1);
  }
  const snaps: Record<string, number> = {};
  for (const sn of state.snapshots || []) snaps[sn.mes] = sn.mercado;

  return meses.map((ch) => {
    const fimS = periodoIntervalo(Number(ch.slice(0, 4)), Number(ch.slice(5, 7)) - 1, fechamento).fim;
    const pp = computePositions(state.operations, fimS);
    const custo = Object.keys(pp).reduce((t, id) => t + pp[id].cost, 0);
    const aportes = state.operations
      .filter((o) => o.date <= fimS)
      .reduce((t, o) => {
        const v = (Number(o.qty) || 0) * (Number(o.price) || 0) + (o.side === 'compra' ? Number(o.fees) || 0 : 0);
        return t + (o.side === 'compra' ? v : -((Number(o.qty) || 0) * (Number(o.price) || 0)));
      }, 0);
    return {
      mes: ch,
      custo,
      aportes,
      mercado: snaps[ch] != null ? snaps[ch] : null,
    };
  });
}

export function irMensalCalc(ops: Operation[], assets: Asset[]): IrMensalRow[] {
  const tipoMap = new Map<string, AssetType>();
  for (const a of assets) tipoMap.set(a.id, a.type);

  const ordenadas = ops
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const pos: Record<string, { qty: number; cost: number; pm: number }> = {};
  const meses: Record<
    string,
    { vAcao: number; rAcao: number; vEtf: number; rEtf: number; vFii: number; rFii: number }
  > = {};
  const ordem: string[] = [];

  for (const op of ordenadas) {
    const tp = tipoMap.get(op.assetId);
    if (!tp) continue;
    if (!pos[op.assetId]) pos[op.assetId] = { qty: 0, cost: 0, pm: 0 };
    const p = pos[op.assetId];
    const q = Number(op.qty) || 0;
    const pr = Number(op.price) || 0;
    const f = Number(op.fees) || 0;
    if (op.side === 'compra') {
      p.cost += q * pr + f;
      p.qty += q;
      p.pm = p.qty > 0 ? p.cost / p.qty : 0;
    } else {
      const res = q * (pr - p.pm) - f;
      const total = q * pr;
      const mk = op.date.slice(0, 7);
      if (!meses[mk]) {
        meses[mk] = { vAcao: 0, rAcao: 0, vEtf: 0, rEtf: 0, vFii: 0, rFii: 0 };
        ordem.push(mk);
      }
      const mm = meses[mk];
      if (tp === 'acao') {
        mm.vAcao += total;
        mm.rAcao += res;
      } else if (tp === 'etf') {
        mm.vEtf += total;
        mm.rEtf += res;
      } else if (tp === 'fii') {
        mm.vFii += total;
        mm.rFii += res;
      }
      p.cost -= q * p.pm;
      p.qty -= q;
      if (p.qty < 1e-9) {
        p.qty = 0;
        p.cost = 0;
      }
      p.pm = p.qty > 0 ? p.cost / p.qty : 0;
    }
  }

  let carryRV = 0;
  let carryFII = 0;
  const saida: IrMensalRow[] = [];
  for (const mk of ordem.sort()) {
    const mm = meses[mk];
    const isentoAcao = mm.vAcao > 0 && mm.vAcao <= 20000;
    const ganhoAcao = isentoAcao ? (mm.rAcao > 0 ? 0 : mm.rAcao) : mm.rAcao;
    const baseRV = ganhoAcao + mm.rEtf - carryRV;
    let impRV = 0;
    if (baseRV > 0) {
      impRV = baseRV * 0.15;
      carryRV = 0;
    } else {
      carryRV = -baseRV;
    }
    const baseFII = mm.rFii - carryFII;
    let impFII = 0;
    if (baseFII > 0) {
      impFII = baseFII * 0.2;
      carryFII = 0;
    } else {
      carryFII = -baseFII;
    }
    saida.push({
      mes: mk,
      ...mm,
      isentoAcao,
      impRV,
      impFII,
      darf: impRV + impFII,
      carryRV,
      carryFII,
    });
  }
  return saida;
}

export function discAuto(a: Asset, p: Position): string {
  if (a.disc) return a.disc;
  const base: Record<AssetType, string> = {
    acao: 'ações',
    fii: 'cotas de fundo de investimento imobiliário',
    etf: 'cotas de ETF',
    tesouro: 'título público federal',
  };
  return `${num(p.qty)} ${base[a.type]} — ${a.ticker}${a.cnpj ? ' — CNPJ ' + a.cnpj : ''}`;
}

export function calcularRebalanceamento(
  state: AppState,
  cfg: RebalanceConfig,
): RebalanceResult | null {
  const somaAlvo = cfg.alvos.acao + cfg.alvos.fii + cfg.alvos.etf + cfg.alvos.tesouro;
  const pos = computePositions(state.operations, null);
  const ids = Object.keys(pos).filter((id) => pos[id].qty > 0 && !!assetById(state.assets, id));
  if (!ids.length || !(cfg.aporte > 0) || !(somaAlvo > 0)) return null;

  const mercado = (id: string): number => {
    const a = assetById(state.assets, id)!;
    const q = state.quotes[id];
    if (q && Number(q.value) > 0) {
      return a.type === 'tesouro' ? Number(q.value) : pos[id].qty * Number(q.value);
    }
    return pos[id].cost;
  };

  const preco = (id: string): number => {
    const a = assetById(state.assets, id)!;
    const q = state.quotes[id];
    if (a.type !== 'tesouro' && q && Number(q.value) > 0) return Number(q.value);
    return pos[id].pm;
  };

  const total = ids.reduce((s, id) => s + mercado(id), 0);
  const novoTotal = total + cfg.aporte;

  const corte = new Date();
  corte.setMonth(corte.getMonth() - 12);
  const corteS = corte.toISOString().slice(0, 10);
  const pv12: Record<string, number> = {};
  for (const p of state.proceeds) {
    if (p.date > corteS) pv12[p.assetId] = (pv12[p.assetId] || 0) + (Number(p.value) || 0);
  }
  const rendaMesAtual = Object.keys(pv12).reduce((s, id) => s + pv12[id], 0) / 12;

  const porTipo: Record<AssetType, number> = { acao: 0, fii: 0, etf: 0, tesouro: 0 };
  for (const id of ids) {
    const a = assetById(state.assets, id)!;
    porTipo[a.type] += mercado(id);
  }

  const falta: Record<AssetType, number> = { acao: 0, fii: 0, etf: 0, tesouro: 0 };
  for (const t of ASSET_TYPES) {
    const alvo = (cfg.alvos[t] / somaAlvo) * novoTotal;
    falta[t] = Math.max(0, alvo - porTipo[t]);
  }
  const somaFalta = ASSET_TYPES.reduce((s, t) => s + falta[t], 0);
  const verba: Record<AssetType, number> = { acao: 0, fii: 0, etf: 0, tesouro: 0 };
  for (const t of ASSET_TYPES) {
    verba[t] = somaFalta > 0 ? (cfg.aporte * falta[t]) / somaFalta : 0;
  }

  const excluidos: string[] = [];
  let sugestoes: RebalanceSuggestion[] = [];

  for (const t of ASSET_TYPES) {
    if (!(verba[t] > 0)) continue;
    const cands = ids.filter((id) => assetById(state.assets, id)!.type === t);
    const classeTotal = porTipo[t] || 0;
    const pesos: Array<{ id: string; peso: number; yield12: number; maiorClasse: boolean }> = [];

    for (const id of cands) {
      const a = assetById(state.assets, id)!;
      const m = mercado(id);
      const partTotal = total ? m / total : 0;
      const partClasse = classeTotal ? m / classeTotal : 0;
      if (a.ticker === 'BBAS3') {
        excluidos.push('BBAS3 — fora da sugestão: regra de não aumentar exposição a bancos.');
        continue;
      }
      if (partTotal > 0.25) {
        excluidos.push(`${a.ticker} — já passa de 25% da carteira; sem reforçar concentração.`);
        continue;
      }
      const y = m > 0 ? (pv12[id] || 0) / m : 0;
      let mult = REB_MULT[a.ticker] || 1;
      if (a.type === 'tesouro') {
        mult = a.ticker.includes('IPCA') ? 2 : a.ticker.includes('Selic') ? 1 : 0.7;
      }
      let peso = mult * (1 + y * 5) * (1 - partClasse + 0.2);
      const penal = partClasse > 0.4 && a.type !== 'tesouro';
      if (penal) peso *= 0.25;
      pesos.push({ id, peso, yield12: y, maiorClasse: penal });
    }

    const somaPeso = pesos.reduce((s, p) => s + p.peso, 0);
    if (!(somaPeso > 0)) continue;

    for (const p of pesos) {
      const valor = (verba[t] * p.peso) / somaPeso;
      if (valor < 1) continue;
      const a = assetById(state.assets, p.id)!;
      const pr = preco(p.id);
      const qtd = a.type !== 'tesouro' && pr > 0 ? Math.floor(valor / pr) : 0;
      const motivos = ['Classe abaixo do alvo'];
      if (p.yield12 > 0) motivos.push(`rende ${(p.yield12 * 100).toFixed(1).replace('.', ',')}%/ano em proventos`);
      if (REB_MOTIVO[a.ticker]) motivos.push(REB_MOTIVO[a.ticker]);
      if (p.maiorClasse) motivos.push('maior da classe — fatia reduzida');
      if (a.type === 'tesouro' && a.ticker.includes('IPCA')) {
        motivos.push('proteção contra a inflação');
      }
      sugestoes.push({
        ticker: a.ticker,
        tipo: a.type,
        valor,
        qtd,
        preco: pr,
        tesouro: a.type === 'tesouro',
        motivos,
        yield12: p.yield12,
        maiorClasse: p.maiorClasse,
      });
    }
  }

  const porClasseS: Record<string, RebalanceSuggestion[]> = {};
  for (const s of sugestoes) {
    (porClasseS[s.tipo] = porClasseS[s.tipo] || []).push(s);
  }
  const finais: RebalanceSuggestion[] = [];
  for (const t of Object.keys(porClasseS)) {
    const arr = porClasseS[t].slice().sort((a, b) => b.valor - a.valor);
    let keep = arr.filter((x) => x.valor >= 25);
    if (!keep.length) keep = [arr[0]];
    const somaKeep = keep.reduce((s, x) => s + x.valor, 0);
    const somaClasse = arr.reduce((s, x) => s + x.valor, 0);
    for (const x of keep) {
      x.valor = x.valor + ((somaClasse - somaKeep) * x.valor) / somaKeep;
      if (!x.tesouro && x.preco > 0) x.qtd = Math.floor(x.valor / x.preco);
      finais.push(x);
    }
  }
  sugestoes = finais.sort((a, b) => b.valor - a.valor);
  const rendaExtra = sugestoes.reduce((s, x) => s + x.valor * x.yield12, 0) / 12;

  return {
    aporte: cfg.aporte,
    somaAlvo,
    total,
    novoTotal,
    porTipo,
    verba,
    alvos: cfg.alvos,
    sugestoes,
    excluidos,
    rendaMesAtual,
    rendaExtra,
  };
}
