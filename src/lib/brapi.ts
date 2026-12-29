import { b3Norm } from './format';
import type {
  AnnouncedProceed,
  Asset,
  AssetType,
  B3ListItem,
  CompareAssetData,
} from './types';

export interface BrapiAppliedQuote {
  symbol: string;
  price: number;
  time: number | string | null;
  nome: string;
}

export function parseBrapiQuotes(
  json: { results?: Array<Record<string, unknown>> } | null | undefined,
  wanted: string[],
): { aplicadas: BrapiAppliedQuote[]; faltantes: string[] } {
  const res: { aplicadas: BrapiAppliedQuote[]; faltantes: string[] } = {
    aplicadas: [],
    faltantes: [],
  };
  const bySym: Record<string, Record<string, unknown>> = {};
  const list = (json && Array.isArray(json.results) ? json.results : []) || [];
  for (const r of list) {
    if (r && r.symbol) bySym[String(r.symbol).toUpperCase()] = r;
  }
  for (const t of wanted || []) {
    const r = bySym[String(t).toUpperCase()];
    const price = r ? Number(r.regularMarketPrice) : NaN;
    if (r && isFinite(price) && price > 0) {
      res.aplicadas.push({
        symbol: t,
        price,
        time:
          typeof r.regularMarketTime === 'number' || typeof r.regularMarketTime === 'string'
            ? r.regularMarketTime
            : null,
        nome: String(r.longName || r.shortName || ''),
      });
    } else {
      res.faltantes.push(t);
    }
  }
  return res;
}

export function brapiQuoteStamp(time: number | string | null): { date: string; hhmm: string } {
  let d: Date | null = null;
  if (typeof time === 'number' && time > 0) d = new Date(time * 1000);
  else if (typeof time === 'string' && time) {
    const p = new Date(time);
    if (!isNaN(p.getTime())) d = p;
  }
  if (!d) d = new Date();
  const p2 = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`,
    hhmm: `${p2(d.getHours())}:${p2(d.getMinutes())}`,
  };
}

export function b3TipoMap(t: unknown): AssetType {
  if (t === 'fund') return 'fii';
  if (t === 'etf') return 'etf';
  return 'acao';
}

export function buscarB3Local(itens: B3ListItem[], q: string): B3ListItem[] {
  const qn = b3Norm(q).trim();
  if (!itens.length || qn.length < 2) return [];
  const comeca: B3ListItem[] = [];
  const contem: B3ListItem[] = [];
  for (const it of itens) {
    const tk = b3Norm(it.ticker);
    const nm = b3Norm(it.name);
    if (tk.startsWith(qn)) comeca.push(it);
    else if (tk.includes(qn) || nm.includes(qn)) contem.push(it);
  }
  return comeca.concat(contem).slice(0, 8);
}

export async function buscarB3Servidor(q: string, token: string): Promise<B3ListItem[]> {
  const res = await fetch(
    `https://brapi.dev/api/quote/list?search=${encodeURIComponent(q.trim())}&limit=10&token=${encodeURIComponent(token)}`,
  );
  if (!res.ok) throw new Error('http');
  const json = (await res.json()) as {
    stocks?: Array<{ stock?: string; name?: string; type?: string }>;
  };
  const arr = json.stocks || [];
  const qn = b3Norm(q).trim();
  return arr
    .filter((x) => x && x.stock)
    .map((x) => ({
      ticker: String(x.stock),
      name: String(x.name || ''),
      type: b3TipoMap(x.type),
    }))
    .sort((a, b) => {
      const pa = b3Norm(a.ticker).startsWith(qn) ? 0 : 1;
      const pb = b3Norm(b.ticker).startsWith(qn) ? 0 : 1;
      return pa - pb;
    })
    .slice(0, 8);
}

