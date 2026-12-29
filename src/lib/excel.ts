import { assetById, computePositions, metaObjetivo } from './calculations';
import { cicloFechamento, periodoChaveDe, periodoIntervaloDeChave } from './cycle';
import { CLASSES, PV_TIPOS, type AppState } from './types';

type ExcelCell = string | number | { v: number; fmt: 'pct' };
interface ExcelSheet {
  name: string;
  rows: ExcelCell[][];
}

export function buildExcelSheets(state: AppState): ExcelSheet[] {
  const pos = computePositions(state.operations, null);
  const r2 = (v: number) => Math.round((Number(v) || 0) * 100) / 100;
  const pctX = (parte: number, todo: number): ExcelCell =>
    todo > 0 ? { v: parte / todo, fmt: 'pct' } : '';

  const linhasPos: ExcelCell[][] = [
    [
      'Ativo',
      'Tipo',
      'Quantidade',
      'Preço médio (R$)',
      'Custo (R$)',
      '% do custo total',
      'Cotação (R$)',
      'Mercado (R$) — ESTIMATIVA (sem cotação, pelo custo)',
      '% do mercado total',
      'Diferença (R$)',
    ],
  ];

  let totC = 0;
  let totM = 0;
  let temM = false;
  const dadosX: Array<{
    ticker: string;
    classe: string;
    qty: number;
    pm: number;
    cost: number;
    quoteVal: number | null;
    isTesouro: boolean;
    merc: number | null;
  }> = [];

  for (const a of state.assets) {
    const p = pos[a.id];
    if (!p || p.qty <= 0) continue;
    const q = state.quotes[a.id];
    const merc = q ? (a.type === 'tesouro' ? Number(q.value) || 0 : p.qty * (Number(q.value) || 0)) : null;
    totC += p.cost;
    totM += merc !== null ? merc : p.cost;
    if (merc !== null) temM = true;
    dadosX.push({
      ticker: a.ticker,
      classe: CLASSES[a.type],
      qty: p.qty,
      pm: p.pm,
      cost: p.cost,
      quoteVal: q ? Number(q.value) || 0 : null,
      isTesouro: a.type === 'tesouro',
      merc,
    });
  }

  for (const d of dadosX) {
    linhasPos.push([
      d.ticker,
      d.classe,
      r2(d.qty),
      r2(d.pm),
      r2(d.cost),
      pctX(d.cost, totC),
      d.quoteVal !== null && !d.isTesouro ? r2(d.quoteVal) : '',
      r2(d.merc !== null ? d.merc : d.cost),
      pctX(d.merc !== null ? d.merc : d.cost, totM),
      d.merc !== null ? r2(d.merc - d.cost) : '',
    ]);
  }
  linhasPos.push(['Total', '', '', '', r2(totC), pctX(totC, totC), '', r2(totM), pctX(totM, totM), r2(totM - totC)]);

  const porClasse: Record<string, { custo: number; merc: number }> = {};
  for (const d of dadosX) {
    if (!porClasse[d.classe]) porClasse[d.classe] = { custo: 0, merc: 0 };
    porClasse[d.classe].custo += d.cost;
    porClasse[d.classe].merc += d.merc !== null ? d.merc : d.cost;
  }
  const linhasAloc: ExcelCell[][] = [
    ['Classe', 'Custo (R$)', '% do custo total', 'Mercado (R$) — ESTIMATIVA', '% do mercado total'],
  ];
  for (const c of Object.keys(porClasse).sort((x, y) => porClasse[y].custo - porClasse[x].custo)) {
    const d = porClasse[c];
    linhasAloc.push([c, r2(d.custo), pctX(d.custo, totC), r2(d.merc), pctX(d.merc, totM)]);
  }
  linhasAloc.push(['Total', r2(totC), pctX(totC, totC), temM ? r2(totM) : '', temM ? pctX(totM, totM) : '']);

  const atualMeta =
    state.meta2mAtual == null ? null : Number(state.meta2mAtual);
  const metaObjX = metaObjetivo(state);
  const linhasMeta: ExcelCell[][] = [
    ['Sua meta (R$) — definida por você', metaObjX],
    ['Valor atual guardado (R$) — digitado por você', atualMeta === null ? '' : r2(atualMeta)],
    ['% da meta', atualMeta === null ? '' : pctX(atualMeta, metaObjX)],
    ['Falta para a meta (R$)', atualMeta === null ? '' : r2(Math.max(0, metaObjX - atualMeta))],
  ];

  const linhasOps: ExcelCell[][] = [['Data', 'Ativo', 'Lado', 'Quantidade', 'Preço (R$)', 'Taxas (R$)', 'Total (R$)']];
  for (const o of state.operations.slice().sort((x, y) => (x.date < y.date ? -1 : 1))) {
    const a = assetById(state.assets, o.assetId);
    linhasOps.push([
      o.date,
      a ? a.ticker : '?',
      o.side === 'compra' ? 'Compra' : 'Venda',
      r2(o.qty),
      r2(o.price),
      r2(o.fees),
      r2((Number(o.qty) || 0) * (Number(o.price) || 0) + (Number(o.fees) || 0)),
    ]);
  }

  const linhasPv: ExcelCell[][] = [['Data', 'Ativo', 'Tipo', 'Valor (R$)', 'IR retido (R$)']];
  for (const p of state.proceeds.slice().sort((x, y) => (x.date < y.date ? -1 : 1))) {
    const a = assetById(state.assets, p.assetId);
    linhasPv.push([p.date, a ? a.ticker : '?', PV_TIPOS[p.type] || p.type, r2(p.value), r2(p.ir)]);
  }

  const formal: Record<string, number> = {};
  for (const p of state.proceeds) {
    const m = periodoChaveDe(p.date);
    formal[m] = (formal[m] || 0) + (Number(p.value) || 0);
  }
  const meses: Record<string, number> = {};
  const mesesHist: Record<string, boolean> = {};
  for (const k of Object.keys(state.histProventos || {})) {
    meses[k] = state.histProventos[k];
    mesesHist[k] = true;
  }
  for (const k of Object.keys(formal)) {
    if (meses[k] == null) meses[k] = formal[k];
  }
  const hasCiclo = !!cicloFechamento();
  const linhasMes: ExcelCell[][] = [[hasCiclo ? 'Período (ciclo)' : 'Mês', 'Proventos (R$)']];
  for (const k of Object.keys(meses).sort()) {
    linhasMes.push([
      hasCiclo ? `${k} (${mesesHist[k] ? 'mês do calendário — histórico' : periodoIntervaloDeChave(k)})` : k,
      r2(meses[k]),
    ]);
  }

  return [
    { name: 'Posições', rows: linhasPos },
    { name: 'Alocação', rows: linhasAloc },
    { name: 'Meta de Patrimônio', rows: linhasMeta },
    { name: 'Operações', rows: linhasOps },
    { name: 'Proventos', rows: linhasPv },
    { name: 'Proventos por mês', rows: linhasMes },
  ];
}

