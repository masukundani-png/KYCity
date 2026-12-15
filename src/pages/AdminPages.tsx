import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { AppLink } from '../components/AppLink';
import { Badge, type Tone } from '../components/ui/Badge';
import { Button } from '../components/ui/buttons';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeading } from '../components/ui/PageHeading';
import { useRepositories } from '../data/RepositoriesProvider';
import { AdminLayout, useAdminSession } from '../features/admin/AdminLayout';
import {
  segmentLegalText,
  sha256Text,
  toCreateClauseInputs,
} from '../features/admin/clauseSegmenter';
import {
  hasAnyStaffRole,
  type AuditLogEntry,
  type LegalStatus,
  type StaffClause,
  type StaffInstrument,
  type StaffSource,
  type StaffTranslation,
  type StaffVersion,
  type WorkflowStatus,
} from '../features/admin/types';
import type {
  NoticeRecord,
  NoticeStatus,
  ServiceRecord,
  ServiceVerificationStatus,
} from '../features/civic/types';
import { useDirectory, useMunicipality } from '../features/municipalities/MunicipalityProvider';
import { LANGUAGES } from '../i18n/languages';

const WORKFLOW_TONE: Record<WorkflowStatus, Tone> = {
  discovered: 'neutral',
  ingested: 'neutral',
  metadata_review: 'info',
  legal_verification: 'info',
  clause_review: 'warning',
  translation_review: 'warning',
  approved: 'success',
  published: 'success',
  rejected: 'danger',
  needs_recheck: 'danger',
};

function Feedback({ error, message }: { error: string | null; message: string | null }) {
  return (
    <>
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900"
        >
          {error}
        </div>
      ) : null}
      {message ? (
        <div
          role="status"
          className="rounded-xl border border-green-300 bg-green-50 p-3 text-sm text-green-950"
        >
          {message}
        </div>
      ) : null}
    </>
  );
}

