import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyQuotesToAssets,
  fetchBrapiQuotes,
  parseBrapiQuotes,
} from '@/lib/brapi';
import {
  aplicarMigracaoCiclo1615,
  cicloFechamento,
  limparCicloStorage,
  salvarCicloStorage,
} from '@/lib/cycle';
import { maskNumericText } from '@/lib/format';
import {
  getToken,
  loadCotAutoTimestamp,
  loadState,
  loadTema,
  loadValoresOcultos,
  nuvemCfg,
  nuvemSaveCfg,
  persistLocal,
  registrarSnapshotNoEstado,
  saveCotAutoTimestamp,
  saveTema,
  saveValoresOcultos,
  setToken,
  syncMarcarPendente,
  syncPendente,
} from '@/lib/storage';
import { isSyncConfigured, mergeRemoteState, nuvemURL } from '@/lib/sync';
import type { AppState, CloudConfig, TabId, ThemeMode } from '@/lib/types';
import { computePositions } from '@/lib/calculations';
import { ConfirmDialog } from '@/components/ui/controls';

interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
}

interface AppContextValue {
  state: AppState;
  updateState: (updater: (prev: AppState) => AppState, skipSync?: boolean) => void;
  replaceState: (next: AppState) => void;
  tema: ThemeMode;
  toggleTema: () => void;
  valoresOcultos: boolean;
  toggleValoresOcultos: () => void;
  maskText: (s: string) => string;
  tab: TabId;
  setTab: (tab: TabId) => void;
  activePanel: string | null;
  setActivePanel: (panel: string | null) => void;
  toast: string | null;
  showToast: (msg: string) => void;
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
  brapiToken: string;
  saveBrapiToken: (t: string) => void;
  cloudConfig: CloudConfig;
  syncStatus: '' | 'rodando' | 'erro';
  pendingSync: boolean;
  saveCloudConfig: (url: string, key: string) => Promise<void>;
  pushCloudManual: () => Promise<string>;
  pullCloudManual: () => Promise<{ status: 'ok' | 'empty' | 'invalid' | 'error'; message?: string; remote?: AppState; updatedAt?: string; quando?: string }>;
  applyCloudImport: (remote: AppState, updatedAt?: string) => void;
  cicloCloseDay: number | null;
  saveCiclo: (startDay: number, closeDay: number) => void;
  clearCiclo: () => void;
  autoQuoteNotice: string | null;
  setAutoQuoteNotice: (msg: string | null) => void;
  openCsvFocus: boolean;
  requestCsvFocus: () => void;
  clearCsvFocus: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser usado dentro de AppProvider');
  return ctx;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  useState(() => {
    aplicarMigracaoCiclo1615();
    return true;
  });

  const [state, setState] = useState<AppState>(() => {
    const initial = loadState();
    const withSnap = registrarSnapshotNoEstado(initial);
    persistLocal(withSnap);
    return withSnap;
  });
  const stateRef = useRef(state);
  stateRef.current = state;

  const [tema, setTema] = useState<ThemeMode>(() => loadTema());
  const [valoresOcultos, setValoresOcultos] = useState<boolean>(() => loadValoresOcultos());
  const [tab, setTabState] = useState<TabId>('carteira');
  const [activePanel, setActivePanel] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [confirmReq, setConfirmReq] = useState<{
    opts: ConfirmOptions;
    resolve: (ok: boolean) => void;
  } | null>(null);

  const [brapiToken, setBrapiToken] = useState<string>(() => getToken());
  const [cloudConfig, setCloudConfig] = useState<CloudConfig>(() => nuvemCfg());
  const [syncStatus, setSyncStatus] = useState<'' | 'rodando' | 'erro'>('');
  const [pendingSync, setPendingSync] = useState<boolean>(() => syncPendente());
  const [cicloCloseDay, setCicloCloseDay] = useState<number | null>(() => cicloFechamento());
  const [autoQuoteNotice, setAutoQuoteNotice] = useState<string | null>(null);
  const [openCsvFocus, setOpenCsvFocus] = useState(false);

