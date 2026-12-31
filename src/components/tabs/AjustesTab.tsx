import { useEffect, useState } from 'react';
import { Check, Cloud, Copy, Download, FileSpreadsheet, KeyRound, Upload } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { assetById } from '@/lib/calculations';
import {
  cicloExemploTexto,
  cicloFechamentoParaInicio,
  cicloInicio,
  cicloInicioParaFechamento,
  periodoAtualRotulo,
} from '@/lib/cycle';
import { downloadExcel } from '@/lib/excel';
import { uid } from '@/lib/format';
import { copiarTexto, textoAcessoNuvem } from '@/lib/copiarAcesso';
import { loadSalroContaEmail } from '@/lib/storage';
import { isSyncConfigured } from '@/lib/sync';
import { APP_VERSION, TIPOS, type AppState, type AssetType } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, SecretInput, Select, Textarea } from '@/components/ui/controls';

export function AjustesTab() {
  const {
    state,
    updateState,
    replaceState,
    brapiToken,
    saveBrapiToken,
    cloudConfig,
    saveCloudConfig,
    pushCloudManual,
    pullCloudManual,
    applyCloudImport,
    cicloCloseDay,
    saveCiclo,
    clearCiclo,
    pendingSync,
    confirm,
    showToast,
  } = useApp();

  // Ciclo
  const [cInicio, setCInicio] = useState(() => (cicloCloseDay ? String(cicloInicio() || '') : ''));
  const [cFech, setCFech] = useState(() => (cicloCloseDay ? String(cicloCloseDay) : ''));
  const [cicloErr, setCicloErr] = useState('');

  // Editar ativo
  const [editId, setEditId] = useState(state.assets[0]?.id || '');
  const [editCnpj, setEditCnpj] = useState('');
  const [editDisc, setEditDisc] = useState('');

  // Novo ativo
  const [nvTicker, setNvTicker] = useState('');
  const [nvTipo, setNvTipo] = useState<AssetType>('acao');
  const [nvCnpj, setNvCnpj] = useState('');

  // Token brapi
  const [tokInput, setTokInput] = useState(brapiToken);

  // Nuvem
  const [nvUrl, setNvUrl] = useState(cloudConfig.url || '');
  const [nvKey, setNvKey] = useState(cloudConfig.key || '');
  const [nvMsg, setNvMsg] = useState('');
  const [nvBusy, setNvBusy] = useState(false);
  const [copiado, setCopiado] = useState<'nuvem' | 'token' | null>(null);

  const handleCopiarAcesso = async () => {
    const texto = textoAcessoNuvem(nvUrl, nvKey);
    if (!texto) { setNvMsg('Preencha link e chave primeiro para copiar o acesso.'); return; }
    if (await copiarTexto(texto)) {
      setCopiado('nuvem'); setTimeout(() => setCopiado(null), 2500);
      showToast('Acesso copiado. Inclui a chave secreta: trate como senha, cole só onde confiar.');
    } else showToast('Não consegui copiar neste aparelho. Toque em Mostrar e copie com cuidado.');
  };

  const handleCopiarToken = async () => {
    const t = tokInput.trim();
    if (!t) { showToast('Nenhum token para copiar.'); return; }
    if (await copiarTexto(t)) {
      setCopiado('token'); setTimeout(() => setCopiado(null), 2500);
      showToast('Token copiado. Trate como senha, cole só onde confiar.');
    } else showToast('Não consegui copiar neste aparelho.');
  };

  const salroEmail = loadSalroContaEmail();

  useEffect(() => {
    const a = assetById(state.assets, editId);
    if (a) {
      setEditCnpj(a.cnpj || '');
      setEditDisc(a.disc || '');
    } else if (state.assets[0]) {
      setEditId(state.assets[0].id);
    }
  }, [editId, state.assets]);

  useEffect(() => {
    setTokInput(brapiToken);
  }, [brapiToken]);

  const handleInicioChange = (val: string) => {
    setCInicio(val);
    setCicloErr('');
    const n = parseInt(val, 10);
    if (n >= 1 && n <= 31) setCFech(String(cicloFechamentoParaInicio(n)));
  };

  const handleFechChange = (val: string) => {
    setCFech(val);
    setCicloErr('');
    const n = parseInt(val, 10);
    if (n >= 1 && n <= 31) setCInicio(String(cicloInicioParaFechamento(n)));
  };

  const handleSaveCiclo = () => {
    const s = parseInt(cInicio, 10);
    const d = parseInt(cFech, 10);
    if (!(s >= 1 && s <= 31) || !(d >= 1 && d <= 31) || cicloFechamentoParaInicio(s) !== d) {
      setCicloErr('Dia inválido: digite início e fechamento de 1 a 31 (início é o dia seguinte ao fechamento).');
      return;
    }
    saveCiclo(s, d);
    setCicloErr('');
    showToast(`Ciclo salvo: dia ${s} a dia ${d}.`);
  };

  const handleClearCiclo = () => {
    clearCiclo();
    setCInicio('');
    setCFech('');
    setCicloErr('');
    showToast('Voltou ao mês do calendário. Nenhum lançamento foi apagado.');
  };

  const previewClose = parseInt(cFech, 10);
  const exemploTxt = cicloExemploTexto(
    previewClose >= 1 && previewClose <= 31 ? previewClose : null,
  );

  const handleEditAsset = (e: React.FormEvent) => {
    e.preventDefault();
    updateState((prev) => ({
      ...prev,
      assets: prev.assets.map((a) =>
        a.id === editId ? { ...a, cnpj: editCnpj.trim(), disc: editDisc.trim() } : a,
      ),
    }));
    showToast('Ativo atualizado.');
  };

  const handleAddAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nvTicker.trim()) return;
    const novo = {
      id: uid(),
      ticker: nvTicker.trim(),
      type: nvTipo,
      cnpj: nvCnpj.trim(),
      disc: '',
    };
    updateState((prev) => ({ ...prev, assets: [...prev.assets, novo] }));
    setNvTicker('');
    setNvCnpj('');
    showToast(`${novo.ticker} adicionado à carteira.`);
  };

  const handleExportJson = () => {
    const nextState = { ...state, ultimoBackup: new Date().toISOString().slice(0, 10) };
    updateState(() => nextState, false);
    const blob = new Blob([JSON.stringify(nextState, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'minha-declaracao-ir-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    showToast('Backup JSON exportado.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as AppState;
        if (!parsed.assets || !parsed.operations) throw new Error('formato');
        replaceState({ ...parsed, ultimoBackup: new Date().toISOString().slice(0, 10) });
        showToast('Backup JSON importado com sucesso.');
      } catch {
        showToast('Arquivo de backup inválido.');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  const handleSaveCloud = async () => {
    const u = nvUrl.trim();
    const k = nvKey.trim();
    if (!u.includes('/exec')) {
      setNvMsg('O link precisa ser o do script do Google Apps Script, terminando em /exec.');
      return;
    }
    if (!k) {
      setNvMsg('Cole a chave secreta do script.');
      return;
    }
    setNvBusy(true);
    setNvMsg('Salvando e sincronizando…');
    try {
      await saveCloudConfig(u, k);
      setNvMsg('Nuvem salva neste aparelho.');
      showToast('Nuvem configurada e sincronizando.');
    } finally {
      setNvBusy(false);
    }
  };

  const handlePushCloud = async () => {
    setNvBusy(true);
    setNvMsg('Enviando backup pra nuvem…');
    try {
      const m = await pushCloudManual();
      setNvMsg(m);
      showToast('Backup enviado pra nuvem.');
    } catch (err) {
      setNvMsg(`Não consegui enviar: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setNvBusy(false);
    }
  };

  const handlePullCloud = async () => {
    setNvBusy(true);
    setNvMsg('Buscando backup na nuvem…');
    try {
      const r = await pullCloudManual();
      if (r.status !== 'ok' || !r.remote) {
        setNvMsg(r.message || 'Nada para baixar.');
        return;
      }
      const ok = await confirm({
        title: 'Baixar backup da nuvem?',
        description: `Backup de ${r.quando} (${r.remote.assets.length} ativos, ${r.remote.operations.length} operações).\n\nIsso substitui os dados atuais deste aparelho.`,
        confirmLabel: 'Importar',
        destructive: true,
      });
      if (!ok) {
        setNvMsg('Importação cancelada.');
        return;
      }
      applyCloudImport(r.remote, r.updatedAt);
      setNvMsg('Backup da nuvem importado.');
      showToast('Backup da nuvem importado.');
    } catch (err) {
      setNvMsg(`Não consegui baixar: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setNvBusy(false);
    }
  };

  const cloudReady = isSyncConfigured(cloudConfig);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Ciclo */}
        <Card>
          <CardHeader>
            <CardTitle>Início e fechamento do ciclo</CardTitle>
            <CardDescription>
              Os dois campos andam ligados: início é sempre o dia seguinte ao fechamento. O IR mensal e a
              DIRPF seguem sempre o mês/ano do calendário.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ciclo-inicio">Dia de início (1 a 31)</Label>
                <Input
                  id="ciclo-inicio"
                  type="number"
                  min="1"
                  max="31"
                  inputMode="numeric"
                  placeholder="Ex.: 16"
                  value={cInicio}
                  onChange={(e) => handleInicioChange(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="ciclo-fechamento">Dia de fechamento (1 a 31)</Label>
                <Input
                  id="ciclo-fechamento"
                  type="number"
                  min="1"
                  max="31"
                  inputMode="numeric"
                  placeholder="Ex.: 15"
                  value={cFech}
                  onChange={(e) => handleFechChange(e.target.value)}
                />
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[var(--muted)]">{exemploTxt}</p>
            {cicloErr && <p className="text-xs text-[var(--neg)]">{cicloErr}</p>}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={handleSaveCiclo}>
                Salvar ciclo
              </Button>
              <Button size="sm" variant="secondary" onClick={handleClearCiclo}>
                Usar mês do calendário
              </Button>
            </div>
            <p className="text-xs text-[var(--muted)]">
              {cicloCloseDay
                ? `Ciclo ativo: dia ${cicloInicio()} ao dia ${cicloCloseDay} (${periodoAtualRotulo(cicloCloseDay)}).`
                : 'Atualmente usando mês do calendário (dia 1 ao último dia).'}
            </p>
          </CardContent>
        </Card>

        {/* Backup */}
        <Card>
          <CardHeader>
            <CardTitle>Backup local</CardTitle>
            <CardDescription>
              Os dados ficam neste aparelho (localStorage). Exporte cópias periodicamente.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Button onClick={handleExportJson}>
                <Download className="w-4 h-4" />
                Exportar JSON
              </Button>
              <Button variant="secondary" onClick={() => downloadExcel(state)}>
                <FileSpreadsheet className="w-4 h-4" />
                Exportar Excel (.xlsx)
              </Button>
            </div>
            <div className="pt-1">
              <Label htmlFor="inp-importar">Importar backup (JSON)</Label>
              <input
                id="inp-importar"
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="block w-full text-xs text-[var(--muted)] file:mr-3 file:rounded-xl file:border file:border-[var(--border)] file:bg-[var(--surface-subtle)] file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-[var(--ink-strong)] file:cursor-pointer"
              />
            </div>
            {state.ultimoBackup && (
              <p className="text-xs text-[var(--muted)]">Último backup registrado: {state.ultimoBackup}</p>
            )}
          </CardContent>
        </Card>

        {/* Nuvem Google Drive */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[#4E7CA6]" />
              <CardTitle>Sincronização e cotações automáticas</CardTitle>
            </div>
            <CardDescription>
              Aqui ficam juntos, neste aparelho: o link e a chave secreta da sincronização (Google Drive) e a chave brapi das cotações automáticas. Nada disso entra no backup exportado.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label htmlFor="nv-link">Link do script (…/exec)</Label>
              <Input
                id="nv-link"
                type="text"
                autoComplete="off"
                placeholder="https://script.google.com/macros/s/…/exec"
                value={nvUrl}
                onChange={(e) => setNvUrl(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="nv-chave">Chave secreta</Label>
              <SecretInput
                id="nv-chave"
                label="chave secreta da nuvem"
                data-salro-nao-ocultar
                placeholder="Chave do script"
                value={nvKey}
                onChange={(e) => setNvKey(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={nvBusy} onClick={() => void handleSaveCloud()}>
                Salvar link e chave
              </Button>
              <Button size="sm" variant="secondary" disabled={nvBusy} onClick={() => void handlePushCloud()}>
                <Upload className="w-3.5 h-3.5" />
                Enviar
              </Button>
              <Button size="sm" variant="secondary" disabled={nvBusy} onClick={() => void handlePullCloud()}>
                <Download className="w-3.5 h-3.5" />
                Baixar
              </Button>
              <Button size="sm" variant="secondary" disabled={!nvUrl.trim() || !nvKey.trim()}
                onClick={() => void handleCopiarAcesso()}
                aria-label="Copiar acesso da nuvem (inclui a chave secreta: trate como senha)"
                title="Inclui a chave secreta: trate como senha, cole só onde confiar">
                {copiado === 'nuvem' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiado === 'nuvem' ? 'Copiado' : 'Copiar acesso'}
              </Button>
            </div>
            <p className="text-xs text-[var(--muted)]">
              “Copiar acesso” copia link + chave juntos para colar em outro aparelho ou na Central.
              Inclui a chave secreta: trate como senha e cole só onde confiar.
            </p>
            <div className="border-t border-[var(--border)] pt-4 space-y-3">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#0B7A55]" />
              <p className="font-semibold text-[var(--ink-strong)]">Cotações automáticas (brapi)</p>
            </div>
            <p className="text-xs text-[var(--muted)]">
              A chave fica salva só neste aparelho e nunca entra no backup exportado.
            </p>
            <div>
              <Label htmlFor="br-token">Chave brapi (cotações automáticas)</Label>
              <SecretInput
                id="br-token"
                label="chave brapi"
                data-salro-nao-ocultar
                placeholder="Cole sua chave da brapi.dev"
                value={tokInput}
                onChange={(e) => setTokInput(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => {
                  const t = tokInput.trim();
                  if (!t) {
                    showToast('Cole a chave brapi primeiro.');
                    return;
                  }
                  saveBrapiToken(t);
                  showToast('Chave brapi salva neste aparelho. Cotações automáticas ligadas.');
                }}
              >
                Salvar chave brapi
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  saveBrapiToken('');
                  setTokInput('');
                  showToast('Chave brapi removida deste aparelho.');
                }}
              >
                Remover
              </Button>
              <Button size="sm" variant="secondary" onClick={() => void handleCopiarToken()} disabled={!tokInput.trim()}
                aria-label="Copiar chave brapi (trate como senha)">
                {copiado === 'token' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiado === 'token' ? 'Copiado' : 'Copiar chave brapi'}
              </Button>
            </div>
            <p className="text-xs text-[var(--muted)]">
              {brapiToken
                ? 'Chave brapi salva neste aparelho: ações, FIIs e ETFs atualizam sozinhos ao abrir.'
                : 'Sem chave brapi, o app segue 100% manual: você digita as cotações.'}
            </p>
            <div className="text-xs leading-relaxed text-[var(--muted)] space-y-1">
              <p className="font-semibold text-[var(--ink-strong)]">Como pegar a chave grátis (1 vez):</p>
              <p>1. Abra <a className="underline font-semibold" href="https://brapi.dev" target="_blank" rel="noreferrer">brapi.dev</a> e crie sua conta gratuita.</p>
              <p>2. No painel da brapi, copie o seu token (a chave).</p>
              <p>3. Volte aqui, cole no campo acima e toque em Salvar chave brapi.</p>
              <p>Guarde a chave também no app Senhas: ela é sua, fica só neste aparelho e nunca entra no backup.</p>
            </div>
            </div>
            <p className="text-xs text-[var(--muted)]">
              {nvMsg ||
                (cloudReady
                  ? `${cloudConfig.ultimoEnvio ? `Último envio: ${cloudConfig.ultimoEnvio}` : 'Nuvem configurada'}${
                      pendingSync ? ' · alterações aguardando envio' : ''
                    }`
                  : 'Nuvem ainda não configurada neste aparelho.')}
            </p>
          </CardContent>
        </Card>

        {/* Editar ativo */}
        <Card>
          <CardHeader>
            <CardTitle>Editar ativo</CardTitle>
            <CardDescription>Complete CNPJ e discriminação para os blocos da DIRPF.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleEditAsset} className="space-y-3">
              <div>
                <Label htmlFor="aj-ativo">Ativo</Label>
                <Select id="aj-ativo" value={editId} onChange={(e) => setEditId(e.target.value)}>
                  {state.assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.ticker} — {TIPOS[a.type]}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="aj-cnpj">CNPJ</Label>
                <Input
                  id="aj-cnpj"
                  placeholder="Do informe de rendimentos"
                  value={editCnpj}
                  onChange={(e) => setEditCnpj(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="aj-disc">Discriminação (Bens e Direitos)</Label>
                <Textarea
                  id="aj-disc"
                  rows={3}
                  placeholder="Gerada automaticamente se ficar em branco"
                  value={editDisc}
                  onChange={(e) => setEditDisc(e.target.value)}
                />
              </div>
              <Button type="submit" size="sm">
                Salvar ativo
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Adicionar ativo novo */}
        <Card>
          <CardHeader>
            <CardTitle>Adicionar ativo novo</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddAsset} className="space-y-3">
              <div>
                <Label htmlFor="nv-ticker">Ticker / nome</Label>
                <Input
                  id="nv-ticker"
                  required
                  placeholder="Ex.: TAEE11 ou Tesouro IPCA+ 2035"
                  value={nvTicker}
                  onChange={(e) => setNvTicker(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="nv-tipo">Tipo</Label>
                  <Select id="nv-tipo" value={nvTipo} onChange={(e) => setNvTipo(e.target.value as AssetType)}>
                    <option value="acao">Ação</option>
                    <option value="fii">FII</option>
                    <option value="etf">ETF</option>
                    <option value="tesouro">Tesouro Direto</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="nv-cnpj">CNPJ</Label>
                  <Input
                    id="nv-cnpj"
                    placeholder="Opcional"
                    value={nvCnpj}
                    onChange={(e) => setNvCnpj(e.target.value)}
                  />
                </div>
              </div>
              <Button type="submit" size="sm">
                Adicionar ativo
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Sobre / Conta */}
      <Card>
        <CardContent className="text-xs leading-relaxed text-[var(--muted)] space-y-1">
          <p className="font-semibold text-[var(--ink-strong)]">
            Minha Declaração de IR · versão {APP_VERSION}
          </p>
          {salroEmail && <p>Conta Salro conectada neste aparelho: {salroEmail}</p>}
          <p>
            Sem sincronização automática com corretora ou B3: as operações são lançadas por você ou
            importadas via CSV. Valores sempre em R$.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
