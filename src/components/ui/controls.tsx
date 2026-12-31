import * as React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      'block text-xs font-semibold text-[var(--muted)] mb-1.5',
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
      'w-full min-h-[46px] rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-[16px] text-[var(--ink)] placeholder:text-[var(--faint)] transition-colors duration-150 focus-visible:outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/25 disabled:opacity-50',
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
        className="inline-flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-sm font-semibold text-[var(--ink)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/25"
      >
        {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        <span>{show ? 'Ocultar' : 'Mostrar'}</span>
      </button>
    </div>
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
      'w-full min-h-[46px] rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-[16px] text-[var(--ink)] transition-colors duration-150 focus-visible:outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/25 disabled:opacity-50',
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
        'h-2.5 w-full overflow-hidden rounded-full bg-[var(--track)]',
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
          className="text-base font-bold text-[var(--ink-strong)]"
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
