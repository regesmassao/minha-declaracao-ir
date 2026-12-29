import { useState } from 'react';
import {
  ArrowLeft,
  Bell,
  RefreshCw,
  Scale,
  Search,
  Target,
  Trash2,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  applyQuotesToAssets,
  fetchBrapiQuotes,
  parseAnunciados,
  parseBrapiQuotes,
  parseCmpQuote,
} from '@/lib/brapi';
import {
  assetById,
  buildEvolutionSeries,
  calcularRebalanceamento,
  rebCfg,
  serieProv12,
} from '@/lib/calculations';
import { cicloInicio, periodoAtualRotulo, periodoChaveAtual, periodoChaveDe, periodoIntervalo, periodoIntervaloDeChave } from '@/lib/cycle';
import { fmt, formatarPorcento, hojeISO, normTicker, num, pct } from '@/lib/format';
import { registrarSnapshotNoEstado, saveCotAutoTimestamp } from '@/lib/storage';
import {
  ASSET_TYPES,
  CLASSES,
  CORES_CLASSE,
  type AssetType,
  type CompareAssetData,
  type Position,
  type RebalanceConfig,
  type RebalanceResult,
} from '@/lib/types';
import { DividendsBarChart, DonutChart, EvolutionChart, TreemapChart } from '@/components/Charts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Input, Label, Progress, Select } from '@/components/ui/controls';

export function PanelWrapper({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-3 animate-salro-enter">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl text-sm font-semibold text-[var(--ink-strong)] bg-[var(--surface)] border border-[var(--border)] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar
      </button>
      <h2 className="text-lg font-bold tracking-tight text-[var(--ink-strong)]">{title}</h2>
      {children}
    </div>
  );
}

