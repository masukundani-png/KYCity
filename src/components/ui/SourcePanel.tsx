import type { ReactNode } from 'react';
import { T } from '../../i18n/I18nProvider';

/** Container for provenance information on document pages (source, Gazette reference, checksum, review). */
export function SourcePanel({ children }: { children?: ReactNode }) {
  return (
    <aside
      aria-labelledby="source-panel-title"
      className="rounded-lg border border-l-4 border-slate-300 border-l-green-700 bg-white p-4"
    >
      <h2 id="source-panel-title" className="text-base font-semibold text-slate-900">
        <T k="source.title" />
      </h2>
      <div className="mt-2 text-sm text-slate-800">
        {children ?? (
          <p>
            <T k="source.none" />
          </p>
        )}
      </div>
    </aside>
  );
}
