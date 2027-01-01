export type AssetType = 'acao' | 'fii' | 'etf' | 'tesouro';
export type OperationSide = 'compra' | 'venda';
export type ProceedType = 'dividendo' | 'rend_fii' | 'jcp' | 'tesouro';
export type ThemeMode = 'claro' | 'escuro';
export type TabId = 'carteira' | 'operacoes' | 'proventos' | 'declaracao' | 'ajustes';

export interface Asset {
  id: string;
  ticker: string;
  type: AssetType;
  cnpj: string;
  disc: string;
}

export interface Operation {
  id: string;
  date: string;
  assetId: string;
  side: OperationSide;
  qty: number;
  price: number;
  fees: number;
}

export interface Proceed {
  id: string;
  date: string;
  assetId: string;
  type: ProceedType;
  value: number;
  ir: number;
}

export interface Quote {
  value: number;
  date: string;
  time?: string;
  source?: 'brapi' | 'manual';
  nome?: string;
}

export interface Snapshot {
  mes: string;
  mercado: number;
}

export interface RebalanceTargets {
  acao: number;
  fii: number;
  etf: number;
  tesouro: number;
}

export interface RebalanceConfig {
  aporte: number;
  alvos: RebalanceTargets;
}

export interface AnnouncedProceed {
  ticker: string;
  rate: number;
  qty: number;
  total: number;
  pagamento: string;
}

export interface AnnouncedState {
  quando: string;
  itens: AnnouncedProceed[];
  total: number;
}

export interface FechamentoState {
  itens: Record<string, boolean>;
}

export interface AppState {
  assets: Asset[];
  operations: Operation[];
  proceeds: Proceed[];
  quotes: Record<string, Quote>;
  histProventos: Record<string, number>;
  snapshots?: Snapshot[];
  metaObjetivo?: number;
  meta2mAtual?: number;
  metaRenda?: number;
  rebalance?: RebalanceConfig;
  fechamento?: FechamentoState;
  anunciados?: AnnouncedState;
  ultimoBackup?: string;
}

export interface CloudConfig {
  url?: string;
  key?: string;
  remoteAt?: string;
  ultimoEnvio?: string;
  ultimaBaixa?: string;
  ultimaSync?: string;
}

export interface Position {
  qty: number;
  cost: number;
  pm: number;
  sellResult: number;
  soldQty: number;
}

export interface PositionRow {
  id: string;
  ticker: string;
  asset: Asset;
  pos: Position;
  quote?: Quote;
  merc: number | null;
  dif: number | null;
  difPct: number;
  valor: number;
  pctCarteira: number;
  cor: string;
}

export interface B3ListItem {
  ticker: string;
  name: string;
  type: AssetType;
}

export interface CsvPreview {
  ops: Operation[];
  pvs: Proceed[];
  ign: number;
  dup: number;
  desconhecidos: string[];
  erro?: string;
}

export interface IrMensalRow {
  mes: string;
  vAcao: number;
  rAcao: number;
  vEtf: number;
  rEtf: number;
  vFii: number;
  rFii: number;
  isentoAcao: boolean;
  impRV: number;
  impFII: number;
  darf: number;
  carryRV: number;
  carryFII: number;
}

export interface RebalanceSuggestion {
  ticker: string;
  tipo: AssetType;
  valor: number;
  qtd: number;
  preco: number;
  tesouro: boolean;
  motivos: string[];
  yield12: number;
  maiorClasse: boolean;
}

export interface RebalanceResult {
  aporte: number;
  somaAlvo: number;
  total: number;
  novoTotal: number;
  porTipo: Record<AssetType, number>;
  verba: Record<AssetType, number>;
  alvos: RebalanceTargets;
  sugestoes: RebalanceSuggestion[];
  excluidos: string[];
  rendaMesAtual: number;
  rendaExtra: number;
}

export interface CompareAssetData {
  ticker: string;
  preco: number | null;
  dpa12: number;
  npag: number;
  ult: { t: number; rate: number } | null;
  varDia: number | null;
  min52: number | null;
  max52: number | null;
  hora?: string;
  dy?: number | null;
  teto?: number | null;
  margem?: number | null;
  cart?: {
    pm: number;
    fatia: number;
    dyCusto: number;
    precoSalvo: number | null;
    dpaSalvo: number;
  } | null;
}

export const APP_VERSION = '32.13';

export const ASSET_TYPES: AssetType[] = ['acao', 'fii', 'etf', 'tesouro'];

export const TIPOS: Record<AssetType, string> = {
  acao: 'Ação',
  fii: 'FII',
  etf: 'ETF',
  tesouro: 'Tesouro Direto',
};

export const CLASSES: Record<AssetType, string> = {
  acao: 'Ações',
  fii: 'FIIs',
  etf: 'ETFs',
  tesouro: 'Tesouro Direto',
};

export const CORES_CLASSE: Record<AssetType, string> = {
  acao: '#4E7CA6',
  fii: '#0B7A55',
  etf: '#CD9264',
  tesouro: '#7B6EA8',
};

export const GRUPO_COD: Record<AssetType, string> = {
  acao: 'Grupo 03 — Participações Societárias, Código 01 (Ações)',
  fii: 'Grupo 07 — Fundos, Código 03 (Fundos de Investimento Imobiliário)',
  etf: 'Grupo 07 — Fundos (ETF / fundo de índice)',
  tesouro: 'Grupo 04 — Aplicações e Investimentos, Código 02 (Títulos públicos — Tesouro Direto)',
};

export const PV_TIPOS: Record<ProceedType, string> = {
  dividendo: 'Dividendo (isento)',
  rend_fii: 'Rendimento de FII (isento)',
  jcp: 'JCP (tributação exclusiva)',
  tesouro: 'Juros de Tesouro (tributação exclusiva)',
};

export const SEED: Array<[string, AssetType]> = [
  ['BBSE3', 'acao'],
  ['MXRF11', 'fii'],
  ['Tesouro Selic', 'tesouro'],
];

export const REB_PADRAO: RebalanceConfig = {
  aporte: 500,
  alvos: { acao: 25, fii: 30, etf: 20, tesouro: 25 },
};

export const REB_MULT: Record<string, number> = {
  BBSE3: 2,
  CMIG4: 2,
  TAEE11: 0.5,
  IVVB11: 1.5,
  NASD11: 1.5,
  AUVP11: 1.5,
  GOLD11: 0.7,
};

export const REB_MOTIVO: Record<string, string> = {
  BBSE3: 'sua prioridade definida',
  CMIG4: 'sua prioridade definida',
  TAEE11: 'aporte menor, pela sua estratégia',
  IVVB11: 'reforça a diversificação internacional',
  NASD11: 'reforça a diversificação internacional',
  AUVP11: 'reforça a diversificação internacional',
  GOLD11: 'ouro já tem seu espaço; prioridade menor agora',
};

export const FECH_ITENS: Array<[string, string]> = [
  ['extrato', 'Baixar o extrato de custódia de 31/12 do ano (corretora)'],
  ['notas', 'Baixar as notas de negociação de nov–dez'],
  ['informe', 'Baixar o informe de rendimentos do ano (sai em fevereiro do ano seguinte)'],
  ['pendencias', 'Conferir divergências de quantidade entre o app e o extrato da corretora'],
  ['backup', 'Exportar o backup JSON do app (aba Ajustes)'],
];

export const MESES_LONGOS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export const MESES_CURTOS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
];
