import type { InputHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
};

export function Field({ label, error, className, id, ...props }: Props) {
  const fieldId = id ?? props.name;
  return (
    <label className="block space-y-2 text-sm">
      <span className="text-[color:var(--color-fog)]">{label}</span>
      <input
        id={fieldId}
        className={cn(
          'w-full rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-3 py-2.5 text-white outline-none transition focus:border-[color:var(--color-bordeaux-bright)]',
          className,
        )}
        {...props}
      />
      {error ? <span className="text-xs text-[color:var(--color-ember)]">{error}</span> : null}
    </label>
  );
}
