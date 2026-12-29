import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, Trash2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { assetById, patrimonioMercado } from '@/lib/calculations';
import { fmt, formatarPorcento, hojeISO, uid } from '@/lib/format';
import { MESES_LONGOS, PV_TIPOS, TIPOS, type ProceedType } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select } from '@/components/ui/controls';

export function ProventosTab() {
  const { state, updateState, cicloCloseDay, confirm, showToast, setTab, maskText } = useApp();

  const [date, setDate] = useState(hojeISO());
  const [assetId, setAssetId] = useState(state.assets[0]?.id || '');
  const [type, setType] = useState<ProceedType>('dividendo');
  const [value, setValue] = useState('');
  const [ir, setIr] = useState('0');
  const [busca, setBusca] = useState('');

  const hoje = new Date();
  const [calMes, setCalMes] = useState(
    `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`,
  );
  const [diaSel, setDiaSel] = useState<string | null>(null);

  useEffect(() => {
    if (!state.assets.some((a) => a.id === assetId) && state.assets[0]) {
      setAssetId(state.assets[0].id);
    }
  }, [state.assets, assetId]);

  const anoCal = Number(calMes.slice(0, 4));
  const mesCal = Number(calMes.slice(5, 7)) - 1;
  const doMes = state.proceeds.filter((p) => p.date.slice(0, 7) === calMes);
  const totalMes = doMes.reduce((s, p) => s + (Number(p.value) || 0), 0);
  const patMerc = patrimonioMercado(state);
  const porDia: Record<string, typeof doMes> = {};
  for (const p of doMes) {
    (porDia[p.date] = porDia[p.date] || []).push(p);
  }
  const primeiroDiaSemana = new Date(anoCal, mesCal, 1).getDay();
  const diasNoMes = new Date(anoCal, mesCal + 1, 0).getDate();
  const hojeS = hojeISO();

  const mudarMes = (delta: number) => {
    const d = new Date(anoCal, mesCal + delta, 1);
    setCalMes(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    setDiaSel(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = Number(value) || 0;
    const irV = Number(ir) || 0;
    if (!date || !assetId || v <= 0) {
      showToast('Preencha data e valor bruto.');
      return;
    }
    updateState((prev) => ({
      ...prev,
      proceeds: [...prev.proceeds, { id: uid(), date, assetId, type, value: v, ir: irV }],
    }));
    setValue('');
    setIr('0');
    setTab('carteira');
    showToast('Provento lançado — calendário e totais atualizados.');
  };

  const handleDelete = async (id: string) => {
    const pv = state.proceeds.find((x) => x.id === id);
    const a = pv ? assetById(state.assets, pv.assetId) : undefined;
    const ok = await confirm({
      title: 'Apagar este provento?',
      description: pv
        ? `${a?.ticker || '?'} · ${PV_TIPOS[pv.type] || pv.type} · ${fmt(pv.value)} · ${pv.date}\n\nNão dá para desfazer.`
        : 'Não dá para desfazer.',
      confirmLabel: 'Apagar',
      destructive: true,
    });
    if (!ok) return;
    updateState((prev) => ({
      ...prev,
      proceeds: prev.proceeds.filter((x) => x.id !== id),
    }));
    showToast('Provento removido.');
  };

  const qUpper = busca.trim().toUpperCase();
  const filtered = state.proceeds
    .filter((p) => {
      if (!qUpper) return true;
      const a = assetById(state.assets, p.assetId);
      return !!a && a.ticker.toUpperCase().includes(qUpper);
    })
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const doDiaSel = diaSel && diaSel.slice(0, 7) === calMes ? porDia[diaSel] || [] : [];
  const totDiaSel = doDiaSel.reduce((s, p) => s + (Number(p.value) || 0), 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Calendário + Formulário */}
        <div className="lg:col-span-5 space-y-5">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <Button variant="secondary" size="icon" aria-label="Mês anterior" onClick={() => mudarMes(-1)}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="text-sm font-bold capitalize text-[var(--ink-strong)]">
                  {MESES_LONGOS[mesCal]} de {anoCal}
                </span>
                <Button variant="secondary" size="icon" aria-label="Próximo mês" onClick={() => mudarMes(1)}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
              <p className="pt-2 text-sm tabular-nums text-[var(--ink-strong)]">
                Total do mês: <strong>{maskText(fmt(totalMes))}</strong>
                {formatarPorcento(totalMes, patMerc) && (
                  <span className="text-xs text-[var(--muted)]">
                    {' '}
                    · {maskText(formatarPorcento(totalMes, patMerc)!)} do patrimônio (ESTIMATIVA)
                  </span>
                )}
              </p>
              <CardDescription>
                Marcador verde indica pagamento no dia.
                {cicloCloseDay ? ' Calendário exibe o dia real (mês do calendário).' : ''}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
                  <div key={`${d}-${i}`} className="text-[11px] font-bold text-[var(--muted)] pb-1">
                    {d}
                  </div>
                ))}
                {Array.from({ length: primeiroDiaSemana }).map((_, i) => (
                  <div key={`v-${i}`} className="aspect-square" />
                ))}
                {Array.from({ length: diasNoMes }).map((_, idx) => {
                  const dia = idx + 1;
                  const ds = `${calMes}-${String(dia).padStart(2, '0')}`;
                  const tem = !!porDia[ds];
                  const isHoje = ds === hojeS;
                  const isSel = ds === diaSel;
                  return (
                    <button
                      key={ds}
                      type="button"
                      onClick={() => setDiaSel(isSel ? null : ds)}
                      aria-label={`Dia ${dia}${tem ? ', com pagamento' : ''}`}
                      className={`aspect-square rounded-lg flex flex-col items-center justify-center gap-0.5 text-xs tabular-nums transition-colors cursor-pointer border ${
                        isSel
                          ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-transparent font-bold'
                          : tem
                            ? 'bg-[#0B7A55]/10 border-[#0B7A55]/50 text-[var(--ink-strong)] font-bold'
                            : 'bg-[var(--surface-subtle)] border-transparent text-[var(--ink)]'
                      } ${isHoje && !isSel ? 'ring-1 ring-[#CD9264]' : ''}`}
                    >
                      <span>{dia}</span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          tem ? (isSel ? 'bg-[#4ade80]' : 'bg-[#0B7A55]') : 'bg-transparent'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {diaSel && diaSel.slice(0, 7) === calMes && (
                <div className="mt-4 pt-3 border-t border-[var(--border-soft)] space-y-2 text-xs tabular-nums">
                  <p className="font-bold text-[var(--ink-strong)]">
                    {diaSel.slice(8, 10)}/{diaSel.slice(5, 7)}/{diaSel.slice(0, 4)}
                    {doDiaSel.length
                      ? ` — ${maskText(fmt(totDiaSel))}${
                          formatarPorcento(totDiaSel, totalMes)
                            ? ` (${maskText(formatarPorcento(totDiaSel, totalMes)!)} do mês)`
                            : ''
                        }`
                      : ' — nenhum pagamento lançado neste dia.'}
                  </p>
                  {doDiaSel.map((p) => {
                    const a = assetById(state.assets, p.assetId);
                    return (
                      <p key={p.id} className="text-[var(--muted)]">
                        <strong className="text-[var(--ink-strong)]">{a?.ticker || '?'}</strong> ·{' '}
                        {PV_TIPOS[p.type]} · {maskText(fmt(p.value))}
                        {p.ir > 0 ? ` · IR retido ${maskText(fmt(p.ir))}` : ''}
                      </p>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Lançar provento</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="pv-data">Data</Label>
                    <Input id="pv-data" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="pv-ativo">Ativo</Label>
                    <Select id="pv-ativo" value={assetId} onChange={(e) => setAssetId(e.target.value)}>
                      {state.assets.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.ticker} — {TIPOS[a.type]}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <div>
                  <Label htmlFor="pv-tipo">Tipo</Label>
                  <Select id="pv-tipo" value={type} onChange={(e) => setType(e.target.value as ProceedType)}>
                    <option value="dividendo">Dividendo (isento)</option>
                    <option value="rend_fii">Rendimento de FII (isento)</option>
                    <option value="jcp">JCP (tributação exclusiva)</option>
                    <option value="tesouro">Juros / rendimento de Tesouro (tributação exclusiva)</option>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="pv-valor">Valor bruto (R$)</Label>
                    <Input
                      id="pv-valor"
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      inputMode="decimal"
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="pv-ir">IR retido (R$)</Label>
                    <Input
                      id="pv-ir"
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      value={ir}
                      onChange={(e) => setIr(e.target.value)}
                    />
                  </div>
                </div>
                <Button type="submit" className="w-full">
                  Salvar provento
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Lista */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Proventos lançados</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--faint)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="search"
                placeholder="Buscar por ativo — ex.: BTHF11"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="pl-10"
              />
            </div>

            {!state.proceeds.length ? (
              <p className="text-sm text-[var(--muted)] text-center py-8">Nenhum provento lançado ainda.</p>
            ) : !filtered.length ? (
              <p className="text-sm text-[var(--muted)] text-center py-6">
                Nenhum provento encontrado para <strong>{qUpper}</strong>.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-soft)]">
                {filtered.map((p) => {
                  const a = assetById(state.assets, p.assetId);
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs tabular-nums"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--ink-strong)]">
                          {a?.ticker || '?'} · {maskText(fmt(p.value))}
                        </p>
                        <p className="text-[var(--muted)]">
                          {p.date} · {PV_TIPOS[p.type]}
                          {p.ir > 0 ? ` · IR retido ${maskText(fmt(p.ir))}` : ''}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Apagar provento"
                        onClick={() => void handleDelete(p.id)}
                      >
                        <Trash2 className="w-4 h-4 text-[var(--neg)]" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
