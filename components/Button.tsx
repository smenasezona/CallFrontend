import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps } from 'react';

// Кнопки mymeet.ai: радиус 4, Inter 500, без теней и переходов, hover меняет только фон.
// primary — синяя заливка для главного действия экрана, secondary — белая с рамкой.
type Variant = 'primary' | 'secondary';
type Size = 'md' | 'sm';

const BASE = 'inline-flex shrink-0 items-center justify-center rounded font-medium';
const VARIANT: Record<Variant, string> = {
  primary:
    'bg-action text-white hover:bg-action-hover active:bg-action-pressed disabled:bg-action-disabled',
  secondary: 'border border-line bg-canvas text-ink hover:bg-canvas-card',
};
const SIZE: Record<Size, string> = {
  md: 'h-12 px-6 text-base',
  sm: 'h-10 px-4 text-sm',
};

interface StyleProps {
  variant?: Variant;
  size?: Size;
  className?: string;
}

function buttonClass({ variant = 'primary', size = 'md', className }: StyleProps): string {
  return [BASE, VARIANT[variant], SIZE[size], className].filter(Boolean).join(' ');
}

export default function Button({
  variant,
  size,
  className,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & StyleProps) {
  return <button type={type} className={buttonClass({ variant, size, className })} {...props} />;
}

/** Та же кнопка, но ссылка next/link: переходы между экранами. */
export function ButtonLink({
  variant = 'secondary',
  size,
  className,
  ...props
}: Omit<ComponentProps<typeof Link>, 'className'> & StyleProps) {
  return <Link className={buttonClass({ variant, size, className })} {...props} />;
}
