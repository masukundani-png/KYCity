import type { LegalStatus } from '../../lib/supabase/database.types';
import { T } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';
import { Badge, type Tone } from './Badge';

const CONFIG: Record<
  LegalStatus,
  { tone: Tone; glyph: string; label: MessageKey; note?: MessageKey }
> = {
  in_force: { tone: 'success', glyph: '✓', label: 'status.in_force' },
  draft: { tone: 'warning', glyph: '✎', label: 'status.draft', note: 'status.note.draft' },
  repealed: { tone: 'danger', glyph: '✕', label: 'status.repealed', note: 'status.note.historic' },
  superseded: {
    tone: 'danger',
    glyph: '↻',
    label: 'status.superseded',
    note: 'status.note.historic',
  },
  unknown: { tone: 'neutral', glyph: '?', label: 'status.unknown', note: 'status.note.unknown' },
};

/**
 * Legal status label. A version is only ever displayed as "In force" because a legal reviewer recorded it
 * (the database enforces this). Everything else is explicitly marked as not current law.
 */
export function LegalStatusBadge({ status }: { status: LegalStatus }) {
  const c = CONFIG[status];
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Badge tone={c.tone} glyph={c.glyph}>
        <span className="sr-only">
          <T k="status.label" />:{' '}
        </span>
        <T k={c.label} />
      </Badge>
      {c.note ? (
        <span className="text-sm text-slate-700">
          <T k={c.note} />
        </span>
      ) : null}
    </span>
  );
}
