import { mercadoTotalComCotacao } from './calculations';
import {
  SEED,
  type AppState,
  type B3ListItem,
  type CloudConfig,
  type ThemeMode,
} from './types';

export const LS_KEY = 'mdi-v1';
export const TEMA_KEY = 'mdi-tema';
export const TOKEN_KEY = 'mdi-brapi-token';
export const NUVEM_LS = 'mdi-nuvem';
export const SYNC_PENDENTE_KEY = 'mdi-sync-pendente';
export const COT_AUTO_KEY = 'mdi-cot-auto';
export const B3_LS = 'mdi-b3lista';
export const DECISAO_KEY = 'mdi-decisao-aporte-adiado-ate';
export const OLHO_KEY = 'salro-valores-ocultos';

export function seedState(): AppState {
  return {
    assets: SEED.map((s, i) => ({
      id: 'a' + (i + 1),
      ticker: s[0],
      type: s[1],
      cnpj: '',
      disc: '',
    })),
    operations: [],
    proceeds: [],
    quotes: {},
    histProventos: {},
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const s = JSON.parse(raw) as AppState;
      if (s && Array.isArray(s.assets)) {
        if (!s.histProventos) s.histProventos = {};
        if (!s.operations) s.operations = [];
        if (!s.proceeds) s.proceeds = [];
        if (!s.quotes) s.quotes = {};
        return s;
      }
    }
  } catch {
    /* dado guardado inválido: segue com o padrão seguro */
  }
  return seedState();
}

export function persistLocal(state: AppState): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch {
    /* armazenamento do aparelho indisponível: segue sem travar a tela */
  }
}

export function registrarSnapshotNoEstado(state: AppState): AppState {
  const mt = mercadoTotalComCotacao(state);
  if (mt === null) return state;
  const hoje = new Date();
  const mes = hoje.getFullYear() + '-' + String(hoje.getMonth() + 1).padStart(2, '0');
  const snaps = (state.snapshots || []).slice();
  const idx = snaps.findIndex((s) => s.mes === mes);
  if (idx >= 0) snaps[idx] = { mes, mercado: mt };
  else snaps.push({ mes, mercado: mt });
  snaps.sort((a, b) => (a.mes < b.mes ? -1 : 1));
  return { ...state, snapshots: snaps };
}

export function loadTema(): ThemeMode {
  try {
    const saved = localStorage.getItem(TEMA_KEY);
    if (saved === 'claro' || saved === 'escuro') return saved;
  } catch {
    /* armazenamento do aparelho indisponível: segue com preferência do sistema */
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'escuro';
  }
  return 'claro';
}

export function saveTema(tema: ThemeMode): void {
  try {
    localStorage.setItem(TEMA_KEY, tema);
  } catch {
    /* armazenamento do aparelho indisponível: segue sem travar a tela */
  }
}

export function loadValoresOcultos(): boolean {
  try {
    return localStorage.getItem(OLHO_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveValoresOcultos(hidden: boolean): void {
  try {
    localStorage.setItem(OLHO_KEY, hidden ? '1' : '0');
  } catch {
    /* armazenamento do aparelho indisponível: segue sem travar a tela */
  }
}

export function getToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setToken(t: string): void {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* armazenamento do aparelho indisponível: segue sem travar a tela */
  }
}

export function nuvemCfg(): CloudConfig {
  try {
    return JSON.parse(localStorage.getItem(NUVEM_LS) || '{}') as CloudConfig;
  } catch {
    return {};
  }
}

export function nuvemSaveCfg(c: CloudConfig): void {
  try {
    localStorage.setItem(NUVEM_LS, JSON.stringify(c));
  } catch {
    /* dado guardado inválido: segue com o padrão seguro */
  }
}

export function syncPendente(): boolean {
  try {
    return localStorage.getItem(SYNC_PENDENTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function syncMarcarPendente(v: boolean): void {
  try {
    if (v) localStorage.setItem(SYNC_PENDENTE_KEY, '1');
    else localStorage.removeItem(SYNC_PENDENTE_KEY);
  } catch {
    /* armazenamento do aparelho indisponível: segue sem travar a tela */
  }
}

export function decisaoAdiadaAte(): string {
  try {
    return localStorage.getItem(DECISAO_KEY) || '';
  } catch {
    return '';
  }
}

export function salvarDecisaoAdiadaAte(iso: string): void {
  try {
    localStorage.setItem(DECISAO_KEY, iso);
  } catch {
    /* armazenamento do aparelho indisponível: segue sem travar a tela */
  }
}

export function loadCotAutoTimestamp(): number {
  try {
    return Number(localStorage.getItem(COT_AUTO_KEY) || 0);
  } catch {
    return 0;
  }
}

export function saveCotAutoTimestamp(ts: number): void {
  try {
    localStorage.setItem(COT_AUTO_KEY, String(ts));
  } catch {
    /* armazenamento do aparelho indisponível: segue sem travar a tela */
  }
}

export function loadB3Cache(): B3ListItem[] | null {
  try {
    const raw = JSON.parse(localStorage.getItem(B3_LS) || 'null') as {
      quando?: number;
      itens?: Array<[string, string, string] | B3ListItem>;
    } | null;
    if (raw?.itens?.length && raw.quando && Date.now() - raw.quando < 7 * 24 * 3600 * 1000) {
      return raw.itens.map((it) => {
        if (Array.isArray(it)) {
          const tp = it[2] === 'fii' || it[2] === 'etf' || it[2] === 'tesouro' ? it[2] : 'acao';
          return { ticker: it[0], name: it[1] || '', type: tp };
        }
        return it;
      });
    }
  } catch {
    /* dado guardado inválido: segue com o padrão seguro */
  }
  return null;
}

export function hasSalroConta(): boolean {
  try {
    const raw = JSON.parse(localStorage.getItem('sm-conta') || 'null') as {
      email?: string;
      token?: string;
    } | null;
    return !!(raw && raw.token);
  } catch {
    return false;
  }
}

export function loadSalroContaEmail(): string | null {
  try {
    const raw = JSON.parse(localStorage.getItem('sm-conta') || 'null') as {
      email?: string;
      token?: string;
    } | null;
    return raw?.email || null;
  } catch {
    return null;
  }
}
