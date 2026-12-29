import { dataBR, dataLocalISO } from './format';
import { MESES_CURTOS } from './types';

export const CICLO_INICIO_KEY = 'mdi-cycleStartDay';
export const CICLO_FECH_KEY = 'mdi-cycleCloseDay';
export const CICLO_FIX_1615_KEY = 'mdi-cycleFix1615';

export function aplicarMigracaoCiclo1615(): void {
  try {
    if (localStorage.getItem(CICLO_FIX_1615_KEY)) return;
    if (localStorage.getItem(CICLO_FECH_KEY) === '25') {
      localStorage.setItem(CICLO_FECH_KEY, '15');
      localStorage.setItem(CICLO_INICIO_KEY, '16');
    }
    localStorage.setItem(CICLO_FIX_1615_KEY, '1');
  } catch {
    /* armazenamento do aparelho indisponível: tenta de novo na próxima abertura, sem travar a tela */
  }
}

export function cicloInicioParaFechamento(d: number): number {
  return d >= 31 ? 1 : d + 1;
}

export function cicloFechamentoParaInicio(s: number): number {
  return s <= 1 ? 31 : s - 1;
}

export function cicloFechamento(): number | null {
  try {
    const n = parseInt(localStorage.getItem(CICLO_FECH_KEY) || '', 10);
    return n >= 1 && n <= 31 ? n : null;
  } catch {
    return null;
  }
}

export function cicloInicio(): number | null {
  const d = cicloFechamento();
  if (!d) return null;
  try {
    const n = parseInt(localStorage.getItem(CICLO_INICIO_KEY) || '', 10);
    if (n >= 1 && n <= 31 && cicloFechamentoParaInicio(n) === d) return n;
  } catch {
    /* armazenamento do aparelho indisponível: segue sem travar a tela */
  }
  return cicloInicioParaFechamento(d);
}

export function salvarCicloStorage(s: number, d: number): void {
  try {
    localStorage.setItem(CICLO_INICIO_KEY, String(s));
    localStorage.setItem(CICLO_FECH_KEY, String(d));
  } catch {
    /* armazenamento do aparelho indisponível: segue sem travar a tela */
  }
}

export function limparCicloStorage(): void {
  try {
    localStorage.removeItem(CICLO_INICIO_KEY);
    localStorage.removeItem(CICLO_FECH_KEY);
  } catch {
    /* armazenamento do aparelho indisponível: segue sem travar a tela */
  }
}

export function ultimoDiaMes(y: number, m: number): number {
  return new Date(y, m + 1, 0).getDate();
}

export function cicloDiaFechamento(y: number, m: number, d: number): number {
  return Math.min(d, ultimoDiaMes(y, m));
}

export function periodoChaveDe(iso: string, fechamento?: number | null): string {
  if (!iso) return '';
  const s = String(iso);
  const y = Number(s.slice(0, 4));
  const m = Number(s.slice(5, 7)) - 1;
  const d = Number(s.slice(8, 10));
  if (!y || m < 0 || m > 11 || !d) return s.slice(0, 7);
  const closeDay = fechamento === undefined ? cicloFechamento() : fechamento;
  if (!closeDay) return s.slice(0, 7);
  if (d <= cicloDiaFechamento(y, m, closeDay)) {
    return y + '-' + String(m + 1).padStart(2, '0');
  }
  const nd = new Date(y, m + 1, 1);
  return nd.getFullYear() + '-' + String(nd.getMonth() + 1).padStart(2, '0');
}

export function periodoIntervalo(
  y: number,
  m: number,
  fechamento?: number | null,
): { inicio: string; fim: string } {
  const closeDay = fechamento === undefined ? cicloFechamento() : fechamento;
  if (!closeDay) {
    return {
      inicio: y + '-' + String(m + 1).padStart(2, '0') + '-01',
      fim:
        y +
        '-' +
        String(m + 1).padStart(2, '0') +
        '-' +
        String(ultimoDiaMes(y, m)).padStart(2, '0'),
    };
  }
  const fim =
    y +
    '-' +
    String(m + 1).padStart(2, '0') +
    '-' +
    String(cicloDiaFechamento(y, m, closeDay)).padStart(2, '0');
  const prev = new Date(y, m - 1, 1);
  const py = prev.getFullYear();
  const pm = prev.getMonth();
  const iniD = new Date(py, pm, cicloDiaFechamento(py, pm, closeDay) + 1);
  return { inicio: dataLocalISO(iniD), fim };
}

export function periodoRotuloIntervalo(
  y: number,
  m: number,
  fechamento?: number | null,
): string {
  const r = periodoIntervalo(y, m, fechamento);
  const sd = Number(r.inicio.slice(8, 10));
  const sm = Number(r.inicio.slice(5, 7)) - 1;
  const sy = Number(r.inicio.slice(0, 4));
  const ed = Number(r.fim.slice(8, 10));
  const em = Number(r.fim.slice(5, 7)) - 1;
  const ey = Number(r.fim.slice(0, 4));
  if (sy !== ey) {
    return `${sd} ${MESES_CURTOS[sm]} ${sy} – ${ed} ${MESES_CURTOS[em]} ${ey}`;
  }
  if (sm === em) return `${sd}–${ed} ${MESES_CURTOS[em]}`;
  return `${sd} ${MESES_CURTOS[sm]} – ${ed} ${MESES_CURTOS[em]}`;
}

export function periodoIntervaloDeChave(k: string, fechamento?: number | null): string {
  return periodoRotuloIntervalo(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, fechamento);
}

export function periodoChaveAtual(fechamento?: number | null): string {
  return periodoChaveDe(dataLocalISO(), fechamento);
}

export function periodoAtualRotulo(fechamento?: number | null): string {
  return periodoIntervaloDeChave(periodoChaveAtual(fechamento), fechamento);
}

export function cicloExemploTexto(d: number | null): string {
  if (!d) {
    const now = new Date();
    const r = periodoIntervalo(now.getFullYear(), now.getMonth(), null);
    return `Hoje vale o mês do calendário: o período atual vai de ${dataBR(r.inicio)} a ${dataBR(r.fim)}. Digite o dia de início ou de fechamento para ver o exemplo do seu ciclo.`;
  }
  const k = periodoChaveDe(dataLocalISO(), d);
  const r = periodoIntervalo(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, d);
  return `Exemplo com as datas de hoje: seu período atual iria de ${dataBR(r.inicio)} a ${dataBR(r.fim)} (${periodoIntervaloDeChave(k, d)}). Nada muda até tocar em Salvar.`;
}
