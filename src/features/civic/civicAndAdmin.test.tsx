import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createFixtureAdminStore, fixtureAdmin } from '../../data/fixtureAdmin';
import { fixtureRepositories } from '../../data/repositories';
import { makeRepositories, renderApp } from '../../test/renderApp';
import { segmentLegalText } from '../admin/clauseSegmenter';

const JHB = 'fixture-city-of-johannesburg';

describe('Milestone F: Notices and Services directory', () => {
  it('shows deadline ONLY when commentDeadline and verifiedAt are both present', async () => {
    const repo = makeRepositories({
      notices: [
        {
          id: 'n-verified',
          municipalityId: JHB,
          instrumentId: null,
          versionId: null,
          title: 'TEST Verified Deadline Notice',
          noticeType: 'public_participation',
          summary: 'Verified summary.',
          sourceUrl: 'https://example.invalid/n1',
          publishedAt: '2026-10-01',
          commentDeadline: '2026-12-31',
          status: 'open_for_comment',
          verifiedAt: '2026-10-02T00:00:00Z',
        },
        {
          id: 'n-unverified-dl',
          municipalityId: JHB,
          instrumentId: null,
          versionId: null,
          title: 'TEST Unverified Deadline Notice',
          noticeType: 'gazette_notice',
          summary: 'Summary.',
          sourceUrl: 'https://example.invalid/n2',
          publishedAt: '2026-10-01',
          commentDeadline: '2026-11-15',
          status: 'published',
          verifiedAt: null,
        },
      ],
    });
    renderApp('/notices', repo);
    expect(await screen.findByText('TEST Verified Deadline Notice')).toBeInTheDocument();
    expect(screen.getByText(/Verified comment deadline: 2026-12-31/)).toBeInTheDocument();
    expect(screen.queryByText(/2026-11-15/)).not.toBeInTheDocument();
    expect(screen.getByText(/Comment deadline not yet verified/)).toBeInTheDocument();
  });

  it('separates official municipal services from third-party/community resources', async () => {
    const repo = makeRepositories({
      services: [
        {
          id: 's-1',
          municipalityId: JHB,
          category: 'Water',
          name: 'TEST City Water',
          description: null,
          officialUrl: 'https://example.invalid/water',
          phone: '011 000 0000',
          email: null,
          address: null,
          isThirdParty: false,
          verificationStatus: 'verified',
          verifiedAt: '2026-10-01T00:00:00Z',
        },
        {
          id: 's-2',
          municipalityId: JHB,
          category: 'Advice',
          name: 'TEST Community Aid',
          description: null,
          officialUrl: 'https://example.invalid/aid',
          phone: null,
          email: null,
          address: null,
          isThirdParty: true,
          verificationStatus: 'verified',
          verifiedAt: '2026-10-01T00:00:00Z',
        },
      ],
    });
    renderApp('/services', repo);
    expect(await screen.findByText('Official municipal services')).toBeInTheDocument();
    expect(
      screen.getByText('Third-party and community resources (non-municipal)'),
    ).toBeInTheDocument();
    expect(screen.getByText(/cannot lodge service requests/)).toBeInTheDocument();
  });

  it('coming-soon metro does not load Johannesburg notices or services', async () => {
    const repo = makeRepositories();
    renderApp('/notices?metro=city-of-tshwane', repo);
    expect(await screen.findByText(/legal library not available yet/)).toBeInTheDocument();
    expect(repo.listNotices).not.toHaveBeenCalled();
  });
});

