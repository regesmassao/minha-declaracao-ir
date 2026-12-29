import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  assetById,
  computePositions,
  discAuto,
  irMensalCalc,
} from '@/lib/calculations';
import { fmt, formatarPorcento } from '@/lib/format';
import {
  FECH_ITENS,
  GRUPO_COD,
  MESES_LONGOS,
  type ProceedType,
} from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label, Progress, Select } from '@/components/ui/controls';

export function DeclaracaoTab() {
  const { state, updateState, cicloCloseDay, maskText, showToast } = useApp();
  const [ano, setAno] = useState(2026);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fechItens = state.fechamento?.itens || {};
  const feitos = FECH_ITENS.filter(([k]) => fechItens[k]).length;

  const posFim = computePositions(state.operations, `${ano}-12-31`);
  const posAnt = computePositions(state.operations, `${ano - 1}-12-31`);
  const ids = state.assets.filter((a) => posFim[a.id]?.qty > 0).map((a) => a.id);

  const blocoBens = ids.length
    ? ids
        .map((id) => {
          const a = assetById(state.assets, id)!;
          const p = posFim[id];
          const pa = posAnt[id] || { cost: 0 };
          return `${a.ticker} (${GRUPO_COD[a.type]})\nDiscriminação: ${discAuto(a, p)}\nSituação em 31/12/${ano - 1}: ${fmt(pa.cost)}\nSituação em 31/12/${ano}: ${fmt(p.cost)}\n`;
        })
        .join('\n')
    : `(sem posição em 31/12/${ano})`;

  const buildBlocoTipos = (tipos: ProceedType[], titulo: string) => {
    const doAno = state.proceeds.filter(
      (p) => p.date.slice(0, 4) === String(ano) && tipos.includes(p.type),
    );
    if (!doAno.length) return `${titulo}\n(sem lançamentos em ${ano})`;
    const m: Record<string, { v: number; ir: number }> = {};
    for (const p of doAno) {
      if (!m[p.assetId]) m[p.assetId] = { v: 0, ir: 0 };
      m[p.assetId].v += Number(p.value) || 0;
      m[p.assetId].ir += Number(p.ir) || 0;
    }
    let tot = 0;
    const linhas = Object.keys(m).map((id) => {
      tot += m[id].v;
      const a = assetById(state.assets, id);
      return `${a?.ticker || '?'}${a?.cnpj ? ` (CNPJ ${a.cnpj})` : ''}: ${fmt(m[id].v)}${
        m[id].ir ? ` (IR retido: ${fmt(m[id].ir)})` : ''
      }`;
    });
    return `${titulo}\n${linhas.join('\n')}\nTOTAL: ${fmt(tot)}`;
  };

  const blocoIsentos = buildBlocoTipos(
    ['dividendo', 'rend_fii'],
    `RENDIMENTOS ISENTOS E NÃO TRIBUTÁVEIS — dividendos e rendimentos de FII (${ano})`,
  );
  const blocoExclusiva = buildBlocoTipos(
    ['jcp', 'tesouro'],
    `RENDIMENTOS SUJEITOS À TRIBUTAÇÃO EXCLUSIVA/DEFINITIVA — JCP e Tesouro Direto (${ano})`,
  );

  const blocos = [
    { id: 'bens', titulo: `Bens e Direitos — posição em 31/12/${ano}`, texto: blocoBens },
    { id: 'isentos', titulo: 'Rendimentos Isentos', texto: blocoIsentos },
    { id: 'exclusiva', titulo: 'Tributação Exclusiva', texto: blocoExclusiva },
  ];

  const copyBlock = (id: string, texto: string) => {
    const done = () => {
      setCopiedId(id);
      showToast('Bloco copiado.');
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(texto).then(done, () => {
        showToast('Não foi possível copiar automaticamente.');
      });
    } else {
      const ta = document.createElement('textarea');
      ta.value = texto;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        done();
      } catch {
        /* cópia indisponível no navegador atual: mantém texto selecionável na tela */
      }
      document.body.removeChild(ta);
    }
  };

  const irLinhas = irMensalCalc(state.operations, state.assets);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Fechamento + Ano */}
        <div className="lg:col-span-5 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Fechamento do ano</CardTitle>
              <CardDescription>
                Progresso: {feitos} de {FECH_ITENS.length} ({formatarPorcento(feitos, FECH_ITENS.length) || '0,0%'})
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Progress value={(feitos / FECH_ITENS.length) * 100} label="Checklist de fechamento anual" />
              <div className="space-y-2.5 pt-1">
                {FECH_ITENS.map(([k, label]) => (
                  <label
                    key={k}
                    className="flex items-start gap-2.5 text-sm leading-snug text-[var(--ink)] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={!!fechItens[k]}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        updateState((prev) => ({
                          ...prev,
                          fechamento: {
                            itens: { ...(prev.fechamento?.itens || {}), [k]: checked },
                          },
                        }));
                      }}
                      className="mt-0.5 h-4 w-4 rounded accent-[#0B7A55] shrink-0"
                    />
                    <span className={fechItens[k] ? 'line-through text-[var(--muted)]' : ''}>
                      {label}
                    </span>
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Ano-calendário</CardTitle>
              <CardDescription>
                Posição em 31/12 calculada apenas com operações até essa data (sempre mês/ano do calendário).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Label htmlFor="dec-ano">Ano da declaração</Label>
              <Select
                id="dec-ano"
                value={String(ano)}
                onChange={(e) => setAno(Number(e.target.value))}
              >
                {[2023, 2024, 2025, 2026, 2027].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </Select>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>IR mensal (vendas)</CardTitle>
              <CardDescription>
                Estimativa pelas operações lançadas (ações+ETF 15% com isenção de R$ 20 mil em ações; FII 20% sem isenção).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {!irLinhas.length ? (
                <p className="text-xs text-[var(--muted)]">
                  Nenhuma venda lançada ainda. Quando vender algo, o resultado e o DARF estimado aparecem aqui.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-soft)]">
                  {irLinhas
                    .slice()
                    .reverse()
                    .map((L) => {
                      const rot = `${MESES_LONGOS[Number(L.mes.slice(5, 7)) - 1]}/${L.mes.slice(0, 4)}`;
                      return (
                        <div key={L.mes} className="py-2.5 text-xs space-y-1 tabular-nums">
                          <p className="font-bold capitalize text-[var(--ink-strong)]">{rot}</p>
                          {L.vAcao > 0 && (
                            <p className="text-[var(--muted)]">
                              Ações: vendas {maskText(fmt(L.vAcao))} · resultado {maskText(fmt(L.rAcao))}
                              {L.isentoAcao ? ' (lucro isento até R$ 20 mil)' : ''}
                            </p>
                          )}
                          {L.vEtf > 0 && (
                            <p className="text-[var(--muted)]">
                              ETFs: vendas {maskText(fmt(L.vEtf))} · resultado {maskText(fmt(L.rEtf))}
                            </p>
                          )}
                          {L.vFii > 0 && (
                            <p className="text-[var(--muted)]">
                              FIIs: vendas {maskText(fmt(L.vFii))} · resultado {maskText(fmt(L.rFii))} (20%)
                            </p>
                          )}
                          {L.darf > 0 ? (
                            <p className="font-semibold text-[var(--ink-strong)]">
                              DARF ESTIMATIVA: {maskText(fmt(L.darf))}{' '}
                              <span className="font-normal text-[var(--muted)]">(cód. 6015)</span>
                            </p>
                          ) : (
                            <p className="text-[var(--muted)]">
                              Sem imposto neste mês.
                              {(L.carryRV > 0 || L.carryFII > 0) &&
                                ` Prejuízo a compensar: ${L.carryRV > 0 ? `RV ${maskText(fmt(L.carryRV))}` : ''}${
                                  L.carryRV > 0 && L.carryFII > 0 ? ' · ' : ''
                                }${L.carryFII > 0 ? `FII ${maskText(fmt(L.carryFII))}` : ''}`}
                            </p>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
              {cicloCloseDay && (
                <p className="text-[11px] text-[var(--muted)]">
                  O IR mensal segue sempre o mês do calendário (regra da Receita Federal).
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Blocos copiáveis DIRPF */}
        <div className="lg:col-span-7 space-y-4">
          {blocos.map((b) => (
            <Card key={b.id}>
              <CardHeader>
                <CardTitle>{b.titulo}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <pre className="salro-num-blur whitespace-pre-wrap break-words rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-soft)] p-3.5 text-xs leading-relaxed text-[var(--ink)] font-mono">
                  {maskText(b.texto)}
                </pre>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => copyBlock(b.id, b.texto)}
                >
                  {copiedId === b.id ? (
                    <>
                      <Check className="w-4 h-4 text-[#0B7A55]" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Copiar bloco
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
