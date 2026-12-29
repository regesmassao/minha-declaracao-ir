import type { AppState, CloudConfig } from './types';

export function nuvemURL(c: CloudConfig, action: 'read' | 'write'): string {
  const base = c.url || '';
  return `${base}${base.includes('?') ? '&' : '?'}key=${encodeURIComponent(c.key || '')}&action=${action}`;
}

export function isSyncConfigured(c: CloudConfig): boolean {
  return !!(c.url && c.key);
}

function mesclarLista<T extends { id?: string }>(
  local: T[] | undefined,
  remota: T[] | undefined,
  localVence: boolean,
): { lista: T[]; mudou: boolean } {
  const byId = new Map<string, T>();
  let mudou = false;
  for (const it of local || []) {
    if (it && it.id) byId.set(it.id, it);
  }
  for (const it of remota || []) {
    if (!it || !it.id) continue;
    const prev = byId.get(it.id);
    if (!prev) {
      byId.set(it.id, it);
      mudou = true;
    } else if (JSON.stringify(prev) !== JSON.stringify(it) && !localVence) {
      byId.set(it.id, it);
      mudou = true;
    }
  }
  return { lista: Array.from(byId.values()), mudou };
}

export function mergeRemoteState(
  local: AppState,
  remote: AppState,
  localVence: boolean,
): { next: AppState; mudou: boolean } {
  if (!remote || !Array.isArray(remote.assets) || !Array.isArray(remote.operations)) {
    return { next: local, mudou: false };
  }
  let mudou = false;
  const next: AppState = {
    ...local,
    quotes: { ...(local.quotes || {}) },
    histProventos: { ...(local.histProventos || {}) },
  };

  const a = mesclarLista(local.assets, remote.assets, localVence);
  if (a.mudou) {
    next.assets = a.lista;
    mudou = true;
  }
  const o = mesclarLista(local.operations, remote.operations, localVence);
  if (o.mudou) {
    next.operations = o.lista;
    mudou = true;
  }
  const pv = mesclarLista(local.proceeds || [], remote.proceeds || [], localVence);
  if (pv.mudou) {
    next.proceeds = pv.lista;
    mudou = true;
  }

  for (const id of Object.keys(remote.quotes || {})) {
    const rq = remote.quotes[id];
    const lq = next.quotes[id];
    if (!lq || (rq.date || '') > (lq.date || '')) {
      next.quotes[id] = rq;
      mudou = true;
    }
  }

  const sn = new Map<string, { mes: string; mercado: number }>();
  for (const x of local.snapshots || []) sn.set(x.mes, x);
  for (const x of remote.snapshots || []) {
    const prev = sn.get(x.mes);
    if (!prev || prev.mercado !== x.mercado) {
      sn.set(x.mes, x);
      mudou = true;
    }
  }
  if (sn.size) {
    next.snapshots = Array.from(sn.values()).sort((x, y) => (x.mes < y.mes ? -1 : 1));
  }

  for (const k of Object.keys(remote.histProventos || {})) {
    if (next.histProventos[k] == null) {
      next.histProventos[k] = remote.histProventos[k];
      mudou = true;
    }
  }

  if (next.metaRenda == null && remote.metaRenda != null) {
    next.metaRenda = remote.metaRenda;
    mudou = true;
  }
  if (next.meta2mAtual == null && remote.meta2mAtual != null) {
    next.meta2mAtual = remote.meta2mAtual;
    mudou = true;
  }
  if (next.metaObjetivo == null && remote.metaObjetivo != null) {
    next.metaObjetivo = remote.metaObjetivo;
    mudou = true;
  }
  if (!next.rebalance && remote.rebalance) {
    next.rebalance = remote.rebalance;
    mudou = true;
  }
  if (remote.fechamento?.itens) {
    const itens = { ...(next.fechamento?.itens || {}) };
    for (const k of Object.keys(remote.fechamento.itens)) {
      if (!(k in itens)) {
        itens[k] = remote.fechamento.itens[k];
        mudou = true;
      }
    }
    next.fechamento = { itens };
  }

  return { next, mudou };
}