let cachedCrcTable: number[] | null = null;

function getCrcTable(): number[] {
  if (cachedCrcTable) return cachedCrcTable;
  const tbl: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tbl[n] = c >>> 0;
  }
  cachedCrcTable = tbl;
  return tbl;
}

function crc32(bytes: Uint8Array): number {
  const tbl = getCrcTable();
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = tbl[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function buildXlsx(sheets: ExcelSheet[]): Uint8Array {
  const escX = (x: unknown) =>
    String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const colRef = (i: number) => {
    let x = '';
    let n = i + 1;
    while (n > 0) {
      const r = (n - 1) % 26;
      x = String.fromCharCode(65 + r) + x;
      n = Math.floor((n - 1) / 26);
    }
    return x;
  };
  const sheetXml = (rows: ExcelCell[][]) => {
    const body = rows
      .map(
        (row, ri) =>
          `<row r="${ri + 1}">` +
          row
            .map((cell, ci) => {
              const ref = colRef(ci) + (ri + 1);
              if (cell && typeof cell === 'object' && cell.fmt === 'pct' && isFinite(cell.v)) {
                return `<c r="${ref}" s="1"><v>${cell.v}</v></c>`;
              }
              if (typeof cell === 'number' && isFinite(cell)) return `<c r="${ref}"><v>${cell}</v></c>`;
              if (cell === '' || cell == null) return `<c r="${ref}"/>`;
              return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escX(cell)}</t></is></c>`;
            })
            .join('') +
          '</row>',
      )
      .join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
  };

  const names = sheets.map((x, i) => x.name || `Planilha ${i + 1}`);
  const files = [
    {
      name: '[Content_Types].xml',
      data:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        names
          .map(
            (_, i) =>
              `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
          )
          .join('') +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    },
    {
      name: '_rels/.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      name: 'xl/workbook.xml',
      data:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>` +
        names.map((n, i) => `<sheet name="${escX(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
        `</sheets></workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        names
          .map(
            (_, i) =>
              `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
          )
          .join('') +
        `<Relationship Id="rId${names.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    },
    {
      name: 'xl/styles.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0%"/></numFmts><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    },
    ...sheets.map((x, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: sheetXml(x.rows || []),
    })),
  ];

  const enc = new TextEncoder();
  const u16 = (v: number) => [v & 0xff, (v >>> 8) & 0xff];
  const u32 = (v: number) => [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff];
  const chunks: Uint8Array[] = [];
  const central: Array<{ nameB: Uint8Array; crc: number; size: number; offset: number }> = [];
  let offset = 0;

  for (const f of files) {
    const nameB = enc.encode(f.name);
    const dataB = enc.encode(f.data);
    const crc = crc32(dataB);
    const local = new Uint8Array([
      ...u32(0x04034b50),
      ...u16(20),
      ...u16(0x0800),
      ...u16(0),
      ...u16(0),
      ...u16(0x21),
      ...u32(crc),
      ...u32(dataB.length),
      ...u32(dataB.length),
      ...u16(nameB.length),
      ...u16(0),
    ]);
    chunks.push(local, nameB, dataB);
    central.push({ nameB, crc, size: dataB.length, offset });
    offset += local.length + nameB.length + dataB.length;
  }

  let cdSize = 0;
  for (const c of central) {
    const rec = new Uint8Array([
      ...u32(0x02014b50),
      ...u16(20),
      ...u16(20),
      ...u16(0x0800),
      ...u16(0),
      ...u16(0),
      ...u16(0x21),
      ...u32(c.crc),
      ...u32(c.size),
      ...u32(c.size),
      ...u16(c.nameB.length),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u32(0),
      ...u32(c.offset),
    ]);
    chunks.push(rec, c.nameB);
    cdSize += rec.length + c.nameB.length;
  }

  chunks.push(
    new Uint8Array([
      ...u32(0x06054b50),
      ...u16(0),
      ...u16(0),
      ...u16(central.length),
      ...u16(central.length),
      ...u32(cdSize),
      ...u32(offset),
      ...u16(0),
    ]),
  );

  const total = chunks.reduce((x, c) => x + c.length, 0);
  const out = new Uint8Array(total);
  let posOut = 0;
  for (const c of chunks) {
    out.set(c, posOut);
    posOut += c.length;
  }
  return out;
}

export function downloadExcel(state: AppState): void {
  const bytes = buildXlsx(buildExcelSheets(state));
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'minha-declaracao-ir.xlsx';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
