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
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M16 2.5C16.9 10.6 21.4 15.1 29.5 16C21.4 16.9 16.9 21.4 16 29.5C15.1 21.4 10.6 16.9 2.5 16C10.6 15.1 15.1 10.6 16 2.5Z"
        fill={color}
      />
      <circle cx="16" cy="16" r="2.2" fill="#FBE5BF" />
    </svg>
  );
}

export function SalroFooter() {
  return (
    <footer className="mt-10 bg-[#091835] text-[#F7F3EA] border-t-2 border-[#CD9264] px-4 pt-9 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] md:pb-12 text-center">
      <div className="mx-auto max-w-5xl flex flex-col items-center gap-2.5">
        <div className="flex items-center justify-center w-11 h-11 rounded-2xl bg-[#1B2A4A] border border-[#CD9264]/40">
          <SalroIsotipo className="w-6 h-6" color="#0B7A55" />
        </div>
        <p className="text-[15px] font-semibold tracking-tight text-[#FBE5BF]">
          Valorizando cada momento.
        </p>
        <p
          data-salro-nao-ocultar
          className="text-xs text-[#F7F3EA]/65"
        >
          Salro · Meu IR · versão {APP_VERSION}
        </p>
      </div>
    </footer>
  );
}
