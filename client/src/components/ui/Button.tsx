import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  children: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  // Reserve solid red strictly for ONE main action per view/section (#D12828 fill, #F4F1EA text, 4.6:1).
  primary:
    'bg-accent text-paper border-[1.5px] border-ink shadow-[var(--shadow-ink-sm)] hover:bg-accent-hover hover:shadow-[var(--shadow-ink)]',
  // Ghost / Secondary outline: 1.5px graphite border (#333333), navy ink text (#0E2A5C).
  ghost:
    'bg-paper text-ink border-[1.5px] border-graphite shadow-[var(--shadow-ink-sm)] hover:bg-surface-soft hover:shadow-[var(--shadow-ink)]',
  // Error/destructive outline (keeps solid red exclusive to the single main CTA).
  danger:
    'bg-paper text-error border-[1.5px] border-error shadow-[var(--shadow-ink-sm)] hover:bg-[#f6e4e4] hover:shadow-[var(--shadow-ink)]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-1.5 text-[0.95rem]',
  md: 'px-4 py-2.5 text-[1.0625rem]',
  lg: 'px-5 py-3 text-[1.125rem]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={[
        'sketch-btn inline-flex items-center justify-center gap-2',
        'font-display font-normal leading-none whitespace-nowrap',
        'transition-[background-color,box-shadow,transform] duration-200 ease-out',
        'active:translate-x-[1px] active:translate-y-[1px] active:shadow-none',
        'cursor-pointer',
        // Disabled buttons always use calm neutral grey (never faded red).
        'disabled:cursor-not-allowed disabled:bg-surface-soft disabled:text-graphite/75 disabled:border-graphite/40 disabled:shadow-none disabled:hover:bg-surface-soft disabled:hover:shadow-none disabled:active:translate-x-0 disabled:active:translate-y-0',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        variantClasses[variant],
        sizeClasses[size],
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </button>
  );
}