export function parseAnunciados(
  json: { results?: Array<Record<string, unknown>> } | null | undefined,
  qtyMap: Record<string, number>,
  inicioHojeMs: number,
): AnnouncedProceed[] {
  const out: AnnouncedProceed[] = [];
  const list = (json && Array.isArray(json.results) ? json.results : []) || [];
  for (const r of list) {
    if (!r || !r.symbol) continue;
    const tk = String(r.symbol).toUpperCase();
    const q = qtyMap[tk] || 0;
    if (!(q > 0)) continue;
    const divData = r.dividendsData as { cashDividends?: Array<Record<string, unknown>> } | undefined;
    const divs = (divData && Array.isArray(divData.cashDividends) ? divData.cashDividends : []) || [];
    for (const dv of divs) {
      const t = Date.parse(String(dv.paymentDate || ''));
      const rate = Number(dv.rate);
      if (isFinite(t) && t >= inicioHojeMs && isFinite(rate) && rate > 0) {
        out.push({
          ticker: tk,
          rate,
          qty: q,
          total: rate * q,
          pagamento: String(dv.paymentDate || '').slice(0, 10),
        });
      }
    }
  }
  return out.sort((a, b) => (a.pagamento < b.pagamento ? -1 : a.pagamento > b.pagamento ? 1 : 0));
}

export function parseCmpQuote(
  json: { results?: Array<Record<string, unknown>> } | null | undefined,
  ticker: string,
): CompareAssetData | null {
  const list = (json && Array.isArray(json.results) ? json.results : []) || [];
  const r = list.find((item) => item && String(item.symbol).toUpperCase() === ticker);
  if (!r) return null;
  const preco = Number(r.regularMarketPrice);
  if (!isFinite(preco) || preco <= 0) return null;
  const corte = Date.now() - 366 * 24 * 3600 * 1000;
  const divData = r.dividendsData as { cashDividends?: Array<Record<string, unknown>> } | undefined;
  const divs = (divData && Array.isArray(divData.cashDividends) ? divData.cashDividends : []) || [];
  let dpa12 = 0;
  let npag = 0;
  let ult: { t: number; rate: number } | null = null;
  for (const dv of divs) {
    const t = Date.parse(String(dv.paymentDate || dv.lastDatePrior || ''));
    const rate = Number(dv.rate);
    if (isFinite(t) && t >= corte && isFinite(rate) && rate > 0) {
      dpa12 += rate;
      npag += 1;
      if (!ult || t > ult.t) ult = { t, rate };
    }
  }
  return {
    ticker,
    preco,
    dpa12,
    npag,
    ult,
    varDia: r.regularMarketChangePercent != null ? Number(r.regularMarketChangePercent) : null,
    min52: r.fiftyTwoWeekLow != null ? Number(r.fiftyTwoWeekLow) : null,
    max52: r.fiftyTwoWeekHigh != null ? Number(r.fiftyTwoWeekHigh) : null,
    hora: r.regularMarketTime ? new Date(String(r.regularMarketTime)).toLocaleString('pt-BR') : '',
  };
}

export async function fetchBrapiQuotes(
  tickers: string[],
  token: string,
  withDividends = false,
): Promise<{ results?: Array<Record<string, unknown>>; error?: unknown }> {
  const qs = withDividends
    ? `dividends=true&token=${encodeURIComponent(token)}`
    : `token=${encodeURIComponent(token)}`;
  const res = await fetch(
    `https://brapi.dev/api/quote/${tickers.map((t) => encodeURIComponent(t)).join(',')}?${qs}`,
  );
  if (res.status === 401 || res.status === 403) {
    const err = new Error('token');
    (err as Error & { tipo?: string }).tipo = 'token';
    throw err;
  }
  if (!res.ok) {
    const err = new Error('http');
    (err as Error & { tipo?: string; status?: number }).tipo = 'http';
    (err as Error & { tipo?: string; status?: number }).status = res.status;
    throw err;
  }
  return (await res.json()) as { results?: Array<Record<string, unknown>>; error?: unknown };
}

export function applyQuotesToAssets(
  assets: Asset[],
  quotes: Record<string, { value: number; date: string; time?: string; source?: 'brapi' | 'manual'; nome?: string }>,
  aplicadas: BrapiAppliedQuote[],
): { quotes: typeof quotes; count: number } {
  const next = { ...quotes };
  let count = 0;
  for (const a of aplicadas) {
    const asset = assets.find((x) => x.ticker === a.symbol);
    if (!asset) continue;
    const st = brapiQuoteStamp(a.time);
    const prevQ = next[asset.id];
    next[asset.id] = {
      value: a.price,
      date: st.date,
      time: st.hhmm,
      source: 'brapi',
      nome: a.nome || prevQ?.nome || '',
    };
    count += 1;
  }
  return { quotes: next, count };
}
