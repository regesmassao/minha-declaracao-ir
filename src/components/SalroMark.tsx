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
    <footer className="mt-10 bg-[#091835] text-[#FFFCF5] border-t-2 border-[#CD9264] px-4 pt-9 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] md:pb-12 text-center">
      <div className="mx-auto max-w-5xl flex flex-col items-center gap-2.5">
        <SalroIsotipo className="h-14 w-auto" />
        <p className="text-[15px] font-semibold tracking-tight text-[#FFFCF5]">
          Valorizando cada momento.
        </p>
        <p
          data-salro-nao-ocultar
          className="text-xs text-[#FFFCF5]/65"
        >
          Meu IR · versão {APP_VERSION}
        </p>
      </div>
    </footer>
  );
}
