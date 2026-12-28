import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  children: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  // Primary CTA: #D12828 fill, #F4F1EA text (4.6:1 contrast). Hover ~8% darker + lift shadow.
  primary:
    'bg-accent text-paper border border-accent hover:bg-accent-hover hover:shadow-[var(--shadow-lift)]',
  // Ghost / Secondary: 1.5px muted border (#333333), navy ink text (#0E2A5C).
  ghost: 'bg-transparent text-ink border-[1.5px] border-graphite hover:bg-surface-soft',
  // Destructive confirmation button (also keeps AA contrast).
  danger:
    'bg-error text-paper border border-error hover:bg-[#8f1717] hover:shadow-[var(--shadow-lift)]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-[0.95rem]',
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
        'inline-flex items-center justify-center gap-2 rounded-[var(--radius-md)]',
        'font-display font-normal leading-none whitespace-nowrap',
        'transition-[background-color,box-shadow,transform] duration-200 ease-out',
        'active:-translate-y-px',
        'cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 disabled:active:translate-y-0',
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
