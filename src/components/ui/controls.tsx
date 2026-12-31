import * as React from 'react';
import { Check, ClipboardPaste, Copy, Eye, EyeOff } from 'lucide-react';
import { colarTexto, copiarTexto } from '@/lib/copiarAcesso';
import { cn } from '@/lib/utils';
import { Button } from './button';

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      'block text-sm font-semibold text-[var(--muted)] mb-1.5',
      className,
    )}
    {...props}
  />
));
Label.displayName = 'Label';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'w-full min-h-[52px] rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-[16px] text-[var(--ink)] placeholder:text-[var(--faint)] transition-colors duration-150 focus-visible:outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/25 disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

/* Campo de segredo (chave/token/senha): nasce mascarado (type=password),
   autocomplete desligado e olho rotulado mostrar/ocultar. O valor nunca é
   logado; ao sair do app (visibilitychange) volta a mascarar sozinho. */
export function SecretInput({
  id,
  label,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const [show, setShow] = React.useState(false);
  React.useEffect(() => {
    const remask = () => {
      if (document.hidden) setShow(false);
    };
    document.addEventListener('visibilitychange', remask);
    return () => document.removeEventListener('visibilitychange', remask);
  }, []);
  return (
    <div className="flex gap-2">
      <Input
        {...props}
        id={id}
        type={show ? 'text' : 'password'}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        className={cn('flex-1 min-w-0', className)}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-controls={id}
        aria-pressed={show}
        aria-label={`${show ? 'Ocultar' : 'Mostrar'} ${label}`}
        className="inline-flex min-h-[52px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-sm font-semibold text-[var(--ink)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/25"
      >
        {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        <span>{show ? 'Ocultar' : 'Mostrar'}</span>
      </button>
    </div>
  );
}

/* Quadradinhos copiar/colar (v32.8, #22): dois botoes pequenos ao lado
   de cada campo — o primeiro copia SO aquele campo, o segundo cola SO
   nele. Icone simples (dois quadradinhos / prancheta), rotulo acessivel
   por campo; segredo avisa tratar como senha. Valor nunca exibido/logado.
   Se o aparelho negar ler a area de transferencia, orienta o manual. */
export function QuadradinhosCopiarColar({
  rotulo,
  valor,
  aoColar,
  aoAvisar,
  secreto = false,
  mensagemColado,
}: {
  rotulo: string;
  valor: string;
  aoColar: (texto: string) => void;
  aoAvisar: (mensagem: string) => void;
  secreto?: boolean;
  mensagemColado?: string;
}) {
  const [copiou, setCopiou] = React.useState(false);
  const avisoSenha = secreto ? ' (trate como senha: cole só onde confiar)' : '';
  const classe =
    'inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center self-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--ink)] cursor-pointer transition-colors duration-150 active:bg-[var(--accent)]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/25 disabled:opacity-40';
  const copiar = async () => {
    const t = valor.trim();
    if (!t) { aoAvisar(`Nada para copiar: o campo ${rotulo} está vazio.`); return; }
    if (await copiarTexto(t)) {
      setCopiou(true);
      setTimeout(() => setCopiou(false), 2000);
      aoAvisar(secreto
        ? `${rotulo} copiado. Trate como senha: cole só onde confiar.`
        : `${rotulo} copiado.`);
    } else {
      aoAvisar('Não consegui copiar neste aparelho. Toque em Mostrar e copie com cuidado.');
    }
  };
  const colar = async () => {
    const t = await colarTexto();
    if (t === null) {
      aoAvisar(`O aparelho não deixou ler a área de transferência. Toque e segure no campo ${rotulo} e escolha Colar.`);
      return;
    }
    if (!t) { aoAvisar('A área de transferência está vazia: copie primeiro, depois cole aqui.'); return; }
    aoColar(t);
    aoAvisar(mensagemColado || `Colado no campo ${rotulo}.`);
  };
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <button type="button" className={classe} onClick={() => void copiar()}
        aria-label={`Copiar ${rotulo}${avisoSenha}`}
        title={`Copiar ${rotulo}${avisoSenha}`}>
        {copiou
          ? <Check className="h-4 w-4" aria-hidden="true" />
          : <Copy className="h-4 w-4" aria-hidden="true" />}
      </button>
      <button type="button" className={classe} onClick={() => void colar()}
        aria-label={`Colar no campo ${rotulo}`}
        title={`Colar no campo ${rotulo}`}>
        <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
      </button>
    </span>
  );
}

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-[15px] text-[var(--ink)] placeholder:text-[var(--faint)] transition-colors duration-150 focus-visible:outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/25 disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'w-full min-h-[52px] rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-[16px] text-[var(--ink)] transition-colors duration-150 focus-visible:outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/25 disabled:opacity-50',
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = 'Select';

export function Progress({
  value,
  label,
  className,
  barClassName,
}: {
  value: number;
  label: string;
  className?: string;
  barClassName?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Number(clamped.toFixed(1))}
      className={cn(
        'h-3 w-full overflow-hidden rounded-full bg-[var(--track)]',
        className,
      )}
    >
      <div
        className={cn(
          'h-full rounded-full bg-[#0B7A55] transition-transform duration-300 ease-out origin-left',
          barClassName,
        )}
        style={{ transform: `scaleX(${clamped / 100})` }}
      />
    </div>
  );
}

export function Separator({ className }: { className?: string }) {
  return <div className={cn('h-px w-full bg-[var(--border-soft)]', className)} />;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  destructive = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="salro-dialog-title"
      onClick={onCancel}
    >
      <div
        className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-5 pb-safe shadow-2xl animate-salro-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/15 dark:bg-white/20 sm:hidden" />
        <h3
          id="salro-dialog-title"
          className="text-lg font-bold text-[var(--ink-strong)]"
        >
          {title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)] whitespace-pre-line">
          {description}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Button variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
