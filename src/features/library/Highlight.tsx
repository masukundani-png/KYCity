import { Fragment } from 'react';

/**
 * Renders a search snippet. The database wraps matched terms in ⟦ ⟧; everything else is plain text.
 * React escapes all text, and nothing here uses innerHTML, so clause text can never inject markup.
 */
export function Highlight({ text }: { text: string }) {
  const parts = text.split(/(⟦[^⟧]*⟧)/);
  return (
    <>
      {parts.map((part, i) =>
        part.length >= 2 && part.startsWith('⟦') && part.endsWith('⟧') ? (
          <mark key={i} className="rounded bg-yellow-200 px-0.5 text-slate-900">
            {part.slice(1, -1)}
          </mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
