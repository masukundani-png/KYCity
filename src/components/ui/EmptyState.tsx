import type { ReactNode } from 'react';

export function EmptyState({ title, children }: { title?: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-400 bg-white p-6 text-slate-800">
      {title ? <p className="mb-1 font-semibold text-slate-900">{title}</p> : null}
      <p className="max-w-prose">{children}</p>
    </div>
  );
}
