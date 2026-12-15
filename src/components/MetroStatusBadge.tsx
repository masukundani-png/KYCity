import type { RolloutStatus } from '../lib/supabase/database.types';
import { T } from '../i18n/I18nProvider';
import type { MessageKey } from '../i18n/messages';
import { Badge, type Tone } from './ui/Badge';

const CONFIG: Record<RolloutStatus, { tone: Tone; glyph: string; label: MessageKey }> = {
  live: { tone: 'success', glyph: '●', label: 'metro.status.live' },
  coming_soon: { tone: 'info', glyph: '◷', label: 'metro.status.coming_soon' },
  researching: { tone: 'info', glyph: '◷', label: 'metro.status.researching' },
  verification: { tone: 'warning', glyph: '◔', label: 'metro.status.verification' },
  paused: { tone: 'neutral', glyph: '‖', label: 'metro.status.paused' },
};

export function MetroStatusBadge({ status }: { status: RolloutStatus }) {
  const c = CONFIG[status];
  return (
    <Badge tone={c.tone} glyph={c.glyph}>
      <T k={c.label} />
    </Badge>
  );
}

export function metroStatusLabelKey(status: RolloutStatus): MessageKey {
  return CONFIG[status].label;
}
