import { useState } from 'react';
import { fmt, fmtMil, mesRotulo, pct } from '@/lib/format';
import type { AssetType } from '@/lib/types';

export interface DonutSlice {
  rotulo: string;
  valor: number;
  cor: string;
  chave?: AssetType;
  sel?: boolean;
}

export function DonutChart({
  partes,
  titulo,
  clicavel = false,
  onSelect,
  maskText,
}: {
  partes: DonutSlice[];
  titulo: string;
  clicavel?: boolean;
  onSelect?: (chave: AssetType) => void;
  maskText: (s: string) => string;
}) {
  const total = partes.reduce((s, p) => s + (Number(p.valor) || 0), 0);
  if (!(total > 0)) return null;

  const R = 15.9155;
  const C = 2 * Math.PI * R;
  let off = 25;

  const segs = partes
    .filter((p) => (Number(p.valor) || 0) > 0)
    .map((p) => {
      const frac = (Number(p.valor) || 0) / total;
      const len = Math.max(0, frac * C - 0.7);
      const currentOff = off;
      off -= frac * C;
      return { p, frac, len, currentOff };
    });

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:justify-center">
      <div className="salro-chart-area shrink-0">
        <svg
          viewBox="0 0 42 42"
          className="h-44 w-44 text-[var(--ink-strong)]"
          role="img"
          aria-label={titulo}
        >
          {segs.map(({ p, len, currentOff }) => (
            <circle
              key={p.rotulo}
              r={R}
              cx="21"
              cy="21"
              fill="none"
              stroke={p.cor}
              strokeWidth={p.sel ? 8.4 : 7.2}
              strokeDasharray={`${len.toFixed(2)} ${(C - len).toFixed(2)}`}
              strokeDashoffset={currentOff.toFixed(2)}
              className={clicavel && p.chave ? 'cursor-pointer transition-opacity duration-150 hover:opacity-85' : ''}
              onClick={() => {
                if (clicavel && p.chave && onSelect) onSelect(p.chave);
              }}
            />
          ))}
          <text
            x="21"
            y="19.5"
            textAnchor="middle"
            fontSize="4"
            fontWeight="700"
            fill="currentColor"
            opacity="0.7"
          >
            {titulo}
          </text>
          <text
            x="21"
            y="24.5"
            textAnchor="middle"
            fontSize="3.2"
            fontWeight="700"
            fill="currentColor"
          >
            {fmtMil(total)}
          </text>
        </svg>
      </div>
      <div className="w-full sm:w-auto flex flex-col gap-1.5">
        {segs.map(({ p, frac }) => (
          <button
            key={p.rotulo}
            type="button"
            disabled={!clicavel || !p.chave}
            onClick={() => {
              if (clicavel && p.chave && onSelect) onSelect(p.chave);
            }}
            className={`flex items-center justify-between gap-4 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
              clicavel && p.chave
                ? 'cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                : 'cursor-default'
            } ${p.sel ? 'bg-black/[0.05] dark:bg-white/[0.08] font-bold' : ''}`}
          >
            <span className="flex items-center gap-2 text-[var(--ink-strong)]">
              <span
                className="h-2.5 w-2.5 rounded-[3px] shrink-0"
                style={{ backgroundColor: p.cor }}
              />
              {p.rotulo}
            </span>
            <span className="tabular-nums text-[var(--muted)]">
              <strong className="text-[var(--ink-strong)]">
                {maskText(pct(frac * 100))}
              </strong>{' '}
              · {maskText(fmt(p.valor))}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export interface TreemapInput {
  rotulo: string;
  valor: number;
  cor: string;
  opacidade: number;
}

interface TreemapRect {
  p: TreemapInput & { area: number };
  x: number;
  y: number;
  w: number;
  h: number;
}

export function TreemapChart({
  itens,
  width = 360,
  height = 260,
}: {
  itens: TreemapInput[];
  width?: number;
  height?: number;
}) {
  const total = itens.reduce((s, p) => s + (Number(p.valor) || 0), 0);
  if (!(total > 0)) return null;

  const dados = itens
    .filter((p) => (Number(p.valor) || 0) > 0)
    .slice()
    .sort((a, b) => b.valor - a.valor)
    .map((p) => ({
      ...p,
      valor: Number(p.valor),
      area: (Number(p.valor) / total) * width * height,
    }));

  const pior = (row: Array<{ area: number }>, w: number) => {
    if (!row.length) return Infinity;
    let s = 0;
    let mx = 0;
    let mn = Infinity;
    for (const r of row) {
      s += r.area;
      if (r.area > mx) mx = r.area;
      if (r.area < mn) mn = r.area;
    }
    return Math.max((w * w * mx) / (s * s), (s * s) / (w * w * mn));
  };

  const rects: TreemapRect[] = [];
  const layout = (items: typeof dados, x: number, y: number, w: number, h: number) => {
    if (!items.length) return;
    if (items.length === 1) {
      rects.push({ p: items[0], x, y, w, h });
      return;
    }
    const lado = Math.min(w, h);
    const row: typeof dados = [];
    const resto = items.slice();
    while (resto.length) {
      const cand = row.concat([resto[0]]);
      if (!row.length || pior(cand, lado) <= pior(row, lado)) {
        row.push(resto.shift()!);
      } else {
        break;
      }
    }
    const soma = row.reduce((s, r) => s + r.area, 0);
    if (w >= h) {
      const larg = soma / h;
      let cyy = y;
      for (const r of row) {
        const alt = r.area / larg;
        rects.push({ p: r, x, y: cyy, w: larg, h: alt });
        cyy += alt;
      }
      layout(resto, x + larg, y, w - larg, h);
    } else {
      const altu = soma / w;
      let cxx = x;
      for (const r of row) {
        const larg = r.area / altu;
        rects.push({ p: r, x: cxx, y, w: larg, h: altu });
        cxx += larg;
      }
      layout(resto, x, y + altu, w, h - altu);
    }
  };

  layout(dados, 0, 0, width, height);

  return (
    <div className="salro-chart-area w-full overflow-hidden rounded-xl">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block"
        role="img"
        aria-label="Mapa da carteira por ativo"
      >
        {rects.map((r, i) => {
          const pc = (r.p.valor / total) * 100;
          const nome = r.p.rotulo.replace(/^Tesouro /, '');
          return (
            <g key={`${r.p.rotulo}-${i}`}>
              <rect
                x={(r.x + 1).toFixed(1)}
                y={(r.y + 1).toFixed(1)}
                width={Math.max(0, r.w - 2).toFixed(1)}
                height={Math.max(0, r.h - 2).toFixed(1)}
                rx="6"
                fill={r.p.cor}
                fillOpacity={r.p.opacidade}
              >
                <title>{`${r.p.rotulo} — ${pct(pc)} · ${fmt(r.p.valor)}`}</title>
              </rect>
              {r.w >= 54 && r.h >= 34 && (
                <>
                  <text
                    x={(r.x + 7).toFixed(1)}
                    y={(r.y + 16).toFixed(1)}
                    fontSize="10.5"
                    fontWeight="700"
                    fill="#fff"
                  >
                    {nome}
                  </text>
                  <text
                    x={(r.x + 7).toFixed(1)}
                    y={(r.y + 28).toFixed(1)}
                    fontSize="9"
                    fill="rgba(255,255,255,0.9)"
                  >
                    {pct(pc)}
                  </text>
                </>
              )}
              {!(r.w >= 54 && r.h >= 34) && r.w >= 38 && r.h >= 18 && (
                <text
                  x={(r.x + 5).toFixed(1)}
                  y={(r.y + 13).toFixed(1)}
                  fontSize="8.5"
                  fontWeight="700"
                  fill="#fff"
                >
                  {nome.slice(0, Math.max(3, Math.floor(r.w / 6.5)))}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function EvolutionChart({
  serie,
  maskText,
}: {
  serie: Array<{ mes: string; custo: number; aportes: number; mercado: number | null }>;
  maskText: (s: string) => string;
}) {
  if (!serie.length) return null;
  const todos: number[] = [];
  for (const p of serie) {
    todos.push(p.custo, p.aportes);
    if (p.mercado != null) todos.push(p.mercado);
  }
  const maxRaw = Math.max(...todos);
  const vmax = maxRaw * 1.04 || 1;
  const vmin = Math.min(...todos, 0) * 0.9;
  const W = 380;
  const H = 164;
  const PL = 8;
  const PR = 8;
  const PT = 14;
  const PB = 22;
  const n = serie.length;
  const X = (i: number) => (n === 1 ? W / 2 : PL + (i * (W - PL - PR)) / (n - 1));
  const Y = (v: number) => PT + ((vmax - v) / (vmax - vmin || 1)) * (H - PT - PB);

  const renderLinha = (campo: 'custo' | 'aportes' | 'mercado', cor: string) => {
    const pts = serie
      .map((p, i) => (p[campo] == null ? null : `${X(i).toFixed(1)},${Y(p[campo]!).toFixed(1)}`))
      .filter((x): x is string => x !== null);
    if (!pts.length) return null;
    if (pts.length === 1) {
      const [cx, cy] = pts[0].split(',');
      return <circle cx={cx} cy={cy} r="4" fill={cor} />;
    }
    return (
      <polyline
        points={pts.join(' ')}
        fill="none"
        stroke={cor}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  };

  const ult = serie[serie.length - 1];

  return (
    <div className="space-y-3">
      <div className="salro-chart-area">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto block text-[var(--muted)]"
          role="img"
          aria-label="Evolução do patrimônio"
        >
          <line
            x1={PL}
            y1={H - PB}
            x2={W - PR}
            y2={H - PB}
            stroke="currentColor"
            opacity="0.2"
          />
          <text x={PL} y={PT - 2} fontSize="9.5" fill="currentColor" opacity="0.7">
            {fmtMil(maxRaw)}
          </text>
          {renderLinha('aportes', '#94a3b8')}
          {renderLinha('custo', '#4E7CA6')}
          {renderLinha('mercado', '#0B7A55')}
          <text x={PL} y={H - 5} fontSize="9.5" fill="currentColor" opacity="0.7">
            {mesRotulo(serie[0].mes)}
          </text>
          <text
            x={W - PR}
            y={H - 5}
            fontSize="9.5"
            fill="currentColor"
            opacity="0.7"
            textAnchor="end"
          >
            {mesRotulo(ult.mes)}
          </text>
        </svg>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs tabular-nums">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#4E7CA6]" />
          A custo: <strong className="text-[var(--ink-strong)]">{maskText(fmt(ult.custo))}</strong>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#94a3b8]" />
          Aportes líquidos: <strong className="text-[var(--ink-strong)]">{maskText(fmt(ult.aportes))}</strong>
        </span>
        {ult.mercado != null && (
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0B7A55]" />
            A mercado (est.): <strong className="text-[var(--ink-strong)]">{maskText(fmt(ult.mercado))}</strong>
          </span>
        )}
      </div>
    </div>
  );
}

export function DividendsBarChart({
  meses,
  media,
  hasCiclo,
  maskText,
}: {
  meses: Array<{ k: string; v: number; rot: string; intervalo: string; hist: boolean }>;
  media: number;
  hasCiclo: boolean;
  maskText: (s: string) => string;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const maxV = Math.max(...meses.map((m) => m.v), 0);
  const W = 380;
  const BH = 108;
  const BY = 20;
  const bw = 21;
  const gap = (W - 12 * bw) / 13;
  const selItem = selected !== null ? meses[selected] : null;

  return (
    <div className="space-y-2.5">
      <div className="salro-chart-area">
        <svg
          viewBox={`0 0 ${W} 168`}
          className="w-full h-auto block text-[var(--muted)]"
          role="img"
          aria-label="Gráfico de barras dos proventos dos últimos 12 meses"
        >
          {meses.map((m, i) => {
            const x = gap + i * (bw + gap);
            const h = maxV ? Math.round((m.v / maxV) * BH) : 0;
            const y = BY + BH - h;
            const vt =
              m.v >= 1000
                ? (m.v / 1000).toFixed(1).replace('.', ',') + 'k'
                : String(Math.round(m.v));
            const isSel = selected === i;
            return (
              <g
                key={m.k}
                className="cursor-pointer"
                onClick={() => setSelected(isSel ? null : i)}
              >
                {m.v > 0 ? (
                  <>
                    <rect
                      x={x.toFixed(1)}
                      y={y}
                      width={bw}
                      height={Math.max(3, h)}
                      rx="4"
                      fill={isSel ? '#CD9264' : '#0B7A55'}
                      opacity={selected !== null && !isSel ? 0.5 : 1}
                    />
                    <text
                      x={(x + bw / 2).toFixed(1)}
                      y={y - 4}
                      fontSize="8.5"
                      textAnchor="middle"
                      fill="currentColor"
                    >
                      {vt}
                    </text>
                  </>
                ) : (
                  <rect
                    x={x.toFixed(1)}
                    y={BY + BH - 2}
                    width={bw}
                    height="2"
                    rx="1"
                    fill="currentColor"
                    opacity="0.22"
                  />
                )}
                <text
                  x={(x + bw / 2).toFixed(1)}
                  y={BY + BH + 16}
                  fontSize="8.5"
                  textAnchor="middle"
                  fill="currentColor"
                  fontWeight={isSel ? '700' : '400'}
                >
                  {m.rot.slice(0, 3)}
                </text>
              </g>
            );
          })}
          {media > 0 && maxV > 0 && (
            <>
              <line
                x1="0"
                y1={BY + BH - Math.round((media / maxV) * BH)}
                x2={W}
                y2={BY + BH - Math.round((media / maxV) * BH)}
                stroke="currentColor"
                strokeWidth="1.2"
                strokeDasharray="5 4"
                opacity="0.7"
              />
              <text
                x={W - 2}
                y={BY + BH - Math.round((media / maxV) * BH) - 4}
                fontSize="8.5"
                textAnchor="end"
                fill="currentColor"
                fontWeight="600"
              >
                média {fmt(media)}
              </text>
            </>
          )}
          <line
            x1="0"
            y1={BY + BH}
            x2={W}
            y2={BY + BH}
            stroke="currentColor"
            strokeWidth="0.7"
            opacity="0.25"
          />
        </svg>
      </div>
      <p className="text-xs text-[var(--muted)] min-h-[18px] tabular-nums">
        {selItem ? (
          <>
            <strong className="text-[var(--ink-strong)]">
              {selItem.rot}
              {hasCiclo ? ` (${selItem.intervalo})` : ''}
            </strong>
            :{' '}
            {selItem.v > 0
              ? `${maskText(fmt(selItem.v))} em proventos`
              : `nenhum provento lançado neste ${hasCiclo ? 'período' : 'mês'}.`}
          </>
        ) : (
          'Toque numa barra para ver o valor do período. A linha tracejada indica a média mensal.'
        )}
      </p>
    </div>
  );
}
