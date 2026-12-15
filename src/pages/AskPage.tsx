import { type FormEvent, useCallback, useState } from 'react';
import { AppLink } from '../components/AppLink';
import { ExternalLink } from '../components/ExternalLink';
import { Badge } from '../components/ui/Badge';
import { Button, primaryButtonClass } from '../components/ui/buttons';
import { Card } from '../components/ui/Card';
import { PageHeading } from '../components/ui/PageHeading';
import { useRepositories } from '../data/RepositoriesProvider';
import { MAX_QUESTION_LENGTH, type AssistantResponse } from '../features/assistant/types';
import { shortMunicipalityName } from '../features/municipalities/types';
import { T, useI18n } from '../i18n/I18nProvider';
import { apiRoot, isPublicDemo } from '../lib/demo';
import { useLoad } from '../lib/useLoad';
import { usePageTitle } from '../lib/usePageTitle';
import { MunicipalityGate } from './MunicipalityGate';

function UnavailableNotice() {
  return (
    <Card as="section" className="max-w-prose">
      <h2 className="text-xl font-bold text-slate-900">
        <T k="ask.unavailable.title" />
      </h2>
      <p className="mt-2 text-slate-800">
        <T k="ask.unavailable.body" />
      </p>
      <p className="mt-2 text-slate-800">
        <T k="ask.unavailable.alt" />
      </p>
      <p className="mt-4">
        <AppLink to="/bylaws" className={primaryButtonClass}>
          <T k="nav.bylaws" />
        </AppLink>
      </p>
    </Card>
  );
}

function GroundedAssistantPanel({
  municipalityId,
  municipalitySlug,
  municipalityName,
}: {
  municipalityId: string;
  municipalitySlug: string;
  municipalityName: string;
}) {
  const { t, language } = useI18n();
  const { assistant } = useRepositories();
  const [question, setQuestion] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<AssistantResponse | null>(null);

  const loadReadiness = useCallback(
    () => assistant.countVerifiedDocuments(municipalityId),
    [assistant, municipalityId],
  );
  const readiness = useLoad(`ask-ready:${municipalityId}`, loadReadiness);

  if (readiness.status === 'loading') {
    return (
      <p role="status" className="text-slate-700">
        <T k="lib.results.loading" />
      </p>
    );
  }

  // Strictly refuse to render chat controls when 0 verified real current-law documents exist.
  if (readiness.status === 'error' || readiness.data === 0) {
    return <UnavailableNotice />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed) return;
    setSubmitting(true);
    setError(null);
    try {
      const fixtureChunks = assistant.getVerifiedChunksForMunicipality
        ? await assistant.getVerifiedChunksForMunicipality(municipalityId)
        : undefined;
      const root = apiRoot();
      if (!root) throw new Error('The civic assistant service is not available.');
      const res = await fetch(`${root}/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          municipalityId,
          municipalitySlug,
          municipalityName,
          language,
          question: trimmed,
          fixtureChunks,
        }),
      });
      const payload = (await res.json()) as AssistantResponse & { error?: string };
      if (!res.ok) {
        throw new Error(payload.error || 'Could not reach the civic assistant service.');
      }
      setResponse(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assistant request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <p className="max-w-prose text-slate-800">
        {t('ask.intro', { municipality: municipalityName })}
      </p>

      <form onSubmit={handleSubmit} className="max-w-2xl space-y-3">
        <div>
          <label htmlFor="ask-question" className="mb-1 block font-semibold text-slate-900">
            {t('ask.input.label')}
          </label>
          <textarea
            id="ask-question"
            rows={3}
            maxLength={MAX_QUESTION_LENGTH}
            required
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t('ask.input.placeholder')}
            className="w-full rounded-lg border border-slate-400 bg-white p-3 text-base"
          />
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? t('ask.loading') : t('ask.input.submit')}
        </Button>
      </form>

      {error ? (
        <div
          role="alert"
          className="max-w-2xl rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900"
        >
          {error}
        </div>
      ) : null}

      {response ? (
        <Card as="section" aria-live="polite" className="max-w-3xl space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {response.abstained ? (
              <Badge tone="warning" glyph="!">
                {t('ask.abstained')}
              </Badge>
            ) : (
              <Badge tone="success" glyph="✓">
                Verified sources only
              </Badge>
            )}
          </div>

          {response.translationNotice ? (
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              {t('ask.translationWarning')}
            </p>
          ) : null}

          <p className="text-base leading-relaxed whitespace-pre-wrap text-slate-900">
            {response.answer}
          </p>

          {response.citations.length > 0 ? (
            <div className="border-t border-slate-200 pt-4">
              <h2 className="text-base font-bold text-slate-900">{t('ask.citations.title')}</h2>
              <ul className="mt-3 space-y-3">
                {response.citations.map((c) => (
                  <li
                    key={c.chunkId}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
                  >
                    <div className="font-semibold text-slate-900">
                      <AppLink
                        to={`/bylaws/${c.instrumentSlug}${c.clauseId ? `#clause-${c.clauseId}` : ''}`}
                        className="underline underline-offset-4"
                      >
                        {c.instrumentTitle}
                        {c.clauseNumber ? ` — Clause ${c.clauseNumber}` : ''}
                        {c.clauseHeading ? `: ${c.clauseHeading}` : ''}
                      </AppLink>
                    </div>
                    <p className="mt-1 text-xs text-slate-700">“{c.excerpt}”</p>
                    <p className="mt-1 text-xs">
                      <ExternalLink href={c.sourceUrl}>{c.sourceTitle}</ExternalLink>
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}

function DemoAssistantNotice() {
  return (
    <Card as="section" className="max-w-prose">
      <h2 className="text-xl font-bold text-slate-900" data-testid="demo-assistant-off">
        <T k="demo.ask.title" />
      </h2>
      <p className="mt-2 text-slate-800">
        <T k="demo.ask.body" />
      </p>
      <p className="mt-4">
        <AppLink to="/bylaws" className={primaryButtonClass}>
          <T k="nav.bylaws" />
        </AppLink>
      </p>
    </Card>
  );
}

export function AskPage() {
  const { t } = useI18n();
  usePageTitle(t('ask.title'));
  if (isPublicDemo()) {
    return (
      <>
        <PageHeading>
          <T k="ask.title" />
        </PageHeading>
        <DemoAssistantNotice />
      </>
    );
  }
  return (
    <>
      <PageHeading>
        <T k="ask.title" />
      </PageHeading>
      <MunicipalityGate>
        {(m) => (
          <GroundedAssistantPanel
            municipalityId={m.id}
            municipalitySlug={m.slug}
            municipalityName={shortMunicipalityName(m.name)}
          />
        )}
      </MunicipalityGate>
    </>
  );
}