  const syncProntoRef = useRef(false);
  const syncRodandoRef = useRef(false);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncUltimaPuxadaRef = useRef(0);
  const cotAutoFeitoRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3600);
  }, []);

  const confirm = useCallback((opts: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setConfirmReq({ opts, resolve });
    });
  }, []);

  const setTab = useCallback((next: TabId) => {
    setTabState(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.tema = tema;
    root.classList.toggle('dark', tema === 'escuro');
    saveTema(tema);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', tema === 'escuro' ? '#071226' : '#091835');
  }, [tema]);

  useEffect(() => {
    document.body.classList.toggle('salro-valores-ocultos', valoresOcultos);
    saveValoresOcultos(valoresOcultos);
  }, [valoresOcultos]);

  const toggleTema = useCallback(() => {
    setTema((t) => (t === 'escuro' ? 'claro' : 'escuro'));
  }, []);

  const toggleValoresOcultos = useCallback(() => {
    setValoresOcultos((v) => !v);
  }, []);

  const maskText = useCallback(
    (s: string) => (valoresOcultos ? maskNumericText(s) : s),
    [valoresOcultos],
  );

  const refreshCloudState = useCallback(() => {
    setCloudConfig(nuvemCfg());
    setPendingSync(syncPendente());
  }, []);

  const syncPushRef = useRef<() => Promise<boolean>>(async () => false);

  const scheduleAutoSync = useCallback(() => {
    const c = nuvemCfg();
    if (!isSyncConfigured(c)) return;
    syncMarcarPendente(true);
    setPendingSync(true);
    if (!syncProntoRef.current) return;
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      syncTimerRef.current = null;
      void syncPushRef.current();
    }, 4000);
  }, []);

  const syncPush = useCallback(async (): Promise<boolean> => {
    const c = nuvemCfg();
    if (!isSyncConfigured(c)) return false;
    if (syncRodandoRef.current) {
      scheduleAutoSync();
      return false;
    }
    syncRodandoRef.current = true;
    setSyncStatus('rodando');
    try {
      const readRes = await fetch(nuvemURL(c, 'read'));
      const readJson = (await readRes.json()) as {
        ok?: boolean;
        exists?: boolean;
        data?: AppState;
        updatedAt?: string;
      };
      let payload = stateRef.current;
      if (
        readJson?.ok &&
        readJson.exists &&
        readJson.data &&
        String(readJson.updatedAt || '') !== String(c.remoteAt || '')
      ) {
        const merged = mergeRemoteState(payload, readJson.data, true);
        if (merged.mudou) {
          payload = merged.next;
          stateRef.current = payload;
          persistLocal(payload);
          setState(payload);
        }
      }
      const writeRes = await fetch(nuvemURL(c, 'write'), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });
      const writeJson = (await writeRes.json()) as { ok?: boolean; updatedAt?: string };
      syncRodandoRef.current = false;
      if (!writeJson?.ok) {
        setSyncStatus('erro');
        return false;
      }
      setSyncStatus('');
      syncMarcarPendente(false);
      setPendingSync(false);
      const nextCfg: CloudConfig = {
        ...nuvemCfg(),
        ...(writeJson.updatedAt ? { remoteAt: writeJson.updatedAt } : {}),
        ultimoEnvio: new Date().toLocaleString('pt-BR'),
        ultimaSync: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      };
      nuvemSaveCfg(nextCfg);
      setCloudConfig(nextCfg);
      const updated = { ...stateRef.current, ultimoBackup: new Date().toISOString().slice(0, 10) };
      stateRef.current = updated;
      persistLocal(updated);
      setState(updated);
      return true;
    } catch {
      syncRodandoRef.current = false;
      setSyncStatus('erro');
      return false;
    }
  }, [scheduleAutoSync]);

  syncPushRef.current = syncPush;

  const syncPull = useCallback(async (): Promise<boolean> => {
    const c = nuvemCfg();
    if (!isSyncConfigured(c) || syncRodandoRef.current) return false;
    if (syncPendente()) return syncPush();
    syncRodandoRef.current = true;
    setSyncStatus('rodando');
    try {
      const res = await fetch(nuvemURL(c, 'read'));
      const json = (await res.json()) as {
        ok?: boolean;
        exists?: boolean;
        data?: AppState;
        updatedAt?: string;
      };
      syncRodandoRef.current = false;
      setSyncStatus('');
      syncUltimaPuxadaRef.current = Date.now();
      if (!json?.ok || !json.exists || !json.data) {
        refreshCloudState();
        return false;
      }
      const merged = mergeRemoteState(stateRef.current, json.data, false);
      if (merged.mudou) {
        stateRef.current = merged.next;
        persistLocal(merged.next);
        setState(merged.next);
      }
      const nextCfg: CloudConfig = {
        ...nuvemCfg(),
        ...(json.updatedAt ? { remoteAt: json.updatedAt } : {}),
        ultimaSync: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      };
      nuvemSaveCfg(nextCfg);
      setCloudConfig(nextCfg);
      return merged.mudou;
    } catch {
      syncRodandoRef.current = false;
      setSyncStatus('erro');
      return false;
    }
  }, [refreshCloudState, syncPush]);

  const updateState = useCallback(
    (updater: (prev: AppState) => AppState, skipSync = false) => {
      setState((prev) => {
        const next = updater(prev);
        stateRef.current = next;
        persistLocal(next);
        return next;
      });
      if (!skipSync) scheduleAutoSync();
    },
    [scheduleAutoSync],
  );

  const replaceState = useCallback(
    (next: AppState) => {
      const normalized: AppState = {
        ...next,
        histProventos: next.histProventos || {},
        operations: next.operations || [],
        proceeds: next.proceeds || [],
        quotes: next.quotes || {},
      };
      stateRef.current = normalized;
      persistLocal(normalized);
      setState(normalized);
      scheduleAutoSync();
    },
    [scheduleAutoSync],
  );

  const saveBrapiToken = useCallback((t: string) => {
    setToken(t);
    setBrapiToken(t);
  }, []);

  const saveCloudConfig = useCallback(
    async (url: string, key: string) => {
      const next: CloudConfig = { ...nuvemCfg(), url, key };
      nuvemSaveCfg(next);
      setCloudConfig(next);
      syncProntoRef.current = true;
      if (syncPendente()) await syncPush();
      else await syncPull();
    },
    [syncPull, syncPush],
  );

  const pushCloudManual = useCallback(async (): Promise<string> => {
    const c = nuvemCfg();
    if (!isSyncConfigured(c)) return 'Salve o link e a chave da nuvem primeiro.';
    const res = await fetch(nuvemURL(c, 'write'), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(stateRef.current),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string; updatedAt?: string };
    if (!json?.ok) throw new Error(json?.error || 'resposta inesperada');
    const nowStr = new Date().toLocaleString('pt-BR');
    const nextCfg: CloudConfig = {
      ...c,
      ...(json.updatedAt ? { remoteAt: json.updatedAt } : {}),
      ultimoEnvio: nowStr,
      ultimaSync: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    };
    nuvemSaveCfg(nextCfg);
    setCloudConfig(nextCfg);
    syncMarcarPendente(false);
    setPendingSync(false);
    updateState((prev) => ({ ...prev, ultimoBackup: new Date().toISOString().slice(0, 10) }), true);
    return `Backup enviado pra nuvem (${nowStr}).`;
  }, [updateState]);

  const pullCloudManual = useCallback(async () => {
    const c = nuvemCfg();
    if (!isSyncConfigured(c)) {
      return { status: 'error' as const, message: 'Salve o link e a chave da nuvem primeiro.' };
    }
    const res = await fetch(nuvemURL(c, 'read'));
    const json = (await res.json()) as {
      ok?: boolean;
      exists?: boolean;
      data?: AppState;
      updatedAt?: string;
      error?: string;
    };
    if (!json?.ok) throw new Error(json?.error || 'resposta inesperada');
    if (!json.exists || !json.data) {
      return { status: 'empty' as const, message: 'Ainda não há backup na nuvem. Envie um primeiro.' };
    }
    if (!json.data.assets || !json.data.operations) {
      return {
        status: 'invalid' as const,
        message: 'O backup da nuvem está num formato inesperado — nada foi alterado.',
      };
    }
    const quando = json.updatedAt
      ? new Date(json.updatedAt).toLocaleString('pt-BR')
      : 'data desconhecida';
    return { status: 'ok' as const, remote: json.data, updatedAt: json.updatedAt, quando };
  }, []);

  const applyCloudImport = useCallback(
    (remote: AppState, updatedAt?: string) => {
      const c = nuvemCfg();
      const nextCfg: CloudConfig = {
        ...c,
        ...(updatedAt ? { remoteAt: updatedAt } : {}),
        ultimaBaixa: new Date().toLocaleString('pt-BR'),
      };
      nuvemSaveCfg(nextCfg);
      setCloudConfig(nextCfg);
      replaceState({
        ...remote,
        ultimoBackup: new Date().toISOString().slice(0, 10),
      });
    },
    [replaceState],
  );

  const saveCiclo = useCallback((startDay: number, closeDay: number) => {
    salvarCicloStorage(startDay, closeDay);
    setCicloCloseDay(closeDay);
  }, []);

  const clearCiclo = useCallback(() => {
    limparCicloStorage();
    setCicloCloseDay(null);
  }, []);

  const cotAutoTalvez = useCallback(() => {
    if (cotAutoFeitoRef.current) return;
    const token = getToken();
    if (!token) return;
    const ultima = loadCotAutoTimestamp();
    if (ultima && Date.now() - ultima < 6 * 3600 * 1000) return;
    const cur = stateRef.current;
    const pos = computePositions(cur.operations, null);
    const alvo = cur.assets.filter((a) => a.type !== 'tesouro' && pos[a.id]?.qty > 0);
    if (!alvo.length) return;
    cotAutoFeitoRef.current = true;
    const tickers = alvo.map((a) => a.ticker);
    fetchBrapiQuotes(tickers, token, false)
      .then((json) => {
        if (json.error && !json.results) return;
        const parsed = parseBrapiQuotes(json, tickers);
        const applied = applyQuotesToAssets(stateRef.current.assets, stateRef.current.quotes, parsed.aplicadas);
        if (applied.count > 0) {
          saveCotAutoTimestamp(Date.now());
          updateState((prev) => registrarSnapshotNoEstado({ ...prev, quotes: applied.quotes }));
          const agora = new Date();
          const hhmm = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
          setAutoQuoteNotice(`Cotações atualizadas automaticamente às ${hhmm}.`);
        }
      })
      .catch(() => {
        cotAutoFeitoRef.current = false;
      });
  }, [updateState]);

  useEffect(() => {
    const c = nuvemCfg();
    if (!isSyncConfigured(c)) {
      syncProntoRef.current = true;
    } else if (syncPendente()) {
      syncProntoRef.current = true;
      scheduleAutoSync();
    } else {
      void syncPull().finally(() => {
        syncProntoRef.current = true;
        if (syncPendente()) scheduleAutoSync();
      });
    }
    cotAutoTalvez();

    const onVisibility = () => {
      if (document.hidden) {
        if (syncTimerRef.current) {
          clearTimeout(syncTimerRef.current);
          syncTimerRef.current = null;
          void syncPush();
        }
      } else {
        if (syncProntoRef.current && isSyncConfigured(nuvemCfg())) {
          if (syncPendente()) void syncPush();
          else if (Date.now() - syncUltimaPuxadaRef.current >= 15000) void syncPull();
        }
        cotAutoTalvez();
      }
    };
    const onFocus = () => {
      if (!syncProntoRef.current || !isSyncConfigured(nuvemCfg())) return;
      if (syncPendente()) void syncPush();
      else if (Date.now() - syncUltimaPuxadaRef.current >= 15000) void syncPull();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
    };
  }, [cotAutoTalvez, scheduleAutoSync, syncPull, syncPush]);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      updateState,
      replaceState,
      tema,
      toggleTema,
      valoresOcultos,
      toggleValoresOcultos,
      maskText,
      tab,
      setTab,
      activePanel,
      setActivePanel,
      toast,
      showToast,
      confirm,
      brapiToken,
      saveBrapiToken,
      cloudConfig,
      syncStatus,
      pendingSync,
      saveCloudConfig,
      pushCloudManual,
      pullCloudManual,
      applyCloudImport,
      cicloCloseDay,
      saveCiclo,
      clearCiclo,
      autoQuoteNotice,
      setAutoQuoteNotice,
      openCsvFocus,
      requestCsvFocus: () => setOpenCsvFocus(true),
      clearCsvFocus: () => setOpenCsvFocus(false),
    }),
    [
      activePanel,
      applyCloudImport,
      autoQuoteNotice,
      brapiToken,
      cicloCloseDay,
      clearCiclo,
      cloudConfig,
      confirm,
      maskText,
      openCsvFocus,
      pendingSync,
      pullCloudManual,
      pushCloudManual,
      replaceState,
      saveBrapiToken,
      saveCiclo,
      saveCloudConfig,
      setTab,
      showToast,
      state,
      syncStatus,
      tab,
      tema,
      toast,
      toggleTema,
      toggleValoresOcultos,
      updateState,
      valoresOcultos,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={!!confirmReq}
        title={confirmReq?.opts.title || ''}
        description={confirmReq?.opts.description || ''}
        confirmLabel={confirmReq?.opts.confirmLabel || 'Confirmar'}
        destructive={confirmReq?.opts.destructive}
        onConfirm={() => {
          const req = confirmReq;
          setConfirmReq(null);
          req?.resolve(true);
        }}
        onCancel={() => {
          const req = confirmReq;
          setConfirmReq(null);
          req?.resolve(false);
        }}
      />
    </AppContext.Provider>
  );
}
