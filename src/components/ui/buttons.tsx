import type { ButtonHTMLAttributes } from 'react';

const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60';

export const primaryButtonClass = `${BASE} bg-green-700 text-white hover:bg-green-800`;
export const secondaryButtonClass = `${BASE} border border-slate-400 bg-white text-slate-900 hover:bg-slate-50`;

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' }) {
  const base = variant === 'primary' ? primaryButtonClass : secondaryButtonClass;
  return <button type={type} className={`${base} ${className}`} {...rest} />;
}
