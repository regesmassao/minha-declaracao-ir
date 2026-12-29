import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Building2,
  Calendar,
  ChevronDown,
  ChevronRight,
  Coins,
  Landmark,
  Layers,
  PencilLine,
  PieChart,
  Receipt,
  RefreshCw,
  Scale,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  buildPositionSummary,
  metaObjetivo,
  serieProv12,
} from '@/lib/calculations';
import { periodoAtualRotulo, periodoChaveAtual, periodoChaveDe } from '@/lib/cycle';
import { curtoTicker, dataLocalISO, fmt, formatarPorcento, num, pct } from '@/lib/format';
import { decisaoAdiadaAte, salvarDecisaoAdiadaAte } from '@/lib/storage';
import { ASSET_TYPES, CLASSES, type AssetType } from '@/lib/types';
import {
  AlocacaoPanel,
  AportesPanel,
  AtualizarCotacoesPanel,
  CompararPanel,
  CotacaoManualPanel,
  EvolucaoPanel,
  ProventosPanel,
  ProvMesPanel,
  ProxProventosPanel,
  RebalancePanel,
  ResumoPanel,
} from '@/components/CarteiraPanels';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Label, Progress } from '@/components/ui/controls';

const CLASS_ICONS: Record<AssetType, typeof TrendingUp> = {
  acao: TrendingUp,
  fii: Building2,
  etf: Layers,
  tesouro: Landmark,
};

const JANELINHAS: Array<{
  id: string;
  title: string;
  subtitle: string;
  icon: typeof TrendingUp;
}> = [
  { id: 'evolucao', title: 'Evolução', subtitle: 'Patrimônio ao longo do tempo', icon: TrendingUp },
  { id: 'aportes', title: 'Aportes', subtitle: 'Quanto entrou por período', icon: Receipt },
  { id: 'rebalance', title: 'Rebalanceamento', subtitle: 'Onde aportar, sem vender', icon: Target },
  { id: 'comparar', title: 'Comparar ativos', subtitle: 'Um ativo contra outro (X × Y)', icon: Scale },
  { id: 'proventos', title: 'Proventos', subtitle: 'Por ano e por ativo, com %', icon: Coins },
  { id: 'provmes', title: 'Mês a mês', subtitle: 'Renda mensal e sua meta', icon: Calendar },
  { id: 'prox', title: 'Próximos proventos', subtitle: 'Expectativa e anunciados', icon: Bell },
  { id: 'alocacao', title: 'Pizza e mapa', subtitle: 'Alocação completa da carteira', icon: PieChart },
  { id: 'atualizar', title: 'Atualizar cotações', subtitle: 'Ações, FIIs e ETFs (brapi)', icon: RefreshCw },
  { id: 'cotacao', title: 'Cotação manual', subtitle: 'Tesouro Direto e reserva', icon: PencilLine },
  { id: 'resumo', title: 'Resumo', subtitle: 'Investido, ativos e proventos', icon: Receipt },
];

