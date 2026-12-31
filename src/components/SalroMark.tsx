import { APP_VERSION } from '@/lib/types';

export function SalroIsotipo({
  className = 'w-5 h-5',
  color = '#0B7A55',
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Isotipo oficial Salro: árvore luminosa + faísca na cor do app */}
      <g stroke="#FFFCF5" strokeWidth="3.2" fill="none" strokeLinecap="round">
        <path d="M32 52 V34" />
        <path d="M32 34 C32 26 26 24 20 22" />
        <path d="M32 34 C32 26 38 24 44 22" />
        <path d="M32 40 C28 36 22 35 17 36" />
        <path d="M32 40 C36 36 42 35 47 36" />
      </g>
      <circle cx="20" cy="21" r="3.2" fill="#FFFCF5" />
      <circle cx="44" cy="21" r="3.2" fill="#FFFCF5" />
      <circle cx="17" cy="35" r="2.7" fill="#FFFCF5" />
      <circle cx="47" cy="35" r="2.7" fill="#FFFCF5" />
      <path
        d="M32 8 l1.9 4.3 L38.2 14.2 l-4.3 1.9 L32 20.4 l-1.9 -4.3 L25.8 14.2 l4.3 -1.9 Z"
        fill={color}
      />
    </svg>
  );
}

export function SalroFooter() {
  return (
    <footer className="mt-10 bg-[#091835] text-[#FFFCF5] border-t-2 border-[#CD9264] px-4 pt-9 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] md:pb-12 text-center">
      <div className="mx-auto max-w-5xl flex flex-col items-center gap-2.5">
        <div className="flex items-center justify-center w-11 h-11 rounded-2xl bg-[#1B2A4A] border border-[#CD9264]/40">
          <SalroIsotipo className="w-8 h-8" color="#0B7A55" />
        </div>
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
