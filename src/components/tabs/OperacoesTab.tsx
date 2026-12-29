import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, FileSpreadsheet, Search, Trash2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { buscarB3Local, buscarB3Servidor } from '@/lib/brapi';
import { assetById, computePositions } from '@/lib/calculations';
import { cicloInicio, periodoChaveDe, periodoIntervaloDeChave } from '@/lib/cycle';
import { importarCSVTexto } from '@/lib/csv';
import { b3Norm, fmt, hojeISO, num, uid } from '@/lib/format';
import { loadB3Cache } from '@/lib/storage';
import { CLASSES, MESES_LONGOS, TIPOS, type B3ListItem, type CsvPreview, type OperationSide } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select } from '@/components/ui/controls';

export function OperacoesTab() {
  const {
    state,
    updateState,
    brapiToken,
    cicloCloseDay,
    confirm,
    showToast,
    setTab,
    maskText,
    openCsvFocus,
    clearCsvFocus,
  } = useApp();

  const [date, setDate] = useState(hojeISO());
  const [assetId, setAssetId] = useState(state.assets[0]?.id || '');
  const [side, setSide] = useState<OperationSide>('compra');
  const [modoTotal, setModoTotal] = useState(false);
  const [qty, setQty] = useState('');
  const [price, setPrice] = useState('');
  const [valorTotal, setValorTotal] = useState('');
  const [fees, setFees] = useState('0');
  const [busca, setBusca] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  // B3 autocomplete
  const [b3Query, setB3Query] = useState('');
  const [b3Results, setB3Results] = useState<B3ListItem[]>([]);
  const [b3Msg, setB3Msg] = useState('');
  const b3TimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const b3SeqRef = useRef(0);

  // CSV import
  const [csvPreview, setCsvPreview] = useState<CsvPreview | null>(null);
  const csvSectionRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (openCsvFocus) {
      csvSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      fileRef.current?.focus();
      clearCsvFocus();
    }
  }, [openCsvFocus, clearCsvFocus]);

  useEffect(() => {
    if (!state.assets.some((a) => a.id === assetId) && state.assets[0]) {
      setAssetId(state.assets[0].id);
    }
  }, [state.assets, assetId]);

  const handleB3Input = (val: string) => {
    setB3Query(val);
    if (!brapiToken) {
      setB3Results([]);
      setB3Msg('Para buscar na B3, salve o token da brapi.dev em Ajustes.');
      return;
    }
    const qn = b3Norm(val).trim();
    if (qn.length < 2) {
      setB3Results([]);
      setB3Msg(qn.length === 1 ? 'Digite mais uma letra para buscar na B3.' : '');
      return;
    }
    const cache = loadB3Cache();
    if (cache) {
      const localRes = buscarB3Local(cache, val);
      setB3Results(localRes);
      setB3Msg(localRes.length ? '' : `Nada encontrado na B3 para "${val.trim()}".`);
      return;
    }
    if (b3TimerRef.current) clearTimeout(b3TimerRef.current);
    const seq = ++b3SeqRef.current;
    setB3Msg('Buscando na B3…');
    b3TimerRef.current = setTimeout(() => {
      buscarB3Servidor(val, brapiToken)
        .then((res) => {
          if (seq !== b3SeqRef.current) return;
          setB3Results(res);
          setB3Msg(res.length ? '' : `Nada encontrado na B3 para "${val.trim()}".`);
        })
        .catch(() => {
          if (seq !== b3SeqRef.current) return;
          setB3Results([]);
          setB3Msg('Não consegui buscar agora. Você pode cadastrar o ativo em Ajustes.');
        });
    }, 300);
  };

  const usarB3 = (it: B3ListItem) => {
    const existing = state.assets.find((a) => a.ticker.toUpperCase() === it.ticker.toUpperCase());
    if (existing) {
      setAssetId(existing.id);
      setB3Query('');
      setB3Results([]);
      setB3Msg(`${existing.ticker} já está na carteira — selecionado.`);
      return;
    }
    const novo = { id: uid(), ticker: it.ticker.toUpperCase(), type: it.type, cnpj: '', disc: it.name || '' };
    updateState((prev) => ({ ...prev, assets: [...prev.assets, novo] }));
    setAssetId(novo.id);
    setB3Query('');
    setB3Results([]);
    setB3Msg(`${novo.ticker} (${CLASSES[it.type]}) adicionado e selecionado.`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = modoTotal ? 1 : Number(qty) || 0;
    const p = modoTotal ? Number(valorTotal) || 0 : Number(price) || 0;
    const f = Number(fees) || 0;
    if (!date || !assetId || q <= 0 || p <= 0) {
      showToast('Preencha data, quantidade e preço.');
      return;
    }
    updateState((prev) => ({
      ...prev,
      operations: [...prev.operations, { id: uid(), date, assetId, side, qty: q, price: p, fees: f }],
    }));
    setQty('');
    setPrice('');
    setValorTotal('');
    setFees('0');
    setModoTotal(false);
    setTab('carteira');
    showToast('Operação lançada — patrimônio e alocação atualizados.');
  };

  const handleDelete = async (id: string) => {
    const op = state.operations.find((x) => x.id === id);
    const a = op ? assetById(state.assets, op.assetId) : undefined;
    const ok = await confirm({
      title: 'Apagar esta operação?',
      description: op
        ? `${op.side === 'compra' ? 'Compra' : 'Venda'} · ${a?.ticker || '?'} · ${num(op.qty)} × ${fmt(op.price)} · ${op.date}\n\nÉ a base da sua declaração — não dá para desfazer.`
        : 'Não dá para desfazer.',
      confirmLabel: 'Apagar',
      destructive: true,
    });
    if (!ok) return;
    updateState((prev) => ({
      ...prev,
      operations: prev.operations.filter((x) => x.id !== id),
    }));
    showToast('Operação removida.');
  };

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const preview = importarCSVTexto(state, String(reader.result || ''));
      setCsvPreview(preview);
    };
    reader.readAsText(file);
  };

  const handleConfirmCsv = () => {
    if (!csvPreview || csvPreview.erro) return;
    const n = csvPreview.ops.length + csvPreview.pvs.length;
    if (!n) return;
    updateState((prev) => ({
      ...prev,
      operations: [...prev.operations, ...csvPreview.ops],
      proceeds: [...prev.proceeds, ...csvPreview.pvs],
    }));
    setCsvPreview(null);
    if (fileRef.current) fileRef.current.value = '';
    setTab('carteira');
    showToast(`${n} itens da B3 importados — carteira atualizada.`);
  };

  const pos = computePositions(state.operations, null);
  const qUpper = busca.trim().toUpperCase();
  const filtered = state.operations
    .filter((o) => {
      if (!qUpper) return true;
      const a = assetById(state.assets, o.assetId);
      return !!a && a.ticker.toUpperCase().includes(qUpper);
    })
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const grupos: Record<string, Record<string, typeof filtered>> = {};
  for (const o of filtered) {
    const mes = periodoChaveDe(o.date, cicloCloseDay);
    const ano = mes.slice(0, 4);
    if (!grupos[ano]) grupos[ano] = {};
    if (!grupos[ano][mes]) grupos[ano][mes] = [];
    grupos[ano][mes].push(o);
  }
  const anosOrd = Object.keys(grupos).sort().reverse();
  const firstMesKey = anosOrd[0] ? Object.keys(grupos[anosOrd[0]]).sort().reverse()[0] : '';

  const soldAssets = Object.keys(pos).filter((id) => {
    if (!(pos[id].soldQty > 0)) return false;
    if (!qUpper) return true;
    const a = assetById(state.assets, id);
    return !!a && a.ticker.toUpperCase().includes(qUpper);
  });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Formulário */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Lançar operação</CardTitle>
            <CardDescription>Registre compras e vendas para calcular o preço médio.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="op-data">Data</Label>
                  <Input id="op-data" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="op-lado">Tipo</Label>
                  <Select id="op-lado" value={side} onChange={(e) => setSide(e.target.value as OperationSide)}>
                    <option value="compra">Compra</option>
                    <option value="venda">Venda</option>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="op-ativo">Ativo</Label>
                <Select id="op-ativo" value={assetId} onChange={(e) => setAssetId(e.target.value)}>
                  {state.assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.ticker} — {TIPOS[a.type]}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <Label htmlFor="op-b3">Procurar ativo novo na B3</Label>
                <Input
                  id="op-b3"
                  type="search"
                  placeholder="Ex.: PETR4 ou Petrobras"
                  value={b3Query}
                  onChange={(e) => handleB3Input(e.target.value)}
                  autoCapitalize="characters"
                />
                {b3Msg && <p className="text-xs text-[var(--muted)] mt-1">{b3Msg}</p>}
                {b3Results.length > 0 && (
                  <div className="mt-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border-soft)] overflow-hidden">
                    {b3Results.map((it) => {
                      const ja = state.assets.some(
                        (a) => a.ticker.toUpperCase() === it.ticker.toUpperCase(),
                      );
                      return (
                        <button
                          key={it.ticker}
                          type="button"
                          onClick={() => usarB3(it)}
                          className="w-full px-3 py-2.5 text-left text-xs hover:bg-black/[0.04] dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <strong className="text-[var(--ink-strong)]">{it.ticker}</strong> · {it.name}{' '}
                          <span className="text-[var(--muted)]">
                            · {CLASSES[it.type]}
                            {ja ? ' · na carteira' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {modoTotal ? (
                <div>
                  <Label htmlFor="op-valor-total">Valor total aplicado (R$)</Label>
                  <Input
                    id="op-valor-total"
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    value={valorTotal}
                    onChange={(e) => setValorTotal(e.target.value)}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="op-qtd">Quantidade</Label>
                    <Input
                      id="op-qtd"
                      type="number"
                      step="0.0001"
                      min="0"
                      inputMode="decimal"
                      value={qty}
                      onChange={(e) => setQty(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="op-preco">Preço unitário (R$)</Label>
                    <Input
                      id="op-preco"
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2.5 text-xs font-medium text-[var(--ink)] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={modoTotal}
                  onChange={(e) => setModoTotal(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#0B7A55]"
                />
                Lançar por valor total (Tesouro Direto)
              </label>

              <div>
                <Label htmlFor="op-taxas">Taxas / custos (R$)</Label>
                <Input
                  id="op-taxas"
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  value={fees}
                  onChange={(e) => setFees(e.target.value)}
                />
              </div>

              <Button type="submit" className="w-full">
                Salvar operação
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Lista + Importação */}
        <div className="lg:col-span-7 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Operações lançadas</CardTitle>
              {cicloCloseDay && (
                <CardDescription>
                  Agrupadas pelo seu ciclo (dia {cicloInicio()} ao dia {cicloCloseDay}).
                </CardDescription>
              )}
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

              {!state.operations.length ? (
                <p className="text-sm text-[var(--muted)] text-center py-8">
                  Nenhuma operação lançada ainda.
                </p>
              ) : !filtered.length ? (
                <p className="text-sm text-[var(--muted)] text-center py-6">
                  Nenhuma operação encontrada para <strong>{qUpper}</strong>.
                </p>
              ) : (
                <div className="space-y-4">
                  {anosOrd.map((ano) => (
                    <div key={ano} className="space-y-2">
                      <h3 className="text-xs font-bold text-[var(--muted)]">{ano}</h3>
                      {Object.keys(grupos[ano])
                        .sort()
                        .reverse()
                        .map((mes) => {
                          const ops = grupos[ano][mes];
                          const isOpen = openGroups[mes] ?? mes === firstMesKey;
                          let totC = 0;
                          let totV = 0;
                          for (const o of ops) {
                            const v = (Number(o.qty) || 0) * (Number(o.price) || 0) + (Number(o.fees) || 0);
                            if (o.side === 'venda') totV += v;
                            else totC += v;
                          }
                          const nomeMes = MESES_LONGOS[Number(mes.slice(5, 7)) - 1];
                          return (
                            <div
                              key={mes}
                              className="rounded-xl border border-[var(--border-soft)] bg-[var(--surface-subtle)] overflow-hidden"
                            >
                              <button
                                type="button"
                                onClick={() => setOpenGroups((p) => ({ ...p, [mes]: !isOpen }))}
                                className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <span className="text-sm font-semibold capitalize text-[var(--ink-strong)]">
                                    {nomeMes}
                                  </span>
                                  {cicloCloseDay && (
                                    <span className="ml-1.5 text-[11px] text-[var(--muted)]">
                                      ({periodoIntervaloDeChave(mes, cicloCloseDay)})
                                    </span>
                                  )}
                                  <p className="text-[11px] text-[var(--muted)] tabular-nums">
                                    {ops.length} {ops.length === 1 ? 'operação' : 'operações'}
                                    {totC > 0 ? ` · compras ${maskText(fmt(totC))}` : ''}
                                    {totV > 0 ? ` · vendas ${maskText(fmt(totV))}` : ''}
                                  </p>
                                </div>
                                {isOpen ? (
                                  <ChevronDown className="w-4 h-4 text-[var(--muted)] shrink-0" />
                                ) : (
                                  <ChevronRight className="w-4 h-4 text-[var(--muted)] shrink-0" />
                                )}
                              </button>

                              {isOpen && (
                                <div className="divide-y divide-[var(--border-soft)] border-t border-[var(--border-soft)] bg-[var(--surface)] px-3.5">
                                  {ops.map((o) => {
                                    const a = assetById(state.assets, o.assetId);
                                    const tot =
                                      (Number(o.qty) || 0) * (Number(o.price) || 0) + (Number(o.fees) || 0);
                                    return (
                                      <div
                                        key={o.id}
                                        className="flex items-center justify-between gap-3 py-2.5 text-xs tabular-nums"
                                      >
                                        <div className="min-w-0">
                                          <p className="font-semibold text-[var(--ink-strong)]">
                                            {a ? a.ticker : '?'} ·{' '}
                                            <span
                                              className={
                                                o.side === 'compra'
                                                  ? 'text-[var(--pos)]'
                                                  : 'text-[var(--neg)]'
                                              }
                                            >
                                              {o.side === 'compra' ? 'Compra' : 'Venda'}
                                            </span>
                                          </p>
                                          <p className="text-[var(--muted)]">
                                            {o.date} · {num(o.qty)} × {maskText(fmt(o.price))}
                                            {o.fees > 0 ? ` · taxas ${maskText(fmt(o.fees))}` : ''} ={' '}
                                            <strong className="text-[var(--ink-strong)]">
                                              {maskText(fmt(tot))}
                                            </strong>
                                          </p>
                                        </div>
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          aria-label="Apagar operação"
                                          onClick={() => void handleDelete(o.id)}
                                        >
                                          <Trash2 className="w-4 h-4 text-[var(--neg)]" />
                                        </Button>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  ))}
                </div>
              )}

              {soldAssets.length > 0 && (
                <div className="pt-2 border-t border-[var(--border-soft)] space-y-1">
                  {soldAssets.map((id) => {
                    const a = assetById(state.assets, id);
                    return (
                      <p key={id} className="text-xs text-[var(--muted)] tabular-nums">
                        Resultado de vendas de {a?.ticker || '?'}:{' '}
                        <strong className="text-[var(--ink-strong)]">
                          {maskText(fmt(pos[id].sellResult))}
                        </strong>
                      </p>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Importar CSV B3 */}
          <div ref={csvSectionRef}>
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-[#CD9264]" />
                  <CardTitle>Importar movimentação (B3)</CardTitle>
                </div>
                <CardDescription>
                  No investidor.b3.com.br → Extratos → Movimentação, exporte em CSV. Compras, vendas e
                  proventos passam por prévia e itens repetidos são ignorados.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,text/csv,text/plain"
                  onChange={handleCsvFile}
                  className="block w-full text-xs text-[var(--muted)] file:mr-3 file:rounded-xl file:border file:border-[var(--border)] file:bg-[var(--surface-subtle)] file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-[var(--ink-strong)] file:cursor-pointer"
                />
                {csvPreview && (
                  <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-soft)] p-3.5 text-xs space-y-2">
                    {csvPreview.erro ? (
                      <p className="text-[var(--neg)]">{csvPreview.erro}</p>
                    ) : (
                      <>
                        <p className="font-semibold text-[var(--ink-strong)]">Prévia da importação</p>
                        <p className="text-[var(--muted)]">
                          {csvPreview.ops.length} operações · {csvPreview.pvs.length} proventos
                          {csvPreview.dup ? ` · ${csvPreview.dup} repetidos ignorados` : ''}
                          {csvPreview.ign ? ` · ${csvPreview.ign} linhas ignoradas` : ''}
                        </p>
                        {csvPreview.desconhecidos.length > 0 && (
                          <p className="text-[var(--muted)]">
                            Não reconhecidos: {csvPreview.desconhecidos.join('; ')}
                          </p>
                        )}
                        {csvPreview.ops.length + csvPreview.pvs.length > 0 ? (
                          <Button size="sm" onClick={handleConfirmCsv}>
                            Importar {csvPreview.ops.length + csvPreview.pvs.length} itens
                          </Button>
                        ) : (
                          <p className="text-[var(--muted)]">Nada de novo para importar.</p>
                        )}
                      </>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
