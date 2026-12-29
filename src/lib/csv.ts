import { assetById } from './calculations';
import { normTxt, parseDataBR, parseNumBR, uid } from './format';
import type { AppState, Asset, CsvPreview, Operation, Proceed, ProceedType } from './types';

function splitCSV(linha: string, delim: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i];
    if (q) {
      if (ch === '"') {
        if (linha[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          q = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      q = true;
    } else if (ch === delim) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function acharAtivoCSV(assets: Asset[], produto: string): Asset | null {
  const bruto = String(produto || '').trim().toUpperCase();
  const tk = (bruto.split(/[\s-]/)[0] || '').replace(/[^A-Z0-9]/g, '');
  let achou = assets.filter((a) => a.ticker.toUpperCase() === tk);
  if (achou.length) return achou[0];
  if (tk.length > 1 && tk.endsWith('F')) {
    const base = tk.slice(0, -1);
    achou = assets.filter((a) => a.ticker.toUpperCase() === base);
    if (achou.length) return achou[0];
  }
  if (bruto.includes('TESOURO')) {
    const ano = (bruto.match(/20\d\d/) || [''])[0];
    const tipo = bruto.includes('SELIC')
      ? 'SELIC'
      : bruto.includes('IPCA')
        ? 'IPCA'
        : 'PREFIXADO';
    achou = assets.filter((a) => {
      if (a.type !== 'tesouro') return false;
      const t = a.ticker.toUpperCase();
      const okTipo =
        tipo === 'SELIC'
          ? t.includes('SELIC')
          : tipo === 'IPCA'
            ? t.includes('IPCA')
            : t.includes('PREFIXADO');
      return okTipo && (!ano || t.includes(ano));
    });
    if (achou.length) return achou[0];
  }
  return null;
}

export function importarCSVTexto(state: AppState, texto: string): CsvPreview {
  const linhas = texto.split(/\r?\n/).filter((l) => l.trim());
  if (linhas.length < 2) {
    return { ops: [], pvs: [], ign: 0, dup: 0, desconhecidos: [], erro: 'Arquivo vazio ou sem linhas de dados.' };
  }
  const delim = linhas[0].includes(';') ? ';' : ',';
  const cab = splitCSV(linhas[0], delim).map(normTxt);
  const col = (...keys: string[]): number => {
    for (let i = 0; i < cab.length; i++) {
      for (const k of keys) {
        if (cab[i].includes(k)) return i;
      }
    }
    return -1;
  };
  const iData = col('data');
  const iProd = col('produto', 'ativo', 'papel');
  const iTipo = col('moviment', 'tipo', 'operacao');
  const iQtd = col('quantidade', 'qtd');
  const iPreco = col('preco');
  const iValor = col('valor total', 'valor da operacao', 'valor');

  if (iData < 0 || iProd < 0 || iTipo < 0) {
    return {
      ops: [],
      pvs: [],
      ign: 0,
      dup: 0,
      desconhecidos: [],
      erro: 'Não reconheci as colunas (preciso de Data, Produto e Tipo/Movimentação). Confira se o CSV é o de Movimentação da B3.',
    };
  }

  const chaveOp = new Set<string>();
  const chavePv = new Set<string>();
  for (const o of state.operations) {
    const a = assetById(state.assets, o.assetId);
    if (a) chaveOp.add(`${o.date}|${a.ticker}|${o.side}|${o.qty}|${(Number(o.price) || 0).toFixed(2)}`);
  }
  for (const p of state.proceeds) {
    const a = assetById(state.assets, p.assetId);
    if (a) chavePv.add(`${p.date}|${a.ticker}|${p.type}|${(Number(p.value) || 0).toFixed(2)}`);
  }

  const ops: Operation[] = [];
  const pvs: Proceed[] = [];
  let ign = 0;
  let dup = 0;
  const desc = new Set<string>();

  for (let li = 1; li < linhas.length; li++) {
    const c = splitCSV(linhas[li], delim);
    const data = parseDataBR(c[iData]);
    const tipo = normTxt(c[iTipo]);
    const a = acharAtivoCSV(state.assets, c[iProd] || '');
    if (!data || !tipo) {
      ign++;
      continue;
    }
    if (!a) {
      desc.add(String(c[iProd] || '?').slice(0, 40));
      ign++;
      continue;
    }
    const qtd = iQtd >= 0 ? parseNumBR(c[iQtd]) : 0;
    let preco = iPreco >= 0 ? parseNumBR(c[iPreco]) : 0;
    const valor = iValor >= 0 ? parseNumBR(c[iValor]) : 0;

    if (tipo.includes('compra') || tipo.includes('venda')) {
      const side = tipo.includes('compra') ? 'compra' : 'venda';
      if (!(qtd > 0)) {
        ign++;
        continue;
      }
      if (!(preco > 0) && valor > 0) preco = valor / qtd;
      if (!(preco > 0)) {
        ign++;
        continue;
      }
      const k = `${data}|${a.ticker}|${side}|${qtd}|${preco.toFixed(2)}`;
      if (chaveOp.has(k)) {
        dup++;
        continue;
      }
      chaveOp.add(k);
      ops.push({ id: uid(), date: data, assetId: a.id, side, qty: qtd, price: preco, fees: 0 });
    } else if (
      tipo.includes('dividendo') ||
      tipo.includes('juros sobre capital') ||
      tipo.includes('rendimento') ||
      tipo.includes('jcp')
    ) {
      const pt: ProceedType =
        tipo.includes('juros sobre capital') || tipo.includes('jcp')
          ? 'jcp'
          : tipo.includes('rendimento') && a.type === 'fii'
            ? 'rend_fii'
            : 'dividendo';
      const vv = valor > 0 ? valor : qtd > 0 && preco > 0 ? qtd * preco : 0;
      if (!(vv > 0)) {
        ign++;
        continue;
      }
      const k2 = `${data}|${a.ticker}|${pt}|${vv.toFixed(2)}`;
      if (chavePv.has(k2)) {
        dup++;
        continue;
      }
      chavePv.add(k2);
      pvs.push({ id: uid(), date: data, assetId: a.id, type: pt, value: vv, ir: 0 });
    } else {
      ign++;
    }
  }

  return { ops, pvs, ign, dup, desconhecidos: Array.from(desc) };
}
