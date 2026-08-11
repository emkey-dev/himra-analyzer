import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost';
};

export function Button({
  className,
  variant = 'primary',
  ...props
}: Props) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'primary' &&
          'bg-[color:var(--color-bordeaux)] text-white hover:bg-[color:var(--color-bordeaux-bright)]',
        variant === 'ghost' &&
          'border border-[color:var(--color-line)] text-[color:var(--color-fog)] hover:border-[color:var(--color-ember)] hover:text-white',
        className,
      )}
      {...props}
    />
  );
}