export function EvolucaoPanel({ onBack }: { onBack: () => void }) {
  const { state, cicloCloseDay, maskText } = useApp();
  const serie = buildEvolutionSeries(state, cicloCloseDay);

  return (
    <PanelWrapper title="Evolução do patrimônio" onBack={onBack}>
      <Card>
        <CardContent>
          {!serie.length ? (
            <p className="text-sm text-[var(--muted)] text-center py-8">
              Sem operações ainda — a evolução aparece quando houver lançamentos.
            </p>
          ) : (
            <>
              <EvolutionChart serie={serie} maskText={maskText} />
              <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">
                Custo e aportes são recalculados das suas operações{' '}
                {cicloCloseDay
                  ? `período a período pelo seu ciclo (${periodoAtualRotulo(cicloCloseDay)}). A linha verde (mercado, ESTIMATIVA) usa as fotos salvas a cada atualização de cotações, por mês do calendário.`
                  : 'mês a mês. A linha verde (mercado, ESTIMATIVA) usa as fotos salvas a cada atualização de cotações.'}
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </PanelWrapper>
  );
}

export function AportesPanel({ onBack }: { onBack: () => void }) {
  const { state, cicloCloseDay, maskText } = useApp();
  const chaveAtual = periodoChaveAtual(cicloCloseDay);
  const meses = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Number(chaveAtual.slice(0, 4)), Number(chaveAtual.slice(5, 7)) - 1 - i, 1);
    const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const fim = periodoIntervalo(d.getFullYear(), d.getMonth(), cicloCloseDay).fim;
    const ap = state.operations
      .filter((o) => o.side === 'compra' && periodoChaveDe(o.date, cicloCloseDay) === chave)
      .reduce((s, o) => s + (Number(o.qty) || 0) * (Number(o.price) || 0) + (Number(o.fees) || 0), 0);
    const opsAte = state.operations.filter((o) => o.date <= fim);
    const posAte: Record<string, { qty: number; cost: number; pm: number }> = {};
    opsAte
      .slice()
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
      .forEach((op) => {
        if (!posAte[op.assetId]) posAte[op.assetId] = { qty: 0, cost: 0, pm: 0 };
        const p = posAte[op.assetId];
        const q = Number(op.qty) || 0;
        const pr = Number(op.price) || 0;
        const f = Number(op.fees) || 0;
        if (op.side === 'compra') {
          p.cost += q * pr + f;
          p.qty += q;
        } else {
          p.cost -= q * p.pm;
          p.qty -= q;
          if (p.qty < 1e-9) {
            p.qty = 0;
            p.cost = 0;
          }
        }
        p.pm = p.qty > 0 ? p.cost / p.qty : 0;
      });
    const tot = Object.keys(posAte).reduce((s, id) => s + posAte[id].cost, 0);
    meses.push({
      chave,
      rotulo: `${d.getMonth() + 1}/${d.getFullYear()}`,
      intervalo: periodoIntervaloDeChave(chave, cicloCloseDay),
      ap,
      tot,
    });
  }

  return (
    <PanelWrapper title="Aportes e evolução (12 períodos)" onBack={onBack}>
      <Card>
        <CardContent className="space-y-3">
          {cicloCloseDay && (
            <p className="text-xs text-[var(--muted)]">
              Somando pelo seu ciclo (início dia {cicloInicio()}, fechamento dia {cicloCloseDay}).
              Período atual: <strong className="text-[var(--ink-strong)]">{periodoAtualRotulo(cicloCloseDay)}</strong>.
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                  <th className="py-2 text-left font-semibold">{cicloCloseDay ? 'Período' : 'Mês'}</th>
                  <th className="py-2 text-right font-semibold">Aportes</th>
                  <th className="py-2 text-right font-semibold">% do total</th>
                  <th className="py-2 text-right font-semibold">Total investido</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-soft)]">
                {meses.map((m) => (
                  <tr key={m.chave}>
                    <td className="py-2.5 text-left text-[var(--ink-strong)]">
                      {m.rotulo}
                      {cicloCloseDay && (
                        <span className="block text-[11px] text-[var(--muted)]">{m.intervalo}</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">{maskText(fmt(m.ap))}</td>
                    <td className="py-2.5 text-right text-[var(--muted)]">
                      {maskText(formatarPorcento(m.ap, m.tot) || '—')}
                    </td>
                    <td className="py-2.5 text-right font-medium text-[var(--ink-strong)]">
                      {maskText(fmt(m.tot))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </PanelWrapper>
  );
}

export function RebalancePanel({
  onBack,
  autoRun = false,
}: {
  onBack: () => void;
  autoRun?: boolean;
}) {
  const { state, updateState, maskText } = useApp();
  const initialCfg = rebCfg(state);
  const [aporte, setAporte] = useState(String(initialCfg.aporte));
  const [alvos, setAlvos] = useState({
    acao: String(initialCfg.alvos.acao),
    fii: String(initialCfg.alvos.fii),
    etf: String(initialCfg.alvos.etf),
    tesouro: String(initialCfg.alvos.tesouro),
  });
  const [resultado, setResultado] = useState<RebalanceResult | null>(() =>
    autoRun ? calcularRebalanceamento(state, initialCfg) : null,
  );
  const [msg, setMsg] = useState<string | null>(null);

  const buildCfg = (): RebalanceConfig => ({
    aporte: Number(aporte) || 0,
    alvos: {
      acao: Number(alvos.acao) || 0,
      fii: Number(alvos.fii) || 0,
      etf: Number(alvos.etf) || 0,
      tesouro: Number(alvos.tesouro) || 0,
    },
  });

  const handleSave = (nextCfg: RebalanceConfig) => {
    updateState((prev) => ({ ...prev, rebalance: nextCfg }));
  };

  const handleAnalyze = () => {
    const cfg = buildCfg();
    handleSave(cfg);
    const res = calcularRebalanceamento(state, cfg);
    if (!res) {
      setResultado(null);
      setMsg('Lance suas operações e informe um valor de aporte e alvos maiores que zero.');
      return;
    }
    setMsg(null);
    setResultado(res);
  };

  return (
    <PanelWrapper title="Rebalanceamento — onde aportar" onBack={onBack}>
      <Card>
        <CardHeader>
          <CardDescription>
            Defina sua alocação-alvo por classe e o próximo aporte. A sugestão usa o valor a mercado
            (ESTIMATIVA; sem cotação, usa o custo) e ajusta só com aportes novos, sem vender nada.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="reb-aporte">Próximo aporte (R$)</Label>
              <Input
                id="reb-aporte"
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                value={aporte}
                onChange={(e) => setAporte(e.target.value)}
                onBlur={() => handleSave(buildCfg())}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {ASSET_TYPES.map((tp) => (
                <div key={tp}>
                  <Label htmlFor={`reb-${tp}`}>{CLASSES[tp]} (%)</Label>
                  <Input
                    id={`reb-${tp}`}
                    type="number"
                    step="1"
                    min="0"
                    max="100"
                    inputMode="decimal"
                    value={alvos[tp]}
                    onChange={(e) => setAlvos((p) => ({ ...p, [tp]: e.target.value }))}
                    onBlur={() => handleSave(buildCfg())}
                  />
                </div>
              ))}
            </div>
          </div>
          <Button onClick={handleAnalyze} className="w-full sm:w-auto">
            <Target className="w-4 h-4" />
            Analisar próximo aporte
          </Button>
          {msg && <p className="text-sm text-[var(--muted)]">{msg}</p>}

          {resultado && (
            <div className="space-y-5 pt-3 border-t border-[var(--border-soft)]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[var(--surface-subtle)] p-4">
                  <p className="text-xs font-semibold text-[var(--muted)] mb-2 text-center">Atual</p>
                  <DonutChart
                    titulo="Atual"
                    maskText={maskText}
                    partes={ASSET_TYPES.map((t) => ({
                      rotulo: CLASSES[t],
                      valor: resultado.porTipo[t] || 0,
                      cor: CORES_CLASSE[t],
                    }))}
                  />
                </div>
                <div className="rounded-xl bg-[var(--surface-subtle)] p-4">
                  <p className="text-xs font-semibold text-[var(--muted)] mb-2 text-center">Alvo</p>
                  <DonutChart
                    titulo="Alvo"
                    maskText={maskText}
                    partes={ASSET_TYPES.map((t) => ({
                      rotulo: CLASSES[t],
                      valor: resultado.alvos[t] || 0,
                      cor: CORES_CLASSE[t],
                    }))}
                  />
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold text-[var(--ink-strong)] mb-2">
                  Classes: atual → alvo → depois deste aporte
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                        <th className="py-2 text-left font-semibold">Classe</th>
                        <th className="py-2 text-right font-semibold">Atual</th>
                        <th className="py-2 text-right font-semibold">Alvo</th>
                        <th className="py-2 text-right font-semibold">Depois</th>
                        <th className="py-2 text-right font-semibold">Vai receber</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-soft)]">
                      {ASSET_TYPES.map((t) => {
                        const atualP = resultado.total ? (resultado.porTipo[t] / resultado.total) * 100 : 0;
                        const alvoP = (resultado.alvos[t] / resultado.somaAlvo) * 100;
                        const depoisP = resultado.novoTotal
                          ? ((resultado.porTipo[t] + resultado.verba[t]) / resultado.novoTotal) * 100
                          : 0;
                        return (
                          <tr key={t}>
                            <td className="py-2.5 text-left font-medium text-[var(--ink-strong)]">
                              {CLASSES[t]}
                            </td>
                            <td className="py-2.5 text-right">{maskText(pct(atualP))}</td>
                            <td className="py-2.5 text-right">{maskText(pct(alvoP))}</td>
                            <td className="py-2.5 text-right font-semibold text-[var(--ink-strong)]">
                              {maskText(pct(depoisP))}
                            </td>
                            <td className="py-2.5 text-right">
                              {maskText(fmt(resultado.verba[t]))}
                              {formatarPorcento(resultado.verba[t], resultado.aporte) && (
                                <span className="block text-[11px] text-[var(--muted)]">
                                  {maskText(formatarPorcento(resultado.verba[t], resultado.aporte)!)} do aporte
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold text-[var(--ink-strong)] mb-2">
                  Sugestão de compras ({maskText(fmt(resultado.aporte))})
                </h3>
                {!resultado.sugestoes.length ? (
                  <p className="text-sm text-[var(--muted)]">
                    Nenhuma sugestão — a carteira já está equilibrada nos alvos.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--border-soft)]">
                    {resultado.sugestoes.map((x) => (
                      <div key={x.ticker} className="py-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm tabular-nums">
                          <strong className="text-[var(--ink-strong)]">{x.ticker}</strong>
                          <span>
                            {maskText(fmt(x.valor))}
                            {formatarPorcento(x.valor, resultado.aporte) && (
                              <span className="text-xs text-[var(--muted)]">
                                {' '}
                                ({maskText(formatarPorcento(x.valor, resultado.aporte)!)} do aporte)
                              </span>
                            )}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--muted)] mt-0.5 tabular-nums">
                          {x.tesouro
                            ? 'Tesouro Direto'
                            : x.qtd > 0
                              ? `≈ ${x.qtd} cotas a ${maskText(fmt(x.preco))}`
                              : `Menos de 1 cota a ${maskText(fmt(x.preco))}; junte com o próximo aporte`}
                          {' · '}
                          {x.motivos.join(' · ')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {resultado.excluidos.length > 0 && (
                <p className="text-xs text-[var(--muted)]">
                  Ficaram de fora: {resultado.excluidos.join(' ')}
                </p>
              )}

              <p className="text-xs leading-relaxed text-[var(--ink)] bg-[var(--surface-subtle)] rounded-xl p-3">
                Proventos médios hoje: <strong className="tabular-nums">{maskText(fmt(resultado.rendaMesAtual))}/mês</strong>.{' '}
                {resultado.rendaExtra >= 0.01 ? (
                  <>
                    Seguindo a sugestão, a <strong>ESTIMATIVA</strong> sobe para ≈{' '}
                    <strong className="tabular-nums">
                      {maskText(fmt(resultado.rendaMesAtual + resultado.rendaExtra))}/mês
                    </strong>{' '}
                    após um ciclo completo de pagamentos.
                  </>
                ) : (
                  'Neste aporte o foco é equilibrar as classes.'
                )}
              </p>
              <p className="text-[11.5px] text-[var(--muted)]">
                Apoio à decisão pelas suas regras — não é recomendação de investimento.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </PanelWrapper>
  );
}

export function CompararPanel({
  onBack,
  pos,
  totalCusto,
}: {
  onBack: () => void;
  pos: Record<string, Position>;
  totalCusto: number;
}) {
  const { state, brapiToken, maskText } = useApp();
  const [tickerA, setTickerA] = useState('');
  const [tickerB, setTickerB] = useState('');
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [result, setResult] = useState<{
    A: CompareAssetData;
    B: CompareAssetData;
    nota: string;
  } | null>(null);

  const cmpDeCarteira = (ticker: string) => {
    const a = state.assets.find((x) => x.ticker === ticker);
    if (!a || a.type === 'tesouro') return null;
    const p = pos[a.id];
    if (!p || !(p.qty > 0)) return null;
    const corte = new Date();
    corte.setMonth(corte.getMonth() - 12);
    const corteS = corte.toISOString().slice(0, 10);
    const pv12 = state.proceeds
      .filter((x) => x.assetId === a.id && x.date > corteS)
      .reduce((t, x) => t + (Number(x.value) || 0), 0);
    const q = state.quotes[a.id];
    const preco = q && Number(q.value) > 0 ? Number(q.value) : null;
    return {
      pm: p.pm,
      fatia: totalCusto ? (p.cost / totalCusto) * 100 : 0,
      dyCusto: p.cost > 0 ? (pv12 / p.cost) * 100 : 0,
      precoSalvo: preco,
      dpaSalvo: p.qty > 0 ? pv12 / p.qty : 0,
    };
  };

  const enrich = (M: CompareAssetData): CompareAssetData => {
    const dy = M.preco && M.dpa12 > 0 ? (M.dpa12 / M.preco) * 100 : null;
    const teto = M.dpa12 > 0 ? M.dpa12 / 0.06 : null;
    const margem = teto && M.preco ? (teto / M.preco - 1) * 100 : null;
    return { ...M, dy, teto, margem };
  };

  const handleCompare = async () => {
    const tA = normTicker(tickerA);
    const tB = normTicker(tickerB);
    setTickerA(tA);
    setTickerB(tB);
    const re = /^[A-Z]{4,5}[0-9]{1,2}$/;
    if (!re.test(tA) || !re.test(tB)) {
      setErro('Digite dois códigos válidos da B3 — ex.: BBSE3, MXRF11, TAEE11.');
      setResult(null);
      return;
    }
    if (tA === tB) {
      setErro('Escolha dois ativos diferentes.');
      setResult(null);
      return;
    }
    setErro(null);
    const cartA = cmpDeCarteira(tA);
    const cartB = cmpDeCarteira(tB);

    const viaCarteira = (nota: string) => {
      setResult({
        A: enrich({ ticker: tA, preco: cartA?.precoSalvo || null, dpa12: cartA?.dpaSalvo || 0, npag: 0, ult: null, varDia: null, min52: null, max52: null, cart: cartA }),
        B: enrich({ ticker: tB, preco: cartB?.precoSalvo || null, dpa12: cartB?.dpaSalvo || 0, npag: 0, ult: null, varDia: null, min52: null, max52: null, cart: cartB }),
        nota,
      });
    };

    if (!brapiToken) {
      if (cartA?.precoSalvo && cartB?.precoSalvo) {
        viaCarteira('Sem token da brapi salvo — comparando só com os dados locais da sua carteira.');
        return;
      }
      setErro('Para comparar qualquer ativo da B3, salve seu token da brapi.dev em Ajustes.');
      setResult(null);
      return;
    }

    setLoading(true);
    try {
      const json = await fetchBrapiQuotes([tA, tB], brapiToken, true);
      const A = parseCmpQuote(json, tA);
      const B = parseCmpQuote(json, tB);
      if (!A || !B) {
        const falta = !A ? tA : tB;
        if (cartA?.precoSalvo && cartB?.precoSalvo) {
          viaCarteira(`A brapi não retornou ${falta}; comparei com os dados locais da carteira.`);
        } else {
          setErro(`Não encontrei ${falta} na brapi.dev. Confira o código.`);
          setResult(null);
        }
        return;
      }
      setResult({
        A: enrich({ ...A, cart: cartA }),
        B: enrich({ ...B, cart: cartB }),
        nota: `Cotações e proventos via brapi.dev${A.hora ? ` (${A.hora})` : ''}.`,
      });
    } catch {
      if (cartA?.precoSalvo && cartB?.precoSalvo) {
        viaCarteira('A busca na brapi falhou; comparei com os dados locais da carteira.');
      } else {
        setErro('Não consegui buscar na brapi.dev agora. Confira a internet e tente de novo.');
        setResult(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const renderVerdict = () => {
    if (!result) return null;
    const { A, B } = result;
    if (A.dpa12 <= 0 || B.dpa12 <= 0) {
      const sem = A.dpa12 <= 0 ? A.ticker : B.ticker;
      return `Sem proventos de ${sem} nos últimos 12 meses — não dá para definir DY e preço teto.`;
    }
    let pa = 0;
    let pb = 0;
    const motivos: string[] = [];
    if (A.dy != null && B.dy != null && A.dy !== B.dy) {
      if (A.dy > B.dy) {
        pa++;
        motivos.push(`DY maior: ${A.ticker}`);
      } else {
        pb++;
        motivos.push(`DY maior: ${B.ticker}`);
      }
    }
    if (A.margem != null && B.margem != null && A.margem !== B.margem) {
      if (A.margem > B.margem) {
        pa++;
        motivos.push(`Mais folga até o teto: ${A.ticker}`);
      } else {
        pb++;
        motivos.push(`Mais folga até o teto: ${B.ticker}`);
      }
    }
    if (A.teto && A.preco) {
      if (A.preco <= A.teto) pa++;
      else pb++;
    }
    if (B.teto && B.preco) {
      if (B.preco <= B.teto) pb++;
      else pa++;
    }
    if (pa === pb) {
      return 'Empate técnico pelos critérios de renda. Desempate pela classe abaixo do alvo no rebalanceamento.';
    }
    const g = pa > pb ? A : B;
    return `${g.ticker} está mais atrativo pelos critérios de renda${motivos.length ? ` · ${motivos.join(' · ')}` : ''}.`;
  };

  return (
    <PanelWrapper title="Comparar ativos (X × Y)" onBack={onBack}>
      <Card>
        <CardHeader>
          <CardDescription>
            Digite qualquer código da B3 para comparar cotação, DY 12m, preço teto (6%) e margem de segurança.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="cmp-a">Ativo X</Label>
              <Input
                id="cmp-a"
                placeholder="Ex.: BBSE3"
                value={tickerA}
                onChange={(e) => setTickerA(e.target.value.toUpperCase())}
                autoCapitalize="characters"
              />
            </div>
            <div>
              <Label htmlFor="cmp-b">Ativo Y</Label>
              <Input
                id="cmp-b"
                placeholder="Ex.: MXRF11"
                value={tickerB}
                onChange={(e) => setTickerB(e.target.value.toUpperCase())}
                autoCapitalize="characters"
              />
            </div>
          </div>
          <Button onClick={() => void handleCompare()} disabled={loading} className="w-full sm:w-auto">
            <Scale className="w-4 h-4" />
            {loading ? 'Comparando…' : 'Comparar'}
          </Button>
          {erro && (
            <p className="rounded-xl bg-[#b3261e]/10 border border-[#b3261e]/25 px-3.5 py-2.5 text-sm text-[var(--neg)]">
              {erro}
            </p>
          )}
          {result && (
            <div className="space-y-3 pt-2 border-t border-[var(--border-soft)]">
              <p className="text-xs text-[var(--muted)]">{result.nota}</p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                      <th className="py-2 text-left font-semibold">Indicador</th>
                      <th className="py-2 text-right font-semibold">{result.A.ticker}</th>
                      <th className="py-2 text-right font-semibold">{result.B.ticker}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-soft)]">
                    <tr>
                      <td className="py-2 text-left">Cotação atual</td>
                      <td className="py-2 text-right">{result.A.preco ? maskText(fmt(result.A.preco)) : '—'}</td>
                      <td className="py-2 text-right">{result.B.preco ? maskText(fmt(result.B.preco)) : '—'}</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-left">Variação no dia</td>
                      <td className="py-2 text-right">{result.A.varDia != null ? maskText(pct(result.A.varDia)) : '—'}</td>
                      <td className="py-2 text-right">{result.B.varDia != null ? maskText(pct(result.B.varDia)) : '—'}</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-left">DY (12 meses)</td>
                      <td className="py-2 text-right font-semibold">{result.A.dy != null ? maskText(pct(result.A.dy)) : '—'}</td>
                      <td className="py-2 text-right font-semibold">{result.B.dy != null ? maskText(pct(result.B.dy)) : '—'}</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-left">Proventos por cota (12m)</td>
                      <td className="py-2 text-right">{result.A.dpa12 > 0 ? maskText(fmt(result.A.dpa12)) : '—'}</td>
                      <td className="py-2 text-right">{result.B.dpa12 > 0 ? maskText(fmt(result.B.dpa12)) : '—'}</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-left">Preço teto (6%)</td>
                      <td className="py-2 text-right">{result.A.teto ? maskText(fmt(result.A.teto)) : '—'}</td>
                      <td className="py-2 text-right">{result.B.teto ? maskText(fmt(result.B.teto)) : '—'}</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-left">Margem até o teto</td>
                      <td className="py-2 text-right">{result.A.margem != null ? maskText(pct(result.A.margem)) : '—'}</td>
                      <td className="py-2 text-right">{result.B.margem != null ? maskText(pct(result.B.margem)) : '—'}</td>
                    </tr>
                    {(result.A.cart || result.B.cart) && (
                      <>
                        <tr>
                          <td className="py-2 text-left">Seu preço médio</td>
                          <td className="py-2 text-right">{result.A.cart ? maskText(fmt(result.A.cart.pm)) : '—'}</td>
                          <td className="py-2 text-right">{result.B.cart ? maskText(fmt(result.B.cart.pm)) : '—'}</td>
                        </tr>
                        <tr>
                          <td className="py-2 text-left">DY sobre seu custo</td>
                          <td className="py-2 text-right">{result.A.cart ? maskText(pct(result.A.cart.dyCusto)) : '—'}</td>
                          <td className="py-2 text-right">{result.B.cart ? maskText(pct(result.B.cart.dyCusto)) : '—'}</td>
                        </tr>
                        <tr>
                          <td className="py-2 text-left">Fatia na carteira</td>
                          <td className="py-2 text-right">{result.A.cart ? maskText(pct(result.A.cart.fatia)) : '—'}</td>
                          <td className="py-2 text-right">{result.B.cart ? maskText(pct(result.B.cart.fatia)) : '—'}</td>
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              </div>
              <p className="rounded-xl bg-[var(--surface-subtle)] p-3 text-xs leading-relaxed text-[var(--ink-strong)]">
                {renderVerdict()}
              </p>
              <p className="text-[11.5px] text-[var(--muted)]">
                Preço teto = provento 12m ÷ 6% ao ano. Estimativa informativa — não é recomendação de investimento.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </PanelWrapper>
  );
}

export function ProventosPanel({
  onBack,
  totMerc,
  totalCusto,
  pos,
  pbA,
  pvTot,
}: {
  onBack: () => void;
  totMerc: number;
  totalCusto: number;
  pos: Record<string, Position>;
  pbA: Record<string, number>;
  pvTot: number;
}) {
  const { state, maskText } = useApp();
  const porAno: Record<string, number> = {};
  for (const p of state.proceeds) {
    const y = p.date.slice(0, 4);
    porAno[y] = (porAno[y] || 0) + (Number(p.value) || 0);
  }
  const corte = new Date();
  corte.setMonth(corte.getMonth() - 12);
  const corteS = corte.toISOString().slice(0, 10);
  const ult12 = state.proceeds
    .filter((p) => p.date > corteS)
    .reduce((s, p) => s + (Number(p.value) || 0), 0);
  const yoc = totalCusto ? (pvTot / totalCusto) * 100 : 0;

  return (
    <PanelWrapper title="Proventos por ano e por ativo" onBack={onBack}>
      <Card>
        <CardContent className="space-y-4">
          {!state.proceeds.length ? (
            <p className="text-sm text-[var(--muted)] text-center py-8">Nenhum provento lançado ainda.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                      <th className="py-2 text-left font-semibold">Ano</th>
                      <th className="py-2 text-right font-semibold">Proventos</th>
                      <th className="py-2 text-right font-semibold">% do patrimônio (est.)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-soft)]">
                    {Object.keys(porAno)
                      .sort()
                      .map((y) => (
                        <tr key={y}>
                          <td className="py-2 text-left font-semibold text-[var(--ink-strong)]">{y}</td>
                          <td className="py-2 text-right">{maskText(fmt(porAno[y]))}</td>
                          <td className="py-2 text-right text-[var(--muted)]">
                            {maskText(formatarPorcento(porAno[y], totMerc) || '—')}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
                <div className="rounded-xl bg-[var(--surface-subtle)] p-3">
                  <span className="text-[var(--muted)]">Média mensal (12m)</span>
                  <p className="text-base font-bold text-[var(--ink-strong)] mt-0.5">
                    {maskText(fmt(ult12 / 12))}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--surface-subtle)] p-3">
                  <span className="text-[var(--muted)]">Rendimento s/ custo</span>
                  <p className="text-base font-bold text-[var(--ink-strong)] mt-0.5">
                    {maskText(pct(yoc))}
                  </p>
                </div>
              </div>
              <div>
                <h3 className="text-sm font-bold text-[var(--ink-strong)] mb-2">Por ativo</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs tabular-nums">
                    <tbody className="divide-y divide-[var(--border-soft)]">
                      {Object.keys(pbA)
                        .sort((x, y) => pbA[y] - pbA[x])
                        .map((id) => {
                          const a = assetById(state.assets, id);
                          const c = pos[id]?.cost || 0;
                          return (
                            <tr key={id}>
                              <td className="py-2 text-left font-medium text-[var(--ink-strong)]">
                                {a ? a.ticker : '?'}
                              </td>
                              <td className="py-2 text-right">{maskText(fmt(pbA[id]))}</td>
                              <td className="py-2 text-right text-[var(--muted)]">
                                {c ? maskText(pct((pbA[id] / c) * 100)) : '—'}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </PanelWrapper>
  );
}

export function ProvMesPanel({ onBack }: { onBack: () => void }) {
  const { state, updateState, cicloCloseDay, showToast, maskText } = useApp();
  const metaAtual = state.metaRenda == null ? 500 : Number(state.metaRenda) || 0;
  const [metaInput, setMetaInput] = useState(String(metaAtual));
  const meses = serieProv12(state, cicloCloseDay);
  const ult12 = meses.reduce((t, m) => t + m.v, 0);
  const media = ult12 / 12;
  const prog = metaAtual > 0 ? Math.min(100, (media / metaAtual) * 100) : 0;

  const porAno: Record<string, number> = {};
  const histAnos = new Set<string>();
  for (const k of Object.keys(state.histProventos || {})) {
    const a = k.slice(0, 4);
    histAnos.add(a);
    porAno[a] = (porAno[a] || 0) + state.histProventos[k];
  }
  for (const p of state.proceeds) {
    const a = p.date.slice(0, 4);
    if (histAnos.has(a)) continue;
    porAno[a] = (porAno[a] || 0) + (Number(p.value) || 0);
  }
  const anos = Object.keys(porAno).sort();

  const temDados = state.proceeds.length > 0 || Object.keys(state.histProventos || {}).length > 0;

  return (
    <PanelWrapper title="Mês a mês e meta de renda" onBack={onBack}>
      <Card>
        <CardContent className="space-y-5">
          {!temDados ? (
            <p className="text-sm text-[var(--muted)] text-center py-8">Nenhum provento lançado ainda.</p>
          ) : (
            <>
              <div>
                <p className="text-sm text-[var(--ink-strong)] mb-3 tabular-nums">
                  Últimos 12 {cicloCloseDay ? 'períodos' : 'meses'} ({meses[0].rot} a {meses[11].rot}) · total{' '}
                  <strong>{maskText(fmt(ult12))}</strong>
                </p>
                <DividendsBarChart
                  meses={meses}
                  media={media}
                  hasCiclo={!!cicloCloseDay}
                  maskText={maskText}
                />
              </div>

              <div className="space-y-3 pt-3 border-t border-[var(--border-soft)]">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--ink-strong)]">Meta de renda mensal</h3>
                  <span className="text-sm font-bold text-[var(--ink-strong)] tabular-nums">
                    {maskText(pct(prog))}
                  </span>
                </div>
                <Progress value={prog} label="Progresso da meta de renda mensal" />
                <p className="text-xs text-[var(--muted)] tabular-nums">
                  Média atual: <strong className="text-[var(--ink-strong)]">{maskText(fmt(media))}/mês</strong>{' '}
                  de {maskText(fmt(metaAtual))}
                  {metaAtual > media
                    ? ` · faltam ${maskText(fmt(metaAtual - media))}/mês`
                    : ' · meta atingida'}
                </p>
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Label htmlFor="meta-renda-input">Meta mensal (R$)</Label>
                    <Input
                      id="meta-renda-input"
                      type="number"
                      step="10"
                      min="0"
                      inputMode="decimal"
                      value={metaInput}
                      onChange={(e) => setMetaInput(e.target.value)}
                    />
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      const v = Number(metaInput) || 0;
                      updateState((prev) => ({ ...prev, metaRenda: v }));
                      showToast(`Meta de renda salva: ${fmt(v)}/mês.`);
                    }}
                  >
                    Salvar
                  </Button>
                </div>
              </div>

              {anos.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-[var(--border-soft)]">
                  <h3 className="text-sm font-bold text-[var(--ink-strong)]">Totais por ano</h3>
                  <div className="divide-y divide-[var(--border-soft)] text-sm tabular-nums">
                    {anos
                      .slice()
                      .reverse()
                      .map((a) => {
                        const idx = anos.indexOf(a);
                        const ant = idx > 0 ? anos[idx - 1] : null;
                        const cresc = ant && porAno[ant] > 0 ? (porAno[a] / porAno[ant] - 1) * 100 : null;
                        return (
                          <div key={a} className="flex items-center justify-between py-2">
                            <span className="font-semibold text-[var(--ink-strong)]">{a}</span>
                            <span>
                              {maskText(fmt(porAno[a]))}
                              {cresc !== null && (
                                <span
                                  className={`ml-2 text-xs font-medium ${
                                    cresc >= 0 ? 'text-[var(--pos)]' : 'text-[var(--neg)]'
                                  }`}
                                >
                                  {cresc >= 0 ? '+' : ''}
                                  {maskText(pct(cresc))} vs {ant}
                                </span>
                              )}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </PanelWrapper>
  );
}

export function ProxProventosPanel({
  onBack,
  pos,
}: {
  onBack: () => void;
  pos: Record<string, Position>;
}) {
  const { state, updateState, brapiToken, cicloCloseDay, maskText } = useApp();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const mediaSerie = serieProv12(state, cicloCloseDay).reduce((t, m) => t + m.v, 0) / 12;
  const corte = new Date();
  corte.setMonth(corte.getMonth() - 12);
  const corteS = corte.toISOString().slice(0, 10);
  const porAtivo: Record<string, number> = {};
  for (const p of state.proceeds) {
    if (p.date > corteS) porAtivo[p.assetId] = (porAtivo[p.assetId] || 0) + (Number(p.value) || 0);
  }
  const ids = Object.keys(porAtivo)
    .filter((id) => porAtivo[id] > 0)
    .sort((a, b) => porAtivo[b] - porAtivo[a]);
  const tot12 = ids.reduce((t, x) => t + porAtivo[x], 0);

  const buscarAnunciados = async () => {
    if (!brapiToken) {
      setMsg('Salve seu token da brapi.dev em Ajustes para buscar proventos anunciados.');
      return;
    }
    const alvo = state.assets.filter((a) => a.type !== 'tesouro' && pos[a.id]?.qty > 0);
    if (!alvo.length) {
      setMsg('Nenhuma posição em bolsa para consultar.');
      return;
    }
    setLoading(true);
    setMsg(null);
    try {
      const qtyMap: Record<string, number> = {};
      for (const a of alvo) qtyMap[a.ticker] = pos[a.id].qty;
      const json = await fetchBrapiQuotes(
        alvo.map((a) => a.ticker),
        brapiToken,
        true,
      );
      const ini = new Date();
      ini.setHours(0, 0, 0, 0);
      const itens = parseAnunciados(json, qtyMap, ini.getTime());
      const total = itens.reduce((t, i) => t + i.total, 0);
      updateState((prev) => ({
        ...prev,
        anunciados: { quando: new Date().toLocaleDateString('pt-BR'), itens, total },
      }));
    } catch {
      setMsg('Não consegui buscar os proventos anunciados agora. Tente de novo mais tarde.');
    } finally {
      setLoading(false);
    }
  };

  const an = state.anunciados;

  return (
    <PanelWrapper title="Próximos proventos" onBack={onBack}>
      <Card>
        <CardContent className="space-y-4">
          <div className="rounded-xl bg-[var(--surface-subtle)] p-4 tabular-nums">
            <span className="text-xs text-[var(--muted)]">Expectativa mensal (média 12m, ESTIMATIVA)</span>
            <p className="text-2xl font-bold text-[var(--ink-strong)] mt-0.5">
              {maskText(fmt(mediaSerie))}/mês
            </p>
          </div>

          {ids.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[var(--ink-strong)]">Pelos lançamentos por ativo</h3>
              <div className="divide-y divide-[var(--border-soft)]">
                {ids.map((id) => {
                  const a = assetById(state.assets, id);
                  return (
                    <div key={id} className="flex items-center justify-between py-2.5 text-sm tabular-nums">
                      <span className="font-semibold text-[var(--ink-strong)]">
                        {a ? a.ticker : '?'}
                      </span>
                      <div className="text-right">
                        <span className="font-semibold">{maskText(fmt(porAtivo[id] / 12))}/mês</span>
                        <span className="block text-[11px] text-[var(--muted)]">
                          {maskText(fmt(porAtivo[id]))} em 12m
                          {formatarPorcento(porAtivo[id], tot12)
                            ? ` · ${maskText(formatarPorcento(porAtivo[id], tot12)!)}`
                            : ''}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-3 pt-3 border-t border-[var(--border-soft)]">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#0B7A55]" />
              <h3 className="text-sm font-bold text-[var(--ink-strong)]">A receber (já anunciados)</h3>
            </div>
            {an?.itens?.length ? (
              <div className="divide-y divide-[var(--border-soft)]">
                <p className="pb-2 text-sm tabular-nums">
                  Total a receber: <strong>{maskText(fmt(an.total))}</strong>{' '}
                  <span className="text-xs text-[var(--muted)]">(buscado em {an.quando})</span>
                </p>
                {an.itens.map((it, i) => (
                  <div key={`${it.ticker}-${it.pagamento}-${i}`} className="py-2.5 flex justify-between gap-2 text-xs tabular-nums">
                    <div>
                      <strong className="text-[var(--ink-strong)]">{it.ticker}</strong>
                      <span className="block text-[var(--muted)]">
                        {maskText(fmt(it.rate))}/cota × {num(it.qty)} · paga em {it.pagamento}
                      </span>
                    </div>
                    <div className="text-right">
                      <strong className="text-sm">{maskText(fmt(it.total))}</strong>
                      {formatarPorcento(it.total, an.total) && (
                        <span className="block text-[var(--muted)]">
                          {maskText(formatarPorcento(it.total, an.total)!)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--muted)]">
                {an
                  ? `Nenhum provento futuro encontrado na última busca (${an.quando}).`
                  : 'Busque na brapi os proventos já anunciados pelas suas empresas e fundos.'}
              </p>
            )}
            <Button variant="secondary" onClick={() => void buscarAnunciados()} disabled={loading}>
              <Search className="w-4 h-4" />
              {loading ? 'Buscando…' : 'Buscar anunciados (brapi)'}
            </Button>
            {msg && <p className="text-xs text-[var(--neg)]">{msg}</p>}
          </div>
        </CardContent>
      </Card>
    </PanelWrapper>
  );
}

export function AlocacaoPanel({
  onBack,
  porTipoCusto,
  ids,
  pos,
  totalCusto,
  totMerc,
  difM,
  semCot,
  onPickClass,
}: {
  onBack: () => void;
  porTipoCusto: Record<AssetType, number>;
  ids: string[];
  pos: Record<string, Position>;
  totalCusto: number;
  totMerc: number;
  difM: number;
  semCot: number;
  onPickClass: (tp: AssetType) => void;
}) {
  const { state, maskText } = useApp();
  const cont: Record<string, number> = {};
  const ops = [1, 0.82, 0.66, 0.54];
  const treeItems = ids
    .slice()
    .sort((x, y) => pos[y].cost - pos[x].cost)
    .map((id) => {
      const a = assetById(state.assets, id)!;
      cont[a.type] = (cont[a.type] || 0) + 1;
      return {
        rotulo: a.ticker,
        valor: pos[id].cost,
        cor: CORES_CLASSE[a.type] || '#4E7CA6',
        opacidade: ops[Math.min(3, cont[a.type] - 1)],
      };
    });

  return (
    <PanelWrapper title="Alocação — pizza e mapa" onBack={onBack}>
      <Card>
        <CardContent className="space-y-6">
          {!ids.length ? (
            <p className="text-sm text-[var(--muted)] text-center py-8">
              Nenhuma operação lançada ainda.
            </p>
          ) : (
            <>
              <div>
                <h3 className="text-sm font-bold text-[var(--ink-strong)] mb-3">Por classe (a custo)</h3>
                <DonutChart
                  titulo="Carteira"
                  clicavel
                  onSelect={(tp) => {
                    onPickClass(tp);
                    onBack();
                  }}
                  maskText={maskText}
                  partes={ASSET_TYPES.map((tp) => ({
                    rotulo: CLASSES[tp],
                    valor: porTipoCusto[tp],
                    cor: CORES_CLASSE[tp],
                    chave: tp,
                  }))}
                />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[var(--ink-strong)] mb-3">Mapa da carteira</h3>
                <TreemapChart itens={treeItems} />
              </div>
              <p className="text-xs leading-relaxed text-[var(--muted)] tabular-nums">
                Base das porcentagens: custo total ({maskText(fmt(totalCusto))}). A mercado (
                <strong>ESTIMATIVA</strong>
                {semCot ? `, ${semCot} sem cotação pelo custo` : ''}):{' '}
                <strong className="text-[var(--ink-strong)]">{maskText(fmt(totMerc))}</strong> · diferença:{' '}
                <strong className="text-[var(--ink-strong)]">{maskText(fmt(difM))}</strong> (
                {maskText(formatarPorcento(difM, totalCusto) || '—')}).
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </PanelWrapper>
  );
}

export function AtualizarCotacoesPanel({
  onBack,
  pos,
}: {
  onBack: () => void;
  pos: Record<string, Position>;
}) {
  const { state, updateState, brapiToken, autoQuoteNotice, setAutoQuoteNotice } = useApp();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [isErr, setIsErr] = useState(false);

  const atualizar = async () => {
    if (!brapiToken) {
      setIsErr(true);
      setMsg('Cole seu token gratuito da brapi.dev na aba Ajustes para atualizar automaticamente.');
      return;
    }
    const alvo = state.assets.filter((a) => a.type !== 'tesouro' && pos[a.id]?.qty > 0);
    if (!alvo.length) {
      setIsErr(true);
      setMsg('Nenhuma posição em ações, FIIs ou ETFs para atualizar.');
      return;
    }
    setLoading(true);
    setMsg(null);
    setIsErr(false);
    try {
      const tickers = alvo.map((a) => a.ticker);
      const json = await fetchBrapiQuotes(tickers, brapiToken, false);
      if (json.error && !json.results) {
        const err = new Error('token');
        (err as Error & { tipo?: string }).tipo = 'token';
        throw err;
      }
      const parsed = parseBrapiQuotes(json, tickers);
      const applied = applyQuotesToAssets(state.assets, state.quotes, parsed.aplicadas);
      if (applied.count > 0) {
        saveCotAutoTimestamp(Date.now());
        updateState((prev) => registrarSnapshotNoEstado({ ...prev, quotes: applied.quotes }));
      }
      const agora = new Date();
      const hhmm = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
      setAutoQuoteNotice(null);
      setMsg(
        `${applied.count} cotação(ões) atualizada(s) às ${hhmm}.` +
          (parsed.faltantes.length
            ? ` Sem retorno para: ${parsed.faltantes.join(', ')} (cotação anterior mantida).`
            : ''),
      );
    } catch (err) {
      setIsErr(true);
      const e = err as Error & { tipo?: string; status?: number };
      if (e.tipo === 'token') {
        setMsg('Token inválido ou sem permissão. Confira em Ajustes — suas cotações atuais foram mantidas.');
      } else if (e.tipo === 'http') {
        setMsg(`A brapi respondeu com erro (HTTP ${e.status}). Suas cotações atuais foram mantidas.`);
      } else {
        setMsg('Sem conexão com a brapi.dev agora. Suas cotações atuais foram mantidas.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <PanelWrapper title="Atualizar cotações" onBack={onBack}>
      <Card>
        <CardContent className="space-y-4">
          <p className="text-xs leading-relaxed text-[var(--muted)]">
            Busca cotações de ações, FIIs e ETFs na brapi.dev (~30 min de atraso no plano gratuito).
            Tesouro Direto continua manual, por valor total.
          </p>
          <Button onClick={() => void atualizar()} disabled={loading} className="w-full sm:w-auto">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Atualizando…' : 'Atualizar cotações agora'}
          </Button>
          {(msg || autoQuoteNotice) && (
            <p
              className={`rounded-xl px-3.5 py-2.5 text-sm ${
                isErr
                  ? 'bg-[#b3261e]/10 border border-[#b3261e]/25 text-[var(--neg)]'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-strong)]'
              }`}
            >
              {msg || autoQuoteNotice}
            </p>
          )}
        </CardContent>
      </Card>
    </PanelWrapper>
  );
}

export function CotacaoManualPanel({ onBack }: { onBack: () => void }) {
  const { state, updateState, confirm, showToast, maskText } = useApp();
  const [assetId, setAssetId] = useState(state.assets[0]?.id || '');
  const [date, setDate] = useState(hojeISO());
  const [valor, setValor] = useState('');

  const selectedAsset = assetById(state.assets, assetId);
  const qids = Object.keys(state.quotes).filter((id) => !!assetById(state.assets, id));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = Number(valor);
    if (!assetId || !date || !isFinite(v) || v < 0) return;
    updateState((prev) =>
      registrarSnapshotNoEstado({
        ...prev,
        quotes: {
          ...prev.quotes,
          [assetId]: { value: v, date, source: 'manual' },
        },
      }),
    );
    setValor('');
    showToast('Cotação manual salva.');
  };

  const handleDelete = async (id: string) => {
    const a = assetById(state.assets, id);
    const ok = await confirm({
      title: `Apagar cotação de ${a?.ticker || ''}?`,
      description: 'Sem cotação, o ativo volta a valer pelo custo nos cálculos.',
      confirmLabel: 'Apagar',
      destructive: true,
    });
    if (!ok) return;
    updateState((prev) => {
      const nextQ = { ...prev.quotes };
      delete nextQ[id];
      return { ...prev, quotes: nextQ };
    });
    showToast('Cotação removida.');
  };

  return (
    <PanelWrapper title="Cotação manual" onBack={onBack}>
      <Card>
        <CardContent className="space-y-5">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <Label htmlFor="cot-ativo">Ativo</Label>
              <Select id="cot-ativo" value={assetId} onChange={(e) => setAssetId(e.target.value)}>
                {state.assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.ticker} — {CLASSES[a.type]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="cot-data">Data</Label>
                <Input
                  id="cot-data"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="cot-valor">
                  {selectedAsset?.type === 'tesouro' ? 'Valor total (R$)' : 'Cotação unitária (R$)'}
                </Label>
                <Input
                  id="cot-valor"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  inputMode="decimal"
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                />
              </div>
            </div>
            <Button type="submit" className="w-full sm:w-auto">
              Salvar cotação
            </Button>
          </form>

          <div className="border-t border-[var(--border-soft)] pt-3">
            <h3 className="text-sm font-bold text-[var(--ink-strong)] mb-2">Cotações salvas</h3>
            {!qids.length ? (
              <p className="text-xs text-[var(--muted)]">Nenhuma cotação lançada.</p>
            ) : (
              <div className="divide-y divide-[var(--border-soft)]">
                {qids.map((id) => {
                  const a = assetById(state.assets, id)!;
                  const q = state.quotes[id];
                  return (
                    <div key={id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <div className="min-w-0">
                        <strong className="text-[var(--ink-strong)]">{a.ticker}</strong>
                        <p className="text-xs text-[var(--muted)] tabular-nums">
                          {a.type === 'tesouro' ? 'Total ' : ''}
                          {maskText(fmt(q.value))}
                          {a.type === 'tesouro' ? '' : '/un'} · {q.date}
                          {q.source === 'brapi' ? ` · brapi${q.time ? ` ${q.time}` : ''}` : ' · manual'}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Apagar cotação de ${a.ticker}`}
                        onClick={() => void handleDelete(id)}
                      >
                        <Trash2 className="w-4 h-4 text-[var(--neg)]" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </PanelWrapper>
  );
}

export function ResumoPanel({
  onBack,
  totalCusto,
  totMerc,
  qtdAtivos,
  pvAno,
  pvTot,
}: {
  onBack: () => void;
  totalCusto: number;
  totMerc: number;
  qtdAtivos: number;
  pvAno: number;
  pvTot: number;
}) {
  const { maskText } = useApp();
  const ano = new Date().getFullYear();

  return (
    <PanelWrapper title="Resumo da carteira" onBack={onBack}>
      <div className="grid grid-cols-2 gap-3 tabular-nums">
        <Card>
          <CardContent>
            <p className="text-xs text-[var(--muted)]">Total investido (custo)</p>
            <p className="text-xl font-bold text-[var(--ink-strong)] mt-1">{maskText(fmt(totalCusto))}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-xs text-[var(--muted)]">Ativos com posição</p>
            <p className="text-xl font-bold text-[var(--ink-strong)] mt-1">{qtdAtivos}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-xs text-[var(--muted)]">Proventos em {ano}</p>
            <p className="text-xl font-bold text-[var(--ink-strong)] mt-1">{maskText(fmt(pvAno))}</p>
            {formatarPorcento(pvAno, totMerc) && (
              <p className="text-[11px] text-[var(--muted)] mt-0.5">
                {maskText(formatarPorcento(pvAno, totMerc)!)} do patrimônio (ESTIMATIVA)
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-xs text-[var(--muted)]">Proventos no total</p>
            <p className="text-xl font-bold text-[var(--ink-strong)] mt-1">{maskText(fmt(pvTot))}</p>
            {formatarPorcento(pvTot, totMerc) && (
              <p className="text-[11px] text-[var(--muted)] mt-0.5">
                {maskText(formatarPorcento(pvTot, totMerc)!)} do patrimônio (ESTIMATIVA)
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </PanelWrapper>
  );
}