describe('Milestone D: Admin workflow, role gates, clause segmentation, and assistant gate', () => {
  it('segments numbered clauses with page markers', () => {
    const raw = `--- PAGE 1 ---\n1. Definitions\nIn this bylaw "park" means a public park.\n--- PAGE 2 ---\n2. Trading\nNo trading without a permit.`;
    const clauses = segmentLegalText(raw);
    expect(clauses).toHaveLength(2);
    expect(clauses[0]).toMatchObject({ clauseNumber: '1', heading: 'Definitions', pageStart: 1 });
    expect(clauses[1]).toMatchObject({ clauseNumber: '2', heading: 'Trading', pageStart: 2 });
  });

  it('enforces primary source and reviewed clauses before approval and publication', async () => {
    const store = createFixtureAdminStore([], [], []);
    const admin = fixtureAdmin(store);
    await admin.signInFixtureRole!(['content_editor', 'legal_reviewer', 'publisher']);

    const inst = await admin.createInstrument({
      municipalityId: JHB,
      categoryId: null,
      title: 'TEST Clean City Bylaw',
      slug: 'test-clean-city',
      instrumentType: 'bylaw',
      shortDescription: 'Test',
      jurisdictionNotes: null,
    });
    const ver = await admin.createVersion({
      instrumentId: inst.id,
      municipalityId: JHB,
      versionLabel: 'v1',
      publicationDate: '2026-01-01',
      commencementDate: '2026-02-01',
      effectiveFrom: '2026-02-01',
      gazetteName: 'Gauteng Gazette',
      gazetteNumber: '10',
      noticeNumber: null,
      pageRange: '1-3',
      sourceFilePath: null,
      sourceFileSha256: null,
      extractedTextSha256: null,
      extractionMethod: 'manual',
      reviewerNotes: null,
    });

    await admin.updateVersionWorkflow(ver.id, { workflowStatus: 'clause_review' });
    // Fails without primary source
    await expect(
      admin.updateVersionWorkflow(ver.id, { workflowStatus: 'approved' }),
    ).rejects.toThrow(/primary-authority source/);

    await admin.addSource({
      versionId: ver.id,
      municipalityId: JHB,
      sourceType: 'gazette',
      publisherName: 'Gauteng Provincial Government',
      title: 'Gazette 10',
      sourceUrl: 'https://example.invalid/g10.pdf',
      sourceReference: null,
      isPrimaryAuthority: true,
      rightsNotes: null,
      verificationNotes: null,
    });
    // Fails without clauses
    await expect(
      admin.updateVersionWorkflow(ver.id, { workflowStatus: 'approved' }),
    ).rejects.toThrow(/extracted clauses/);

    const [c] = await admin.addClauses([
      {
        versionId: ver.id,
        municipalityId: JHB,
        clauseNumber: '1',
        heading: 'Litter',
        bodyOriginal: 'Do not litter.',
        pageStart: 1,
        pageEnd: 1,
        sortOrder: 1,
      },
    ]);
    // Fails while clause is pending
    await expect(
      admin.updateVersionWorkflow(ver.id, { workflowStatus: 'approved' }),
    ).rejects.toThrow(/every clause to be reviewed/);

    await admin.setClauseReviewStatus(c!.id, 'reviewed');
    await admin.updateVersionWorkflow(ver.id, {
      workflowStatus: 'approved',
      legalStatus: 'in_force',
      isCurrentCandidate: true,
    });
    await admin.updateVersionWorkflow(ver.id, { workflowStatus: 'published' });

    // Only content_editor should NOT be able to publish
    await admin.signInFixtureRole!(['content_editor']);
    await expect(
      admin.updateInstrumentWorkflow(inst.id, { workflowStatus: 'published' }),
    ).rejects.toThrow(/Requires one of: publisher/);
  });

  it('sample fixtures never unlock the civic assistant on /ask', async () => {
    const repo = fixtureRepositories();
    // Sample documents exist in fixtureRepositories, but none are non-sample verified docs.
    expect(await repo.assistant.countVerifiedDocuments(JHB)).toBe(0);
    renderApp('/ask', repo);
    expect(await screen.findByText(/The civic assistant is not available yet/)).toBeInTheDocument();
  });

  it('admin route renders staff sign-in when unauthenticated and logs in via fixture role in dev mode', async () => {
    const repo = makeRepositories();
    renderApp('/admin', repo);
    expect(await screen.findByRole('heading', { name: 'Staff admin sign-in' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Enter fixture staff console' }));
    expect(
      await screen.findByRole('heading', { name: /Admin overview, notices & services/ }),
    ).toBeInTheDocument();
  });
});