function AdminOverviewContent() {
  const { admin } = useRepositories();
  const { session } = useAdminSession();
  const { selected } = useMunicipality();
  const [instruments, setInstruments] = useState<StaffInstrument[]>([]);
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // New notice form
  const [nTitle, setNTitle] = useState('');
  const [nType, setNType] = useState('public_participation');
  const [nSummary, setNSummary] = useState('');
  const [nUrl, setNUrl] = useState('');
  const [nDeadline, setNDeadline] = useState('');

  // New service form
  const [sName, setSName] = useState('');
  const [sCategory, setSCategory] = useState('Water & sanitation');
  const [sDesc, setSDesc] = useState('');
  const [sUrl, setSUrl] = useState('');
  const [sPhone, setSPhone] = useState('');
  const [sThirdParty, setSThirdParty] = useState(false);

  const loadAll = useCallback(async () => {
    if (!selected) return;
    try {
      const [insts, nots, svcs] = await Promise.all([
        admin.listInstruments(selected.id),
        hasAnyStaffRole(session, ['content_editor', 'publisher', 'legal_reviewer'])
          ? admin.listAllNotices(selected.id)
          : Promise.resolve([]),
        hasAnyStaffRole(session, ['content_editor', 'publisher', 'legal_reviewer'])
          ? admin.listAllServices(selected.id)
          : Promise.resolve([]),
      ]);
      setInstruments(insts);
      setNotices(nots);
      setServices(svcs);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load admin overview');
    }
  }, [admin, selected, session]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => (selected ? loadAll() : undefined))
      .catch(() => {
        if (!cancelled) setError('Failed to load admin overview');
      });
    return () => {
      cancelled = true;
    };
  }, [loadAll, selected]);

  const handleCreateNotice = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    setMessage(null);
    try {
      await admin.createNotice({
        municipalityId: selected.id,
        title: nTitle,
        noticeType: nType,
        summary: nSummary || null,
        sourceUrl: nUrl,
        publishedAt: new Date().toISOString().slice(0, 10),
        commentDeadline: nDeadline || null,
      });
      setNTitle('');
      setNSummary('');
      setNUrl('');
      setNDeadline('');
      setMessage(
        'Notice created as unverified. A publisher or legal reviewer must verify it before public display.',
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create notice');
    }
  };

  const handleNoticeStatus = async (id: string, status: NoticeStatus) => {
    setError(null);
    setMessage(null);
    try {
      await admin.updateNoticeStatus(id, status);
      setMessage(`Notice updated to ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update notice');
    }
  };

  const handleCreateService = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    setMessage(null);
    try {
      await admin.createService({
        municipalityId: selected.id,
        category: sCategory,
        name: sName,
        description: sDesc || null,
        officialUrl: sUrl || null,
        phone: sPhone || null,
        email: null,
        address: null,
        isThirdParty: sThirdParty,
      });
      setSName('');
      setSDesc('');
      setSUrl('');
      setSPhone('');
      setSThirdParty(false);
      setMessage('Service added as unverified. A publisher or legal reviewer must verify it.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create service');
    }
  };

  const handleServiceStatus = async (id: string, status: ServiceVerificationStatus) => {
    setError(null);
    setMessage(null);
    try {
      await admin.updateServiceStatus(id, status);
      setMessage(`Service updated to ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update service');
    }
  };

  return (
    <div className="space-y-8">
      <PageHeading intro={`Managing ${selected?.name ?? 'selected municipality'}.`}>
        Admin overview, notices & services
      </PageHeading>
      <Feedback error={error} message={message} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-slate-700">Legal instruments</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">{instruments.length}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-700">Notices (all states)</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">{notices.length}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-700">Service entries</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">{services.length}</p>
        </Card>
      </div>

      <section aria-labelledby="admin-notices-heading" className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 id="admin-notices-heading" className="text-lg font-bold text-slate-900">
            Add notice (Milestone F)
          </h2>
          <form onSubmit={handleCreateNotice} className="mt-4 space-y-3">
            <div>
              <label htmlFor="n-title" className="mb-1 block text-sm font-medium">
                Notice title
              </label>
              <input
                id="n-title"
                required
                value={nTitle}
                onChange={(e) => setNTitle(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="n-type" className="mb-1 block text-sm font-medium">
                  Notice type
                </label>
                <select
                  id="n-type"
                  value={nType}
                  onChange={(e) => setNType(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-slate-400 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="public_participation">Public participation</option>
                  <option value="gazette_notice">Gazette notice</option>
                  <option value="draft_bylaw">Draft bylaw notice</option>
                </select>
              </div>
              <div>
                <label htmlFor="n-deadline" className="mb-1 block text-sm font-medium">
                  Comment deadline (optional)
                </label>
                <input
                  id="n-deadline"
                  type="date"
                  value={nDeadline}
                  onChange={(e) => setNDeadline(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <div>
              <label htmlFor="n-url" className="mb-1 block text-sm font-medium">
                Official source URL (https://)
              </label>
              <input
                id="n-url"
                type="url"
                required
                placeholder="https://..."
                value={nUrl}
                onChange={(e) => setNUrl(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="n-summary" className="mb-1 block text-sm font-medium">
                Summary
              </label>
              <textarea
                id="n-summary"
                rows={2}
                value={nSummary}
                onChange={(e) => setNSummary(e.target.value)}
                className="w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>
            <Button type="submit">Create unverified notice</Button>
          </form>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">Notices verification list</h2>
          {notices.length === 0 ? (
            <p className="text-sm text-slate-700">No notices recorded for this municipality.</p>
          ) : (
            <ul className="space-y-3">
              {notices.map((n) => (
                <li key={n.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{n.title}</span>
                    <Badge tone={n.verifiedAt ? 'success' : 'warning'}>{n.status}</Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => handleNoticeStatus(n.id, 'open_for_comment')}
                    >
                      Verify (Open)
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => handleNoticeStatus(n.id, 'published')}
                    >
                      Verify (Published)
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => handleNoticeStatus(n.id, 'withdrawn')}
                    >
                      Withdraw
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <section aria-labelledby="admin-services-heading" className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 id="admin-services-heading" className="text-lg font-bold text-slate-900">
            Add service directory entry (Milestone F)
          </h2>
          <form onSubmit={handleCreateService} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="s-name" className="mb-1 block text-sm font-medium">
                  Service name
                </label>
                <input
                  id="s-name"
                  required
                  value={sName}
                  onChange={(e) => setSName(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="s-cat" className="mb-1 block text-sm font-medium">
                  Category
                </label>
                <input
                  id="s-cat"
                  required
                  value={sCategory}
                  onChange={(e) => setSCategory(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="s-url" className="mb-1 block text-sm font-medium">
                  Official URL
                </label>
                <input
                  id="s-url"
                  type="url"
                  value={sUrl}
                  onChange={(e) => setSUrl(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="s-phone" className="mb-1 block text-sm font-medium">
                  Phone
                </label>
                <input
                  id="s-phone"
                  value={sPhone}
                  onChange={(e) => setSPhone(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <div>
              <label htmlFor="s-desc" className="mb-1 block text-sm font-medium">
                Description
              </label>
              <textarea
                id="s-desc"
                rows={2}
                value={sDesc}
                onChange={(e) => setSDesc(e.target.value)}
                className="w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-900">
              <input
                type="checkbox"
                checked={sThirdParty}
                onChange={(e) => setSThirdParty(e.target.checked)}
              />
              Third-party or community resource (non-municipal)
            </label>
            <div>
              <Button type="submit">Add unverified service</Button>
            </div>
          </form>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">Service verification list</h2>
          {services.length === 0 ? (
            <p className="text-sm text-slate-700">No services recorded for this municipality.</p>
          ) : (
            <ul className="space-y-3">
              {services.map((s) => (
                <li key={s.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {s.name} {s.isThirdParty ? '(Third-party)' : ''}
                    </span>
                    <Badge tone={s.verificationStatus === 'verified' ? 'success' : 'warning'}>
                      {s.verificationStatus}
                    </Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => handleServiceStatus(s.id, 'verified')}
                    >
                      Verify
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => handleServiceStatus(s.id, 'needs_recheck')}
                    >
                      Needs recheck
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => handleServiceStatus(s.id, 'retired')}
                    >
                      Retire
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
    </div>
  );
}

function AdminInstrumentsContent() {
  const { admin } = useRepositories();
  const { selected } = useMunicipality();
  const { categories } = useDirectory();
  const municipalityId = selected?.id ?? null;

  const [instruments, setInstruments] = useState<StaffInstrument[]>([]);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [instrumentType, setInstrumentType] = useState('bylaw');
  const [categoryId, setCategoryId] = useState('');
  const [shortDesc, setShortDesc] = useState('');
  const [jurisdictionNotes, setJurisdictionNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!municipalityId) return;
    try {
      setInstruments(await admin.listInstruments(municipalityId));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load instruments');
    }
  }, [admin, municipalityId]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => (municipalityId ? admin.listInstruments(municipalityId) : []))
      .then((data) => {
        if (!cancelled) setInstruments(data);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load instruments');
      });
    return () => {
      cancelled = true;
    };
  }, [admin, municipalityId]);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    setMessage(null);
    try {
      const normalizedSlug =
        slug.trim() ||
        title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
      await admin.createInstrument({
        municipalityId: selected.id,
        categoryId: categoryId || null,
        title: title.trim(),
        slug: normalizedSlug,
        instrumentType,
        shortDescription: shortDesc.trim() || null,
        jurisdictionNotes: jurisdictionNotes.trim() || null,
      });
      setTitle('');
      setSlug('');
      setShortDesc('');
      setJurisdictionNotes('');
      setMessage('Instrument created in ingested workflow status with unknown legal status.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create instrument');
    }
  };

  const transition = async (
    id: string,
    patch: { workflowStatus?: WorkflowStatus; legalStatus?: LegalStatus },
  ) => {
    setError(null);
    setMessage(null);
    try {
      await admin.updateInstrumentWorkflow(id, patch);
      setMessage('Instrument updated.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Workflow update rejected');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading intro="Create legal instruments and manage workflow/legal statuses.">
        Legal instruments
      </PageHeading>
      <Feedback error={error} message={message} />

      <Card>
        <h2 className="text-lg font-bold text-slate-900">Register new instrument</h2>
        <form onSubmit={onCreate} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="inst-title" className="mb-1 block text-sm font-medium">
              Title
            </label>
            <input
              id="inst-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="inst-slug" className="mb-1 block text-sm font-medium">
              URL slug (auto-generated if blank)
            </label>
            <input
              id="inst-slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="inst-type" className="mb-1 block text-sm font-medium">
              Instrument type
            </label>
            <select
              id="inst-type"
              value={instrumentType}
              onChange={(e) => setInstrumentType(e.target.value)}
              className="min-h-10 w-full rounded-lg border border-slate-400 bg-white px-3 py-1.5 text-sm"
            >
              <option value="bylaw">Bylaw</option>
              <option value="policy">Policy</option>
              <option value="tariff">Tariff / schedule</option>
              <option value="notice">Municipal notice</option>
            </select>
          </div>
          <div>
            <label htmlFor="inst-cat" className="mb-1 block text-sm font-medium">
              Topic category
            </label>
            <select
              id="inst-cat"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="min-h-10 w-full rounded-lg border border-slate-400 bg-white px-3 py-1.5 text-sm"
            >
              <option value="">Uncategorised</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="inst-desc" className="mb-1 block text-sm font-medium">
              Plain-language description
            </label>
            <input
              id="inst-desc"
              value={shortDesc}
              onChange={(e) => setShortDesc(e.target.value)}
              className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="inst-jnotes" className="mb-1 block text-sm font-medium">
              Internal jurisdiction notes (staff-only)
            </label>
            <textarea
              id="inst-jnotes"
              rows={2}
              value={jurisdictionNotes}
              onChange={(e) => setJurisdictionNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <Button type="submit">Create instrument</Button>
          </div>
        </form>
      </Card>

      <div className="space-y-3">
        {instruments.map((inst) => (
          <Card key={inst.id} className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{inst.title}</h3>
                <p className="text-xs text-slate-600">
                  Slug: <code>{inst.slug}</code> · Type: {inst.instrumentType}
                </p>
                {inst.jurisdictionNotes ? (
                  <p className="mt-1 text-xs text-slate-700">
                    Internal note: {inst.jurisdictionNotes}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge tone={WORKFLOW_TONE[inst.workflowStatus]}>{inst.workflowStatus}</Badge>
                <Badge tone="neutral">{inst.legalStatus}</Badge>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => transition(inst.id, { legalStatus: 'in_force' })}
              >
                Set In force
              </Button>
              <Button
                variant="secondary"
                onClick={() => transition(inst.id, { workflowStatus: 'clause_review' })}
              >
                Move to clause_review
              </Button>
              <Button
                variant="secondary"
                onClick={() => transition(inst.id, { workflowStatus: 'approved' })}
              >
                Approve
              </Button>
              <Button
                variant="secondary"
                onClick={() => transition(inst.id, { workflowStatus: 'published' })}
              >
                Publish
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function useSelectedInstrumentAndVersions() {
  const { admin } = useRepositories();
  const { selected } = useMunicipality();
  const [instruments, setInstruments] = useState<StaffInstrument[]>([]);
  const [instrumentId, setInstrumentId] = useState('');
  const [versions, setVersions] = useState<StaffVersion[]>([]);
  const [versionId, setVersionId] = useState('');

  const municipalityId = selected?.id ?? null;

  const loadVersions = useCallback(async () => {
    if (!instrumentId) {
      setVersions([]);
      setVersionId('');
      return;
    }
    const list = await admin.listVersions(instrumentId);
    setVersions(list);
    setVersionId((prev) => (prev && list.some((v) => v.id === prev) ? prev : (list[0]?.id ?? '')));
  }, [admin, instrumentId]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => (municipalityId ? admin.listInstruments(municipalityId) : []))
      .then((list) => {
        if (!cancelled) {
          setInstruments(list);
          setInstrumentId((prev) =>
            prev && list.some((i) => i.id === prev) ? prev : (list[0]?.id ?? ''),
          );
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [admin, municipalityId]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => (instrumentId ? admin.listVersions(instrumentId) : []))
      .then((list) => {
        if (!cancelled) {
          setVersions(list);
          setVersionId((prev) =>
            prev && list.some((v) => v.id === prev) ? prev : (list[0]?.id ?? ''),
          );
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [admin, instrumentId]);

  return {
    selected,
    instruments,
    instrumentId,
    setInstrumentId,
    versions,
    versionId,
    setVersionId,
    reloadVersions: loadVersions,
  };
}

function AdminVersionsContent() {
  const { admin } = useRepositories();
  const { selected, instruments, instrumentId, setInstrumentId, versions, reloadVersions } =
    useSelectedInstrumentAndVersions();

  const [label, setLabel] = useState('');
  const [pubDate, setPubDate] = useState('');
  const [effFrom, setEffFrom] = useState('');
  const [gazetteName, setGazetteName] = useState('');
  const [gazetteNumber, setGazetteNumber] = useState('');
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [pdfMeta, setPdfMeta] = useState<{ path: string; sha256: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file || !selected) return;
    setError(null);
    try {
      const uploaded = await admin.uploadSourcePdf(selected.id, file);
      setPdfMeta(uploaded);
      setMessage(`PDF uploaded to private storage (${uploaded.sha256.slice(0, 12)}…).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF upload failed');
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !instrumentId) return;
    setError(null);
    setMessage(null);
    try {
      await admin.createVersion({
        instrumentId,
        municipalityId: selected.id,
        versionLabel: label.trim(),
        publicationDate: pubDate || null,
        commencementDate: effFrom || null,
        effectiveFrom: effFrom || null,
        gazetteName: gazetteName.trim() || null,
        gazetteNumber: gazetteNumber.trim() || null,
        noticeNumber: null,
        pageRange: null,
        sourceFilePath: pdfMeta?.path ?? null,
        sourceFileSha256: pdfMeta?.sha256 ?? null,
        extractedTextSha256: null,
        extractionMethod: pdfMeta ? 'browser-pdf-upload' : 'manual-metadata',
        reviewerNotes: reviewerNotes.trim() || null,
      });
      setLabel('');
      setReviewerNotes('');
      setPdfMeta(null);
      setMessage('Version created in ingested status.');
      await reloadVersions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create version');
    }
  };

  const updateVer = async (
    id: string,
    patch: {
      workflowStatus?: WorkflowStatus;
      legalStatus?: LegalStatus;
      isCurrentCandidate?: boolean;
    },
  ) => {
    setError(null);
    setMessage(null);
    try {
      await admin.updateVersionWorkflow(id, patch);
      setMessage('Version workflow updated.');
      await reloadVersions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Version transition blocked by workflow rules');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading intro="Upload source PDFs to private storage, record Gazette metadata, and advance versions through verification and publication.">
        Versions & source upload
      </PageHeading>
      <Feedback error={error} message={message} />

      <div>
        <label htmlFor="ver-inst" className="mb-1 block text-sm font-semibold">
          Instrument
        </label>
        <select
          id="ver-inst"
          value={instrumentId}
          onChange={(e) => setInstrumentId(e.target.value)}
          className="min-h-11 w-full max-w-xl rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm"
        >
          {instruments.map((i) => (
            <option key={i.id} value={i.id}>
              {i.title}
            </option>
          ))}
        </select>
      </div>

      {instrumentId ? (
        <Card>
          <h2 className="text-lg font-bold text-slate-900">Create version & upload source PDF</h2>
          <form onSubmit={handleCreate} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="v-label" className="mb-1 block text-sm font-medium">
                Version label
              </label>
              <input
                id="v-label"
                required
                placeholder="e.g. 2026 Consolidated"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="v-pdf" className="mb-1 block text-sm font-medium">
                Official PDF (private bucket, SHA-256 computed)
              </label>
              <input
                id="v-pdf"
                type="file"
                accept="application/pdf"
                onChange={(e) => void handleFile(e.target.files?.[0])}
                className="min-h-10 w-full text-sm"
              />
            </div>
            <div>
              <label htmlFor="v-pub" className="mb-1 block text-sm font-medium">
                Publication date
              </label>
              <input
                id="v-pub"
                type="date"
                value={pubDate}
                onChange={(e) => setPubDate(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="v-eff" className="mb-1 block text-sm font-medium">
                Effective from
              </label>
              <input
                id="v-eff"
                type="date"
                value={effFrom}
                onChange={(e) => setEffFrom(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="v-gaz" className="mb-1 block text-sm font-medium">
                Gazette name
              </label>
              <input
                id="v-gaz"
                value={gazetteName}
                onChange={(e) => setGazetteName(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="v-gnum" className="mb-1 block text-sm font-medium">
                Gazette number
              </label>
              <input
                id="v-gnum"
                value={gazetteNumber}
                onChange={(e) => setGazetteNumber(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="v-notes" className="mb-1 block text-sm font-medium">
                Reviewer notes (staff-only)
              </label>
              <textarea
                id="v-notes"
                rows={2}
                value={reviewerNotes}
                onChange={(e) => setReviewerNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <Button type="submit">Create version</Button>
            </div>
          </form>
        </Card>
      ) : (
        <EmptyState>Create an instrument first on the Instruments tab.</EmptyState>
      )}

      <div className="space-y-4">
        {versions.map((v) => (
          <Card key={v.id} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {v.versionLabel ?? 'Unlabelled version'}
                </h3>
                <p className="text-xs text-slate-600">
                  SHA-256: <code>{v.sourceFileSha256 ?? 'none'}</code> · Current candidate:{' '}
                  {v.isCurrentCandidate ? 'Yes' : 'No'}
                </p>
                {v.reviewerNotes ? (
                  <p className="mt-1 text-xs text-slate-700">Reviewer notes: {v.reviewerNotes}</p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge tone={WORKFLOW_TONE[v.workflowStatus]}>{v.workflowStatus}</Badge>
                <Badge tone="neutral">{v.legalStatus}</Badge>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() =>
                  updateVer(v.id, { legalStatus: 'in_force', isCurrentCandidate: true })
                }
              >
                Mark In force + Current
              </Button>
              <Button
                variant="secondary"
                onClick={() => updateVer(v.id, { workflowStatus: 'clause_review' })}
              >
                Verify → clause_review
              </Button>
              <Button
                variant="secondary"
                onClick={() => updateVer(v.id, { workflowStatus: 'approved' })}
              >
                Approve
              </Button>
              <Button
                variant="secondary"
                onClick={() => updateVer(v.id, { workflowStatus: 'published' })}
              >
                Publish
              </Button>
              <Button
                variant="secondary"
                onClick={() => updateVer(v.id, { workflowStatus: 'needs_recheck' })}
              >
                Send to recheck
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function AdminSourcesContent() {
  const { admin } = useRepositories();
  const {
    selected,
    instruments,
    instrumentId,
    setInstrumentId,
    versions,
    versionId,
    setVersionId,
  } = useSelectedInstrumentAndVersions();

  const [sources, setSources] = useState<StaffSource[]>([]);
  const [sourceType, setSourceType] = useState('gazette');
  const [publisher, setPublisher] = useState('');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [isPrimary, setIsPrimary] = useState(true);
  const [rightsNotes, setRightsNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadSources = useCallback(async () => {
    if (!versionId) {
      setSources([]);
      return;
    }
    try {
      setSources(await admin.listSources(versionId));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load sources');
    }
  }, [admin, versionId]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => (versionId ? admin.listSources(versionId) : []))
      .then((data) => {
        if (!cancelled) setSources(data);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load sources');
      });
    return () => {
      cancelled = true;
    };
  }, [admin, versionId]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !versionId) return;
    setError(null);
    setMessage(null);
    try {
      await admin.addSource({
        versionId,
        municipalityId: selected.id,
        sourceType,
        publisherName: publisher.trim(),
        title: title.trim(),
        sourceUrl: url.trim(),
        sourceReference: null,
        isPrimaryAuthority: isPrimary,
        rightsNotes: rightsNotes.trim() || null,
        verificationNotes: null,
      });
      setPublisher('');
      setTitle('');
      setUrl('');
      setRightsNotes('');
      setMessage('Source provenance recorded.');
      await loadSources();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add source');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading intro="Link primary-authority sources (Provincial Gazette, official municipal publication) before approval.">
        Source provenance
      </PageHeading>
      <Feedback error={error} message={message} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="src-inst" className="mb-1 block text-sm font-semibold">
            Instrument
          </label>
          <select
            id="src-inst"
            value={instrumentId}
            onChange={(e) => setInstrumentId(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            {instruments.map((i) => (
              <option key={i.id} value={i.id}>
                {i.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="src-ver" className="mb-1 block text-sm font-semibold">
            Version
          </label>
          <select
            id="src-ver"
            value={versionId}
            onChange={(e) => setVersionId(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            {versions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.versionLabel ?? v.id} ({v.workflowStatus})
              </option>
            ))}
          </select>
        </div>
      </div>

      {versionId ? (
        <Card>
          <h2 className="text-lg font-bold text-slate-900">Attach source record</h2>
          <form onSubmit={handleAdd} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="s-type" className="mb-1 block text-sm font-medium">
                Source type
              </label>
              <select
                id="s-type"
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-slate-400 bg-white px-3 py-1.5 text-sm"
              >
                <option value="gazette">Provincial Gazette</option>
                <option value="municipal_document">Official municipal document</option>
                <option value="municipal_notice">Municipal notice</option>
              </select>
            </div>
            <div>
              <label htmlFor="s-pub" className="mb-1 block text-sm font-medium">
                Publisher name
              </label>
              <input
                id="s-pub"
                required
                value={publisher}
                onChange={(e) => setPublisher(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="s-title" className="mb-1 block text-sm font-medium">
                Source title
              </label>
              <input
                id="s-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="s-url-in" className="mb-1 block text-sm font-medium">
                Official URL (https://)
              </label>
              <input
                id="s-url-in"
                type="url"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="s-rights" className="mb-1 block text-sm font-medium">
                Rights & verification notes (staff-only)
              </label>
              <input
                id="s-rights"
                value={rightsNotes}
                onChange={(e) => setRightsNotes(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="inline-flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={isPrimary}
                  onChange={(e) => setIsPrimary(e.target.checked)}
                />
                Primary authority (required for version approval)
              </label>
            </div>
            <div>
              <Button type="submit">Add source</Button>
            </div>
          </form>
        </Card>
      ) : null}

      <ul className="space-y-3">
        {sources.map((s) => (
          <Card as="li" key={s.id} className="space-y-1 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-900">{s.title}</span>
              <Badge tone={s.isPrimaryAuthority ? 'success' : 'neutral'}>
                {s.isPrimaryAuthority ? 'Primary authority' : 'Secondary'}
              </Badge>
            </div>
            <p className="text-slate-700">
              {s.publisherName} · <code>{s.sourceUrl}</code>
            </p>
            {s.rightsNotes ? (
              <p className="text-xs text-slate-600">Rights: {s.rightsNotes}</p>
            ) : null}
          </Card>
        ))}
      </ul>
    </div>
  );
}

function AdminClausesContent() {
  const { admin } = useRepositories();
  const {
    selected,
    instruments,
    instrumentId,
    setInstrumentId,
    versions,
    versionId,
    setVersionId,
  } = useSelectedInstrumentAndVersions();

  const [clauses, setClauses] = useState<StaffClause[]>([]);
  const [rawText, setRawText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadClauses = useCallback(async () => {
    if (!versionId) {
      setClauses([]);
      return;
    }
    try {
      setClauses(await admin.listClauses(versionId));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load clauses');
    }
  }, [admin, versionId]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => (versionId ? admin.listClauses(versionId) : []))
      .then((data) => {
        if (!cancelled) setClauses(data);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not load clauses');
      });
    return () => {
      cancelled = true;
    };
  }, [admin, versionId]);

  const handleSegmentImport = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !versionId || !rawText.trim()) return;
    setError(null);
    setMessage(null);
    try {
      const segmented = segmentLegalText(rawText);
      const textHash = await sha256Text(rawText);
      await admin.addClauses(toCreateClauseInputs(versionId, selected.id, segmented));
      setRawText('');
      setMessage(
        `Extracted ${segmented.length} clause(s) (text SHA-256: ${textHash.slice(0, 12)}…) as pending review.`,
      );
      await loadClauses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Clause extraction failed');
    }
  };

  const setReview = async (clauseId: string, status: 'pending' | 'reviewed' | 'rejected') => {
    setError(null);
    try {
      await admin.setClauseReviewStatus(clauseId, status);
      await loadClauses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update clause review status');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading intro="Segment extracted text into clauses and review each clause before version approval.">
        Clause extraction & review
      </PageHeading>
      <Feedback error={error} message={message} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="cl-inst" className="mb-1 block text-sm font-semibold">
            Instrument
          </label>
          <select
            id="cl-inst"
            value={instrumentId}
            onChange={(e) => setInstrumentId(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            {instruments.map((i) => (
              <option key={i.id} value={i.id}>
                {i.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="cl-ver" className="mb-1 block text-sm font-semibold">
            Version
          </label>
          <select
            id="cl-ver"
            value={versionId}
            onChange={(e) => setVersionId(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            {versions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.versionLabel ?? v.id} ({v.workflowStatus})
              </option>
            ))}
          </select>
        </div>
      </div>

      {versionId ? (
        <Card>
          <h2 className="text-lg font-bold text-slate-900">Import & segment extracted text</h2>
          <form onSubmit={handleSegmentImport} className="mt-3 space-y-3">
            <label htmlFor="raw-legal-text" className="block text-sm text-slate-700">
              Paste extracted text (supports <code>--- PAGE N ---</code> markers and numbered
              headings like <code>1. Definitions</code>).
            </label>
            <textarea
              id="raw-legal-text"
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              className="w-full rounded-lg border border-slate-400 p-3 font-mono text-xs"
            />
            <Button type="submit">Segment into pending clauses</Button>
          </form>
        </Card>
      ) : null}

      <ul className="space-y-3">
        {clauses.map((c) => (
          <Card as="li" key={c.id} className="space-y-2 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-900">
                {c.clauseNumber ? `${c.clauseNumber}. ` : ''}
                {c.heading ?? 'Unheaded clause'} {c.pageStart ? `(p. ${c.pageStart})` : ''}
              </span>
              <Badge
                tone={
                  c.reviewStatus === 'reviewed'
                    ? 'success'
                    : c.reviewStatus === 'rejected'
                      ? 'danger'
                      : 'warning'
                }
              >
                {c.reviewStatus}
              </Badge>
            </div>
            <p className="whitespace-pre-wrap text-slate-800">{c.bodyOriginal}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setReview(c.id, 'reviewed')}>
                Mark reviewed
              </Button>
              <Button variant="secondary" onClick={() => setReview(c.id, 'rejected')}>
                Reject
              </Button>
            </div>
          </Card>
        ))}
      </ul>
    </div>
  );
}

function AdminTranslationsContent() {
  const { admin } = useRepositories();
  const {
    selected,
    instruments,
    instrumentId,
    setInstrumentId,
    versions,
    versionId,
    setVersionId,
  } = useSelectedInstrumentAndVersions();

  const [translations, setTranslations] = useState<StaffTranslation[]>([]);
  const [langCode, setLangCode] = useState('zu');
  const [trType, setTrType] = useState<StaffTranslation['translationType']>('plain_language');
  const [trText, setTrText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setTranslations(await admin.listTranslations(versionId || undefined));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load translations');
    }
  }, [admin, versionId]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => admin.listTranslations(versionId || undefined))
      .then((data) => {
        if (!cancelled) setTranslations(data);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load translations');
      });
    return () => {
      cancelled = true;
    };
  }, [admin, versionId]);

  const onAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !versionId) return;
    setError(null);
    setMessage(null);
    try {
      await admin.addTranslation({
        versionId,
        municipalityId: selected.id,
        clauseId: null,
        languageCode: langCode,
        translationType: trType,
        translatedText: trText.trim(),
        translatorName: 'Staff translator',
      });
      setTrText('');
      setMessage('Translation submitted for human review.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add translation');
    }
  };

  const setStatus = async (id: string, status: StaffTranslation['translationStatus']) => {
    setError(null);
    try {
      await admin.updateTranslationStatus(id, status);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update translation status');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading intro="Manage plain-language explanations and multilingual translations with human review sign-off.">
        Translations & plain-language review
      </PageHeading>
      <Feedback error={error} message={message} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="tr-inst" className="mb-1 block text-sm font-semibold">
            Instrument
          </label>
          <select
            id="tr-inst"
            value={instrumentId}
            onChange={(e) => setInstrumentId(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            {instruments.map((i) => (
              <option key={i.id} value={i.id}>
                {i.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="tr-ver" className="mb-1 block text-sm font-semibold">
            Version
          </label>
          <select
            id="tr-ver"
            value={versionId}
            onChange={(e) => setVersionId(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            {versions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.versionLabel ?? v.id}
              </option>
            ))}
          </select>
        </div>
      </div>

      {versionId ? (
        <Card>
          <form onSubmit={onAdd} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="tr-lang" className="mb-1 block text-sm font-medium">
                  Language
                </label>
                <select
                  id="tr-lang"
                  value={langCode}
                  onChange={(e) => setLangCode(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-slate-400 bg-white px-3 py-1.5 text-sm"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name} ({l.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tr-type" className="mb-1 block text-sm font-medium">
                  Type
                </label>
                <select
                  id="tr-type"
                  value={trType}
                  onChange={(e) => setTrType(e.target.value as StaffTranslation['translationType'])}
                  className="min-h-10 w-full rounded-lg border border-slate-400 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="plain_language">Plain language</option>
                  <option value="summary">Summary</option>
                  <option value="glossary">Glossary</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="tr-body" className="mb-1 block text-sm font-medium">
                Translated explanation
              </label>
              <textarea
                id="tr-body"
                required
                rows={3}
                value={trText}
                onChange={(e) => setTrText(e.target.value)}
                className="w-full rounded-lg border border-slate-400 p-3 text-sm"
              />
            </div>
            <Button type="submit">Submit for review</Button>
          </form>
        </Card>
      ) : null}

      <ul className="space-y-3">
        {translations.map((tr) => (
          <Card as="li" key={tr.id} className="space-y-2 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold">
                {tr.languageCode} · {tr.translationType}
              </span>
              <Badge tone={tr.translationStatus === 'approved' ? 'success' : 'warning'}>
                {tr.translationStatus}
              </Badge>
            </div>
            <p className="text-slate-800">{tr.translatedText}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setStatus(tr.id, 'reviewed')}>
                Mark reviewed
              </Button>
              <Button variant="secondary" onClick={() => setStatus(tr.id, 'approved')}>
                Approve
              </Button>
              <Button variant="secondary" onClick={() => setStatus(tr.id, 'rejected')}>
                Reject
              </Button>
            </div>
          </Card>
        ))}
      </ul>
    </div>
  );
}

function AdminReviewQueueContent() {
  const { admin } = useRepositories();
  const { selected } = useMunicipality();
  const [pendingInstruments, setPendingInstruments] = useState<StaffInstrument[]>([]);
  const [pendingNotices, setPendingNotices] = useState<NoticeRecord[]>([]);
  const [pendingServices, setPendingServices] = useState<ServiceRecord[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) return;
    Promise.all([
      admin.listInstruments(selected.id),
      admin.listAllNotices(selected.id),
      admin.listAllServices(selected.id),
    ])
      .then(([insts, nots, svcs]) => {
        setPendingInstruments(insts.filter((i) => i.workflowStatus !== 'published'));
        setPendingNotices(nots.filter((n) => ['draft', 'unverified'].includes(n.status)));
        setPendingServices(svcs.filter((s) => s.verificationStatus !== 'verified'));
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load review queue'));
  }, [admin, selected]);

  return (
    <div className="space-y-6">
      <PageHeading intro="Unpublished instruments, unverified notices, and unverified service entries awaiting sign-off.">
        Review queue
      </PageHeading>
      <Feedback error={error} message={null} />

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="space-y-2">
          <h2 className="font-bold text-slate-900">
            Unpublished instruments ({pendingInstruments.length})
          </h2>
          {pendingInstruments.map((i) => (
            <p key={i.id} className="text-sm text-slate-700">
              {i.title} — <strong>{i.workflowStatus}</strong>
            </p>
          ))}
          <p className="pt-2 text-sm">
            <AppLink to="/admin/versions" className="underline">
              Open versions & upload
            </AppLink>
          </p>
        </Card>
        <Card className="space-y-2">
          <h2 className="font-bold text-slate-900">Unverified notices ({pendingNotices.length})</h2>
          {pendingNotices.map((n) => (
            <p key={n.id} className="text-sm text-slate-700">
              {n.title} — <strong>{n.status}</strong>
            </p>
          ))}
          <p className="pt-2 text-sm">
            <AppLink to="/admin" className="underline">
              Verify in overview
            </AppLink>
          </p>
        </Card>
        <Card className="space-y-2">
          <h2 className="font-bold text-slate-900">
            Unverified services ({pendingServices.length})
          </h2>
          {pendingServices.map((s) => (
            <p key={s.id} className="text-sm text-slate-700">
              {s.name} — <strong>{s.verificationStatus}</strong>
            </p>
          ))}
          <p className="pt-2 text-sm">
            <AppLink to="/admin" className="underline">
              Verify in overview
            </AppLink>
          </p>
        </Card>
      </div>
    </div>
  );
}

function AdminAuditContent() {
  const { admin } = useRepositories();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    admin
      .listAuditLogs(100)
      .then(setLogs)
      .catch((e) =>
        setError(e instanceof Error ? e.message : 'Admin role required for audit logs'),
      );
  }, [admin]);

  return (
    <div className="space-y-6">
      <PageHeading intro="Append-only audit trail recorded by database triggers and workflow actions.">
        Audit log
      </PageHeading>
      <Feedback error={error} message={null} />
      {logs.length === 0 && !error ? (
        <EmptyState>No audit entries recorded yet.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-300 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-100">
                <th className="p-3">Time</th>
                <th className="p-3">Actor</th>
                <th className="p-3">Action</th>
                <th className="p-3">Table</th>
                <th className="p-3">Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-200">
                  <td className="p-3 whitespace-nowrap">{entry.createdAt}</td>
                  <td className="p-3">{entry.actorUserId ?? 'system'}</td>
                  <td className="p-3 font-semibold">{entry.action}</td>
                  <td className="p-3">
                    <code>{entry.entityTable}</code>
                  </td>
                  <td className="p-3">
                    <code>{JSON.stringify(entry.details)}</code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminOverviewPage() {
  return (
    <AdminLayout>
      <AdminOverviewContent />
    </AdminLayout>
  );
}
export function AdminInstrumentsPage() {
  return (
    <AdminLayout>
      <AdminInstrumentsContent />
    </AdminLayout>
  );
}
export function AdminVersionsPage() {
  return (
    <AdminLayout>
      <AdminVersionsContent />
    </AdminLayout>
  );
}
export function AdminSourcesPage() {
  return (
    <AdminLayout>
      <AdminSourcesContent />
    </AdminLayout>
  );
}
export function AdminClausesPage() {
  return (
    <AdminLayout>
      <AdminClausesContent />
    </AdminLayout>
  );
}
export function AdminTranslationsPage() {
  return (
    <AdminLayout>
      <AdminTranslationsContent />
    </AdminLayout>
  );
}
export function AdminReviewQueuePage() {
  return (
    <AdminLayout>
      <AdminReviewQueueContent />
    </AdminLayout>
  );
}
export function AdminAuditPage() {
  return (
    <AdminLayout>
      <AdminAuditContent />
    </AdminLayout>
  );
}
