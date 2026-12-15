import type { ReactNode } from 'react';

export function Card({
  children,
  className = '',
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'li' | 'article';
}) {
  return (
    <Tag className={`rounded-xl border border-slate-300 bg-white p-5 shadow-sm ${className}`}>
      {children}
    </Tag>
  );
}
