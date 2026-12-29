import { MESES_CURTOS } from './types';

export function uid(): string {
  return 'id' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function fmt(v: number | string | null | undefined): string {
  return (Number(v) || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function fmtMil(v: number): string {
  if (Math.abs(v) >= 1000) {
    return 'R$ ' + (v / 1000).toFixed(1).replace('.', ',') + ' mil';
  }
  return fmt(v);
}

export function num(v: number | string | null | undefined): string {
  return (Number(v) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function pct(v: number | string | null | undefined): string {
  return (
    (Number(v) || 0).toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }) + '%'
  );
}

export function formatarPorcento(parte: number, todo: number): string | null {
  const t = Number(todo);
  const p = Number(parte);
  if (!(t > 0) || !isFinite(p)) return null;
  const v = (p / t) * 100;
  if (p > 0 && v < 0.05) return '<0,1%';
  if (p < 0 && v > -0.05) return '>-0,1%';
  return pct(v);
}

export function maskNumericText(text: string): string {
  return text.replace(/[0-9\uFF10-\uFF19]/g, '\u2022');
}

export function dataLocalISO(d?: Date): string {
  const date = d || new Date();
  return (
    date.getFullYear() +
    '-' +
    String(date.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(date.getDate()).padStart(2, '0')
  );
}

export function hojeISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function dataBR(iso: string): string {
  if (!iso || iso.length < 10) return iso;
  return iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
}

export function mesRotulo(chave: string): string {
  const parts = chave.split('-');
  if (parts.length < 2) return chave;
  return (MESES_CURTOS[Number(parts[1]) - 1] || parts[1]) + '/' + parts[0].slice(2);
}

export function normTxt(x: string): string {
  return String(x || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function b3Norm(x: string): string {
  return String(x || '')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function normTicker(x: string): string {
  return String(x || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function parseNumBR(x: unknown): number {
  if (x == null) return 0;
  let s = String(x).replace(/[R$\s]/g, '');
  if (!s) return 0;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  const v = parseFloat(s);
  return isNaN(v) ? 0 : v;
}

export function parseDataBR(x: unknown): string {
  const s = String(x || '').trim();
  const m = s.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return m[3] + '-' + m[2] + '-' + m[1];
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return '';
}

export function curtoTicker(t: string): string {
  return t.replace(/^Tesouro /, '').replace('Prefixado', 'Pref.');
}
