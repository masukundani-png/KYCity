import type { ReactNode } from 'react';

export function PageHeading({ children, intro }: { children: ReactNode; intro?: ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{children}</h1>
      {intro ? <p className="mt-3 max-w-prose text-lg text-slate-700">{intro}</p> : null}
    </div>
  );
}