export function CarteiraTab() {
  const {
    state,
    updateState,
    activePanel,
    setActivePanel,
    cicloCloseDay,
    showToast,
    setTab,
    maskText,
  } = useApp();

  const [selectedClass, setSelectedClass] = useState<AssetType | null>(null);
  const [expandedAssetId, setExpandedAssetId] = useState<string | null>(null);
  const [metaOpen, setMetaOpen] = useState(() => state.meta2mAtual == null);
  const [metaInput, setMetaInput] = useState(() => String(metaObjetivo(state)));
  const [atualInput, setAtualInput] = useState(() =>
    state.meta2mAtual != null ? String(state.meta2mAtual) : '',
  );
  const [autoRunReb, setAutoRunReb] = useState(false);

  const summary = buildPositionSummary(state);
  const {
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
  } = summary;

  const ano = new Date().getFullYear();
  const pvAno = state.proceeds
    .filter((p) => p.date.slice(0, 4) === String(ano))
    .reduce((s, p) => s + (Number(p.value) || 0), 0);
  const pvTot = state.proceeds.reduce((s, p) => s + (Number(p.value) || 0), 0);
  const prov12 = serieProv12(state, cicloCloseDay).reduce((s, m) => s + m.v, 0);
  const mediaProv = prov12 / 12;
  const dyC = totalCusto ? (prov12 / totalCusto) * 100 : 0;

  const metaObj = metaObjetivo(state);
  const atualSalvo = state.meta2mAtual == null ? null : Number(state.meta2mAtual);
  const temAtual = atualSalvo !== null && isFinite(atualSalvo) && atualSalvo >= 0;
  const faltaMeta = temAtual ? Math.max(0, metaObj - atualSalvo) : 0;
  const metaPct = temAtual ? (atualSalvo / metaObj) * 100 : 0;

  // Alertas
  const alertas: string[] = [];
  for (const id of ids) {
    const pc = totalCusto ? (pos[id].cost / totalCusto) * 100 : 0;
    const ticker = dadosPos.find((d) => d.id === id)?.ticker || '?';
    if (pc > 25) alertas.push(`${ticker} está com ${pct(pc)} da carteira (acima de 25%).`);
  }
  for (const tp of ASSET_TYPES) {
    const pc = totalCusto ? (porTipoCusto[tp] / totalCusto) * 100 : 0;
    if (pc > 50) alertas.push(`A classe ${CLASSES[tp]} está com ${pct(pc)} da carteira (acima de 50%).`);
  }
  const diasBk = state.ultimoBackup
    ? Math.floor((Date.now() - new Date(`${state.ultimoBackup}T12:00:00`).getTime()) / 86400000)
    : null;
  const showBackupAlert = ids.length > 0 && (diasBk === null || diasBk > 30);

  // Decisão do aporte
  const rebConfig = state.rebalance;
  const rebAporte = rebConfig ? Number(rebConfig.aporte) || 0 : 0;
  const rebSomaAlvo = rebConfig?.alvos
    ? (Number(rebConfig.alvos.acao) || 0) +
      (Number(rebConfig.alvos.fii) || 0) +
      (Number(rebConfig.alvos.etf) || 0) +
      (Number(rebConfig.alvos.tesouro) || 0)
    : 0;
  const mesAtual = periodoChaveAtual(cicloCloseDay);
  const comprouNoMes = state.operations.some(
    (o) => o.side === 'compra' && periodoChaveDe(o.date, cicloCloseDay) === mesAtual,
  );
  const showDecisao =
    rebAporte > 0 &&
    rebSomaAlvo > 0 &&
    ids.length > 0 &&
    !comprouNoMes &&
    decisaoAdiadaAte() < dataLocalISO();

  const closePanel = () => {
    setActivePanel(null);
    setAutoRunReb(false);
  };

  if (activePanel) {
    switch (activePanel) {
      case 'evolucao':
        return <EvolucaoPanel onBack={closePanel} />;
      case 'aportes':
        return <AportesPanel onBack={closePanel} />;
      case 'rebalance':
        return <RebalancePanel onBack={closePanel} autoRun={autoRunReb} />;
      case 'comparar':
        return <CompararPanel onBack={closePanel} pos={pos} totalCusto={totalCusto} />;
      case 'proventos':
        return (
          <ProventosPanel
            onBack={closePanel}
            totMerc={totMerc}
            totalCusto={totalCusto}
            pos={pos}
            pbA={pbA}
            pvTot={pvTot}
          />
        );
      case 'provmes':
        return <ProvMesPanel onBack={closePanel} />;
      case 'prox':
        return <ProxProventosPanel onBack={closePanel} pos={pos} />;
      case 'alocacao':
        return (
          <AlocacaoPanel
            onBack={closePanel}
            porTipoCusto={porTipoCusto}
            ids={ids}
            pos={pos}
            totalCusto={totalCusto}
            totMerc={totMerc}
            difM={difM}
            semCot={semCot}
            onPickClass={(tp) => setSelectedClass(tp)}
          />
        );
      case 'atualizar':
        return <AtualizarCotacoesPanel onBack={closePanel} pos={pos} />;
      case 'cotacao':
        return <CotacaoManualPanel onBack={closePanel} />;
      case 'resumo':
        return (
          <ResumoPanel
            onBack={closePanel}
            totalCusto={totalCusto}
            totMerc={totMerc}
            qtdAtivos={ids.length}
            pvAno={pvAno}
            pvTot={pvTot}
          />
        );
      default:
        break;
    }
  }

  const classAssets = selectedClass ? dadosPos.filter((d) => d.asset.type === selectedClass) : [];
  const maxClassVal = Math.max(...classAssets.map((d) => d.valor), 0);

  return (
    <div className="space-y-6">
      {/* Hero Patrimônio + Meta lado a lado no desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 rounded-3xl bg-[#091835] text-[#F7F3EA] p-6 sm:p-7 border border-[#1B2A4A] shadow-[0_12px_32px_rgba(9,24,53,0.18)] flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[#F7F3EA]/70">
              Patrimônio total · ESTIMATIVA
            </p>
            <p className="mt-2 text-4xl sm:text-[42px] font-extrabold tracking-tight text-[#FBE5BF] tabular-nums leading-none">
              {maskText(fmt(totMerc))}
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-white/10 space-y-1.5 text-sm text-[#F7F3EA]/85 tabular-nums">
            {ids.length > 0 ? (
              <>
                <p className="flex items-center gap-1.5 font-semibold">
                  {difM >= 0 ? (
                    <ArrowUpRight className="w-4 h-4 text-[#4ade80] shrink-0" />
                  ) : (
                    <ArrowDownRight className="w-4 h-4 text-[#f87171] shrink-0" />
                  )}
                  <span className={difM >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}>
                    {difM >= 0 ? '+' : ''}
                    {maskText(fmt(difM))} ({maskText(pct(difMPct))})
                  </span>
                  <span className="font-normal text-[#F7F3EA]/65">vs custo</span>
                </p>
                <p className="text-xs text-[#F7F3EA]/70">
                  Custo {maskText(fmt(totalCusto))} · {ids.length} {ids.length === 1 ? 'ativo' : 'ativos'}
                  {semCot > 0 ? ` · ${semCot} sem cotação (pelo custo)` : ''}
                </p>
                <p className="text-xs text-[#F7F3EA]/70">
                  Proventos: média {maskText(fmt(mediaProv))}/mês · DY 12m {maskText(pct(dyC))} sobre custo
                </p>
              </>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-[#F7F3EA]/80">
                  Nenhuma operação lançada ainda. Comece registrando sua primeira compra.
                </p>
                <Button
                  variant="accent"
                  size="sm"
                  onClick={() => setTab('operacoes')}
                >
                  Lançar primeira compra
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Card Meta de patrimônio */}
        <Card className="lg:col-span-5 flex flex-col justify-between">
          <CardContent className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-bold text-[var(--ink-strong)]">
                Sua meta: {maskText(fmt(metaObj))}
              </span>
              {temAtual && (
                <span className="text-lg font-extrabold text-[#0B7A55] dark:text-[#4ade80] tabular-nums">
                  {maskText(formatarPorcento(atualSalvo, metaObj) || '')}
                </span>
              )}
            </div>

            {temAtual ? (
              <div className="space-y-2">
                <p className="text-2xl font-bold text-[var(--ink-strong)] tabular-nums">
                  {maskText(fmt(atualSalvo))}
                </p>
                <Progress value={metaPct} label="Progresso da sua meta" />
                <p className="text-xs text-[var(--muted)] tabular-nums">
                  {faltaMeta > 0
                    ? `Faltam ${maskText(fmt(faltaMeta))} para a meta.`
                    : 'Meta atingida.'}
                </p>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-[var(--muted)]">
                Sem valor digitado, sem barra: a porcentagem oficial aparece quando você informar quanto já tem guardado.
              </p>
            )}

            {formatarPorcento(totMerc, metaObj) && (
              <p className="text-xs text-[var(--muted)] tabular-nums">
                Pela carteira (ESTIMATIVA): {maskText(fmt(totMerc))} ·{' '}
                {maskText(formatarPorcento(totMerc, metaObj)!)} da meta.
              </p>
            )}

            <button
              type="button"
              onClick={() => setMetaOpen((o) => !o)}
              className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-strong)] hover:text-[#0B7A55] dark:hover:text-[#4ade80] pt-1 cursor-pointer"
            >
              {metaOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              Definir meta e valor atual
            </button>

            {metaOpen && (
              <div className="space-y-3 pt-2 border-t border-[var(--border-soft)]">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <Label htmlFor="meta-objetivo">Minha meta (R$)</Label>
                    <Input
                      id="meta-objetivo"
                      type="number"
                      step="0.01"
                      min="1"
                      inputMode="decimal"
                      value={metaInput}
                      onChange={(e) => setMetaInput(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="meta2m-valor">Guardado (R$)</Label>
                    <Input
                      id="meta2m-valor"
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      placeholder="Ex.: 100000"
                      value={atualInput}
                      onChange={(e) => setAtualInput(e.target.value)}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      const vo = Number(metaInput);
                      if (!isFinite(vo) || vo <= 0) {
                        showToast('Digite uma meta maior que zero.');
                        return;
                      }
                      updateState((prev) => ({ ...prev, metaObjetivo: vo }));
                      showToast(`Meta salva: ${fmt(vo)}.`);
                    }}
                  >
                    Salvar meta
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const v2 = Number(atualInput);
                      if (!isFinite(v2) || v2 < 0 || atualInput.trim() === '') {
                        showToast('Digite um valor guardado válido.');
                        return;
                      }
                      updateState((prev) => ({ ...prev, meta2mAtual: v2 }));
                      showToast(`Valor atual salvo: ${fmt(v2)}.`);
                    }}
                  >
                    Salvar atual
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setAtualInput(totMerc.toFixed(2));
                      showToast('Preenchido com a estimativa da carteira. Toque em Salvar atual.');
                    }}
                  >
                    Usar carteira
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Alertas discretos */}
      {(showBackupAlert || alertas.length > 0) && (
        <div className="space-y-2">
          {showBackupAlert && (
            <button
              type="button"
              onClick={() => setTab('ajustes')}
              className="w-full flex items-start gap-2.5 rounded-2xl bg-[#CD9264]/15 border border-[#CD9264]/35 px-4 py-3 text-left text-xs text-[var(--ink-strong)] hover:bg-[#CD9264]/20 cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4 text-[#b4692c] dark:text-[#CD9264] shrink-0 mt-0.5" />
              <span>
                {diasBk === null
                  ? 'Você ainda não exportou um backup. Como os dados ficam neste aparelho, exporte em Ajustes.'
                  : `Faz ${diasBk} dias desde o último backup. Exporte uma cópia em Ajustes.`}
              </span>
            </button>
          )}
          {alertas.map((a) => (
            <div
              key={a}
              className="flex items-start gap-2.5 rounded-2xl bg-[#b3261e]/10 border border-[#b3261e]/25 px-4 py-3 text-xs text-[var(--neg)]"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{a}</span>
            </div>
          ))}
        </div>
      )}

      {/* Decisão de aporte */}
      {showDecisao && (
        <Card className="border-[#0B7A55]/35">
          <CardContent className="space-y-3">
            <p className="text-[15px] font-bold text-[var(--ink-strong)]">
              Você já fez o aporte deste {cicloCloseDay ? 'período' : 'mês'}?
            </p>
            <p className="text-xs leading-relaxed text-[var(--muted)] tabular-nums">
              Aporte configurado: <strong className="text-[var(--ink-strong)]">{maskText(fmt(rebAporte))}</strong>
              {formatarPorcento(rebAporte, totMerc)
                ? ` (${maskText(formatarPorcento(rebAporte, totMerc)!)} do patrimônio, ESTIMATIVA)`
                : ''}
              {cicloCloseDay ? ` · período ${periodoAtualRotulo(cicloCloseDay)}` : ''}.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                onClick={() => {
                  setAutoRunReb(true);
                  setActivePanel('rebalance');
                }}
              >
                <Target className="w-4 h-4" />
                Ver onde aportar
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  const amanha = new Date();
                  amanha.setDate(amanha.getDate() + 1);
                  salvarDecisaoAdiadaAte(dataLocalISO(amanha));
                  showToast('Combinado — lembro amanhã.');
                }}
              >
                Lembrar amanhã
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Alocação por classe (2x2 mobile, 4 col desktop) */}
      <section className="space-y-3">
        <div>
          <h2 className="text-[17px] font-bold tracking-tight text-[var(--ink-strong)]">
            Alocação por classe
          </h2>
          <p className="text-xs text-[var(--muted)]">
            Toque em uma classe para abrir os ativos. Porcentagem sobre o total investido (a custo).
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {ASSET_TYPES.map((tp) => {
            const Icon = CLASS_ICONS[tp];
            const pc = formatarPorcento(porTipoCusto[tp], totalCusto);
            const active = selectedClass === tp;
            return (
              <button
                key={tp}
                type="button"
                aria-expanded={active}
                onClick={() => setSelectedClass(active ? null : tp)}
                className={`rounded-2xl bg-[var(--surface)] p-4 text-left border transition-all duration-150 cursor-pointer flex flex-col gap-1.5 min-h-[112px] ${
                  active
                    ? 'border-[#0B7A55] ring-2 ring-[#0B7A55]/25'
                    : 'border-[var(--border-soft)] hover:border-[var(--border)]'
                }`}
              >
                <Icon className="w-5 h-5 text-[#0B7A55] dark:text-[#4ade80]" strokeWidth={2} />
                <span className="text-xs font-semibold text-[var(--muted)]">{CLASSES[tp]}</span>
                <span className="text-2xl font-extrabold text-[var(--ink-strong)] tabular-nums leading-none">
                  {maskText(pc || '—')}
                </span>
                <span className="text-[11px] text-[var(--muted)] tabular-nums mt-0.5">
                  {maskText(fmt(porTipoCusto[tp]))} · {qtdTipo[tp]} {qtdTipo[tp] === 1 ? 'ativo' : 'ativos'}
                </span>
              </button>
            );
          })}
        </div>

        {selectedClass && (
          <Card className="animate-salro-enter">
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--ink-strong)]">
                  {CLASSES[selectedClass]} · {classAssets.length}{' '}
                  {classAssets.length === 1 ? 'ativo' : 'ativos'}
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedClass(null)}
                  className="text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink-strong)] cursor-pointer"
                >
                  Fechar
                </button>
              </div>
              {!classAssets.length ? (
                <p className="text-sm text-[var(--muted)] py-2">Sem ativos nessa classe.</p>
              ) : (
                <div className="divide-y divide-[var(--border-soft)]">
                  {classAssets.map((d) => {
                    const isOpen = expandedAssetId === d.id;
                    const barPct = maxClassVal ? Math.max(2, (d.valor / maxClassVal) * 100) : 0;
                    const pv12 = pv12map[d.id] || 0;
                    const dpa = d.pos.qty > 0 ? pv12 / d.pos.qty : 0;
                    const teto = dpa > 0 && d.asset.type !== 'tesouro' ? dpa / 0.06 : 0;
                    const pu = d.quote ? Number(d.quote.value) || 0 : 0;

                    return (
                      <div key={d.id} className="py-2.5">
                        <button
                          type="button"
                          onClick={() => setExpandedAssetId(isOpen ? null : d.id)}
                          className="w-full flex items-center gap-3 text-left cursor-pointer"
                        >
                          <span className="w-20 shrink-0 text-xs font-bold text-[var(--ink-strong)] truncate">
                            {curtoTicker(d.ticker)}
                          </span>
                          <span className="flex-1 h-2.5 rounded-full bg-[var(--track)] overflow-hidden">
                            <span
                              className="block h-full rounded-full"
                              style={{ width: `${barPct}%`, backgroundColor: d.cor }}
                            />
                          </span>
                          <span className="text-xs tabular-nums text-right shrink-0">
                            <strong className="text-[var(--ink-strong)]">{maskText(fmt(d.valor))}</strong>
                            <span className="block text-[11px] text-[var(--muted)]">
                              {maskText(pct(d.pctCarteira))}
                              {d.dif !== null ? ` · ${d.dif >= 0 ? '+' : ''}${maskText(pct(d.difPct))}` : ''}
                            </span>
                          </span>
                        </button>

                        {isOpen && (
                          <div className="mt-2.5 rounded-xl bg-[var(--surface-subtle)] p-3 text-xs leading-relaxed text-[var(--muted)] space-y-1 tabular-nums">
                            {d.quote?.nome && (
                              <p className="font-semibold text-[var(--ink-strong)]">{d.quote.nome}</p>
                            )}
                            <p>
                              Qtd: <strong className="text-[var(--ink-strong)]">{num(d.pos.qty)}</strong> · PM:{' '}
                              <strong className="text-[var(--ink-strong)]">{maskText(fmt(d.pos.pm))}</strong> · Custo:{' '}
                              <strong className="text-[var(--ink-strong)]">{maskText(fmt(d.pos.cost))}</strong>
                            </p>
                            <p>
                              Proventos recebidos:{' '}
                              <strong className="text-[var(--ink-strong)]">{maskText(fmt(pbA[d.id] || 0))}</strong>
                              {d.merc !== null
                                ? ` · Mercado (est.): ${maskText(fmt(d.merc))} · Dif.: ${maskText(fmt(d.dif!))} (${maskText(pct(d.difPct))})`
                                : ' · Sem cotação (pelo custo)'}
                            </p>
                            {teto > 0 && (
                              <p>
                                Proventos 12m: <strong className="text-[var(--ink-strong)]">{maskText(fmt(pv12))}</strong> · DY s/ custo:{' '}
                                <strong className="text-[var(--ink-strong)]">{maskText(pct(d.pos.cost ? (pv12 / d.pos.cost) * 100 : 0))}</strong> · Preço teto (6%):{' '}
                                <strong className="text-[var(--ink-strong)]">{maskText(fmt(teto))}</strong>
                                {pu > 0 && (
                                  <span className={pu <= teto ? ' text-[var(--pos)] font-semibold' : ' text-[var(--neg)] font-semibold'}>
                                    {pu <= teto ? ' (abaixo do teto)' : ' (acima do teto)'}
                                  </span>
                                )}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </section>

      {/* Mais da carteira (lista agrupada estilo iOS no mobile, grid 3 col no desktop) */}
      <section className="space-y-3">
        <div>
          <h2 className="text-[17px] font-bold tracking-tight text-[var(--ink-strong)]">
            Mais da carteira
          </h2>
          <p className="text-xs text-[var(--muted)]">
            Análises, cotações, dividendos e ferramentas de aporte.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {JANELINHAS.map((j) => {
            const Icon = j.icon;
            return (
              <button
                key={j.id}
                type="button"
                onClick={() => {
                  setAutoRunReb(false);
                  setActivePanel(j.id);
                }}
                className="flex items-center gap-3.5 rounded-2xl bg-[var(--surface)] border border-[var(--border-soft)] p-3.5 text-left transition-colors hover:border-[var(--border)] hover:bg-[var(--surface-subtle)] active:scale-[0.99] cursor-pointer min-h-[64px]"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-subtle)] text-[#0B7A55] dark:text-[#4ade80]">
                  <Icon className="w-5 h-5" strokeWidth={2} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[var(--ink-strong)] truncate">{j.title}</p>
                  <p className="text-xs text-[var(--muted)] truncate">{j.subtitle}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--faint)] shrink-0" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
