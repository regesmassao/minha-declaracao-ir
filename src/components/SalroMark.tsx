import { APP_VERSION } from '@/lib/types';
import { MARK_LIGHT } from '@/lib/brand-mark';

/**
 * Isotipo oficial Salro (S-árvore): papel #FFFCF5 + faísca Verde Pinheiro
 * #0B7A55, o mesmo desenho do ícone do app. Assina sozinho, sem a palavra
 * Salro ao lado. Não redesenhar em SVG: faísca genérica ou árvore inventada
 * = marca errada.
 */
export function SalroIsotipo({ className = 'h-10 w-auto' }: { className?: string }) {
  return (
    <img
      src={MARK_LIGHT}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`${className} select-none object-contain shrink-0`}
    />
  );
}

export function SalroFooter() {
  return (
    <footer className="mt-10 bg-[#091835] text-[#FFFCF5] border-t-[3px] border-[#C9A227] px-4 pt-9 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] md:pb-12 text-center">
      <div className="mx-auto max-w-5xl flex flex-col items-center gap-2.5">
        {/* Isotipo oficial sozinho e centrado, padrão do Manual (h-14). */}
        <SalroIsotipo className="h-14 w-auto" />
        <p className="text-[15px] font-semibold tracking-tight text-[#FFFCF5]">
          Valorizando cada momento.
        </p>
        <p
          data-salro-nao-ocultar
          className="text-sm text-[#FFFCF5]/85 tabular-nums"
        >
          Meu IR · versão {APP_VERSION}
        </p>
        <a
          href="https://salro.com.br/faq/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-semibold text-[#FFFCF5] underline underline-offset-4 hover:bg-white/10 active:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7A55]"
        >
          Ajuda · dúvidas frequentes
        </a>
      </div>
    </footer>
  );
}
