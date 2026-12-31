import { useState } from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Coins,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Moon,
  Plus,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { SalroFooter, SalroIsotipo } from '@/components/SalroMark';
import { isSyncConfigured } from '@/lib/sync';
import type { TabId } from '@/lib/types';
import { cn } from '@/lib/utils';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof Briefcase }> = [
  { id: 'carteira', label: 'Carteira', icon: Briefcase },
  { id: 'operacoes', label: 'Operações', icon: ArrowLeftRight },
  { id: 'proventos', label: 'Proventos', icon: Coins },
  { id: 'declaracao', label: 'Declaração', icon: FileText },
  { id: 'ajustes', label: 'Ajustes', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    tab,
    setTab,
    tema,
    toggleTema,
    valoresOcultos,
    toggleValoresOcultos,
    toast,
    cloudConfig,
    syncStatus,
    pendingSync,
    requestCsvFocus,
  } = useApp();
  const [sheetOpen, setSheetOpen] = useState(false);

  const cloudConfigured = isSyncConfigured(cloudConfig);
  const syncLabel = !cloudConfigured
    ? 'Dados locais neste aparelho'
    : syncStatus === 'rodando'
      ? 'Sincronizando nuvem…'
      : pendingSync
        ? syncStatus === 'erro'
          ? 'Aguardando envio para nuvem'
          : 'Alterações aguardando envio'
        : `Nuvem sincronizada${cloudConfig.ultimaSync ? ` às ${cloudConfig.ultimaSync}` : ''}`;

  const handleQuickAction = (action: 'operacao' | 'provento' | 'b3') => {
    setSheetOpen(false);
    if (action === 'operacao') {
      setTab('operacoes');
    } else if (action === 'provento') {
      setTab('proventos');
    } else {
      requestCsvFocus();
      setTab('operacoes');
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      {/* Top Bar Apple translúcido com identidade Salro */}
      <header className="sticky top-0 z-30 pt-safe bg-[#091835]/95 dark:bg-[#071226]/92 backdrop-blur-xl border-b border-[#CD9264]/45 text-[#F7F3EA]">
        <div className="mx-auto max-w-5xl px-4 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setTab('carteira')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CD9264] rounded-lg"
            aria-label="Ir para Carteira"
          >
            <SalroIsotipo className="w-5 h-5 shrink-0" color="#0B7A55" />
            <span className="text-[18px] font-bold tracking-tight text-[#FBE5BF]">
              Meu IR
            </span>
          </button>

          {/* Navegação desktop em uma linha */}
          <nav
            aria-label="Seções principais"
            className="hidden md:flex items-center gap-1"
          >
            {NAV_ITEMS.map(({ id, label }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={cn(
                    'whitespace-nowrap shrink-0 rounded-xl px-3.5 py-2.5 min-h-[48px] text-base font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CD9264]',
                    active
                      ? 'bg-white/12 text-[#FBE5BF] font-semibold'
                      : 'text-[#F7F3EA]/72 hover:text-[#FBE5BF] hover:bg-white/[0.06]',
                  )}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-salro-nao-ocultar
              onClick={toggleValoresOcultos}
              aria-pressed={valoresOcultos}
              aria-label={
                valoresOcultos
                  ? 'Mostrar os valores na tela'
                  : 'Ocultar os valores na tela'
              }
              title={valoresOcultos ? 'Mostrar valores' : 'Ocultar valores'}
              className="salro-eye-btn inline-flex items-center gap-1.5 min-h-[48px] px-3.5 rounded-full bg-white/12 hover:bg-white/20 text-[#FBE5BF] text-sm font-semibold border border-white/15 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CD9264]"
            >
              {valoresOcultos ? (
                <EyeOff className="w-4 h-4 shrink-0" />
              ) : (
                <Eye className="w-4 h-4 shrink-0" />
              )}
              <span>
                {valoresOcultos ? 'Mostrar' : 'Ocultar'}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleTema}
              aria-label={tema === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro'}
              title={tema === 'escuro' ? 'Tema claro' : 'Tema escuro'}
              className="inline-flex items-center justify-center h-[48px] w-[48px] rounded-full bg-white/10 hover:bg-white/20 text-[#FBE5BF] border border-white/15 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CD9264]"
            >
              {tema === 'escuro' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Sub-faixa editorial discreta com aviso legal e status de dados */}
      <div className="border-b border-[var(--border-soft)] bg-[var(--surface)]/70">
        <div className="mx-auto max-w-5xl px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[13px] leading-snug text-[var(--muted)]">
          <span>
            Organização pessoal · não substitui o informe da corretora nem a revisão da Receita Federal.
          </span>
          <span className="shrink-0 font-medium text-[var(--ink)]">{syncLabel}</span>
        </div>
      </div>

      {/* Conteúdo */}
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 pt-4 pb-28 md:pb-8">
        <div key={tab} className="animate-salro-enter">
          {children}
        </div>
      </main>

      <SalroFooter />

      {/* Toast discreto */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-4 right-4 bottom-[calc(5.2rem+env(safe-area-inset-bottom,0px))] md:bottom-6 z-40 mx-auto max-w-md rounded-2xl bg-[#091835] text-[#FBE5BF] border border-[#CD9264]/45 px-4 py-3 text-sm font-medium shadow-xl animate-salro-sheet"
        >
          {toast}
        </div>
      )}

      {/* Botão + flutuante (polegar mobile e atalho desktop) */}
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        aria-label="Lançar operação, provento ou importar B3"
        aria-expanded={sheetOpen}
        className="fixed right-4 bottom-[calc(4.9rem+env(safe-area-inset-bottom,0px))] md:bottom-6 md:right-6 z-30 h-[60px] w-[60px] rounded-full bg-[#091835] dark:bg-[#FBE5BF] text-[#FBE5BF] dark:text-[#091835] border-2 border-[#CD9264] shadow-[0_8px_24px_rgba(9,24,53,0.3)] flex items-center justify-center transition-transform duration-150 active:scale-95 hover:opacity-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7A55]"
      >
        <Plus className="w-6 h-6" strokeWidth={2.4} />
      </button>

      {/* Action Sheet estilo Apple */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Novo lançamento"
          onClick={() => setSheetOpen(false)}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-5 pb-safe shadow-2xl animate-salro-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/15 dark:bg-white/20 sm:hidden" />
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-[var(--ink-strong)]">
                Novo lançamento
              </h3>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Fechar menu"
                className="h-12 w-12 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 text-[var(--muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-[var(--border-soft)] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-soft)] overflow-hidden">
              <button
                type="button"
                onClick={() => handleQuickAction('operacao')}
                className="w-full flex items-center gap-3 px-4 py-4 min-h-[60px] text-left text-base font-semibold text-[var(--ink-strong)] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] cursor-pointer"
              >
                <ArrowLeftRight className="w-5 h-5 text-[#0B7A55] shrink-0" />
                Lançar operação
              </button>
              <button
                type="button"
                onClick={() => handleQuickAction('provento')}
                className="w-full flex items-center gap-3 px-4 py-4 min-h-[60px] text-left text-base font-semibold text-[var(--ink-strong)] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] cursor-pointer"
              >
                <Coins className="w-5 h-5 text-[#0B7A55] shrink-0" />
                Lançar provento
              </button>
              <button
                type="button"
                onClick={() => handleQuickAction('b3')}
                className="w-full flex items-center gap-3 px-4 py-4 min-h-[60px] text-left text-base font-semibold text-[var(--ink-strong)] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] cursor-pointer"
              >
                <FileSpreadsheet className="w-5 h-5 text-[#CD9264] shrink-0" />
                Importar movimentação B3 (CSV)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab Bar inferior estilo iOS (mobile) */}
      <nav
        aria-label="Navegação inferior"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 pb-safe bg-[var(--surface)]/88 backdrop-blur-xl border-t border-[var(--border)]"
      >
        <div className="grid grid-cols-5 h-[68px]">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center justify-center gap-1 min-h-[56px] border-t-[3px] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]',
                  active
                    ? 'text-[#0B7A55] dark:text-[#4ade80] border-[#0B7A55] bg-[#0B7A55]/10 font-bold'
                    : 'text-[var(--muted)] border-transparent',
                )}
              >
                <Icon className="w-6 h-6" strokeWidth={active ? 2.3 : 1.8} />
                <span className={cn('text-[12px] leading-none', active ? 'font-bold' : 'font-medium')}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
