import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { SAMPLE_DOCUMENTS, type SampleDocument } from '../../data/sampleLibrary';
import { makeRepositories, renderApp } from '../../test/renderApp';
import { Highlight } from './Highlight';
import { render } from '@testing-library/react';

const JHB = 'fixture-city-of-johannesburg';
const TSH = 'fixture-city-of-tshwane';

/** TEST DATA — not law. */
function doc(
  over: Partial<SampleDocument['instrument']> & { id: string; title: string },
  body = 'TEST body text',
): SampleDocument {
  const { id, title, ...rest } = over;
  return {
    instrument: {
      id,
      municipalityId: JHB,
      slug: id,
      title,
      shortDescription: null,
      categoryId: null,
      legalStatus: 'in_force',
      instrumentType: 'sample',
      ...rest,
    },
    versions: [
      {
        version: {
          ...SAMPLE_DOCUMENTS[0]!.versions[0]!.version,
          id: `${id}-v1`,
          label: 'TEST v1',
        },
        sources: [],
        clauses: [
          {
            id: `${id}-c1`,
            parentId: null,
            number: '1',
            heading: 'TEST heading',
            body,
            pageStart: 1,
            pageEnd: 1,
            locator: null,
            sortOrder: 1,
          },
        ],
      },
    ],
  };
}

describe('Highlight', () => {
  it('renders markers as <mark> and everything else as plain text', () => {
    const { container } = render(<Highlight text={'a ⟦dog⟧ and <b>x</b> ⟦cat⟧'} />);
    const marks = container.querySelectorAll('mark');
    expect([...marks].map((m) => m.textContent)).toEqual(['dog', 'cat']);
    expect(container.querySelector('b')).toBeNull();
    expect(container.textContent).toBe('a dog and <b>x</b> cat');
  });
  it('treats an unmatched marker as text', () => {
    const { container } = render(<Highlight text={'broken ⟦ marker'} />);
    expect(container.querySelector('mark')).toBeNull();
    expect(container.textContent).toBe('broken ⟦ marker');
  });
});

describe('library search page', () => {
  it('passes whitelisted, clamped parameters to the repository', async () => {
    const repos = makeRepositories();
    renderApp(
      `/bylaws?q=${'x'.repeat(500)}&status=bogus&page=-4&category=waste-and-illegal-dumping`,
      repos,
    );
    await screen.findByText(/No published documents matched/);
    const call = repos.search.mock.calls[0]![0];
    expect(call.municipalityId).toBe(JHB);
    expect(call.query).toHaveLength(200);
    expect(call.scope).toBe('current');
    expect(call.offset).toBe(0);
    expect(call.limit).toBe(10);
    expect(call.categoryId).toBe('fixture-cat-waste-and-illegal-dumping');
  });

  it('an unknown topic slug is announced and never silently applied', async () => {
    const repos = makeRepositories();
    renderApp('/bylaws?category=atlantis', repos);
    expect(await screen.findByText(/topic “atlantis” is not recognised/)).toBeInTheDocument();
    expect(repos.search.mock.calls[0]![0].categoryId).toBeUndefined();
  });

  it('shows current law by default and keeps drafts and repealed text out of it', async () => {
    renderApp('/bylaws', makeRepositories({ documents: SAMPLE_DOCUMENTS }));
    expect(await screen.findByText(/SAMPLE FIXTURE: Example Parks Rules/)).toBeInTheDocument();
    expect(screen.queryByText(/Example Draft Proposal/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Example Repealed Rules/)).not.toBeInTheDocument();
  });

  it('with "everything" selected, groups results under status headings and labels each', async () => {
    renderApp('/bylaws?status=all', makeRepositories({ documents: SAMPLE_DOCUMENTS }));
    await screen.findByText(/Example Draft Proposal/);
    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    const iCurrent = headings.indexOf('Current law');
    const iDraft = headings.indexOf('Drafts (not law)');
    const iHist = headings.findIndex((h) => /Repealed and superseded \(historical/.test(h ?? ''));
    expect(iCurrent).toBeGreaterThanOrEqual(0);
    expect(iDraft).toBeGreaterThan(iCurrent);
    expect(iHist).toBeGreaterThan(iDraft);
    expect(screen.getByText(/A proposal\. Not current law\./)).toBeInTheDocument();
    expect(screen.getByText(/Historical version\. Not current law\./)).toBeInTheDocument();
  });

  it('shows a clause snippet with a highlighted term and links to the clause and version', async () => {
    renderApp('/bylaws?q=benches', makeRepositories({ documents: SAMPLE_DOCUMENTS }));
    const mark = await screen.findByText('benches', { selector: 'mark' });
    expect(mark).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Example Parks Rules/ });
    expect(link.getAttribute('href')).toBe(
      '/bylaws/sample-fixture-parks?v=sample-parks-v2#clause-sample-c2',
    );
  });

  it('renders clause text containing HTML as text, never as markup', async () => {
    const evil = doc(
      { id: 'evil', title: 'TEST evil' },
      'TEST <img src=x onerror=alert(1)> and <script>window.__pwned=1</script> needle',
    );
    const { container } = renderApp('/bylaws?q=needle', makeRepositories({ documents: [evil] }));
    await screen.findByText('TEST evil');
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<script>window.__pwned=1</script>');
  });

  it('paginates ten at a time and flags a page past the end', async () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      doc({ id: `d${i}`, title: `TEST doc ${String(i).padStart(2, '0')}` }),
    );
    const repos = makeRepositories({ documents: many });
    renderApp('/bylaws', repos);
    await screen.findByText('Showing 1–10 of 12');
    expect(screen.getAllByRole('listitem').filter((li) => li.querySelector('h3'))).toHaveLength(10);
    await userEvent.click(screen.getByRole('link', { name: 'Next page' }));
    await screen.findByText('Showing 11–12 of 12');
    expect(repos.search).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 10 }));
  });

  it('a page beyond the results explains itself and links back to page one', async () => {
    renderApp(
      '/bylaws?page=9',
      makeRepositories({ documents: [doc({ id: 'a', title: 'TEST a' })] }),
    );
    expect(await screen.findByText(/There is no page 9/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the first page' })).toBeInTheDocument();
  });

  it('an empty result never claims that no law exists and points to official sources', async () => {
    renderApp('/bylaws?q=zzz');
    const msg = await screen.findByText(/does not mean that no rule applies/);
    expect(msg).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Official website of City of Johannesburg/ }),
    ).toHaveAttribute('href', 'https://www.joburg.org.za/');
  });

  it('shows an error, not an empty result, when the search fails', async () => {
    renderApp('/bylaws', makeRepositories({ libraryFails: true }));
    expect(await screen.findByText(/search could not be completed/)).toBeInTheDocument();
    expect(screen.queryByText(/No published documents/)).not.toBeInTheDocument();
  });

  it('submitting the form updates the address-driven query', async () => {
    const repos = makeRepositories({ documents: SAMPLE_DOCUMENTS });
    renderApp('/bylaws', repos);
    await screen.findByText(/Example Parks Rules/);
    await userEvent.type(screen.getByRole('searchbox'), 'gates{enter}');
    await waitFor(() =>
      expect(repos.search).toHaveBeenLastCalledWith(expect.objectContaining({ query: 'gates' })),
    );
  });

  it('the category page filters by that topic only', async () => {
    const repos = makeRepositories({ documents: SAMPLE_DOCUMENTS });
    renderApp('/categories/parks-open-spaces-and-cemeteries', repos);
    await screen.findByText(/Example Parks Rules/);
    expect(repos.search).toHaveBeenCalledWith(
      expect.objectContaining({ categoryId: 'fixture-cat-parks-open-spaces-and-cemeteries' }),
    );
  });

  it('never returns another municipality’s documents', async () => {
    const other = doc({ id: 'tsh', title: 'TEST tshwane only', municipalityId: TSH });
    renderApp('/bylaws', makeRepositories({ documents: [other] }));
    await screen.findByText(
      /No documents have been published for City of Johannesburg|No published documents/,
    );
    expect(screen.queryByText('TEST tshwane only')).not.toBeInTheDocument();
  });

  it('has no axe violations (results with grouped statuses)', async () => {
    const { container } = renderApp(
      '/bylaws?status=all',
      makeRepositories({ documents: SAMPLE_DOCUMENTS }),
    );
    await screen.findByText(/Example Draft Proposal/);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('document page', () => {
  it('shows provenance, versions, clauses with anchors, and the original-prevails note', async () => {
    const { container } = renderApp(
      '/bylaws/sample-fixture-parks',
      makeRepositories({ documents: SAMPLE_DOCUMENTS }),
    );
    expect(
      await screen.findByRole('heading', { level: 1, name: /Example Parks Rules/ }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Source and provenance')).toBeInTheDocument();
    expect(screen.getByText('SAMPLE Gazette (fictional)')).toBeInTheDocument();
    expect(screen.getByText('Current law version')).toBeInTheDocument();
    expect(screen.getByText(/The original text prevails/)).toBeInTheDocument();
    expect(container.querySelector('#clause-sample-c2')).not.toBeNull();
    const versions = within(screen.getByRole('region', { name: 'Versions' }));
    expect(versions.getByRole('link', { name: 'Sample version 2' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(versions.getByRole('link', { name: 'Sample version 1' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('source links open only https URLs', async () => {
    const d = doc({ id: 'u', title: 'TEST url' });
    d.versions[0]!.sources = [
      {
        id: 's1',
        sourceType: 'x',
        publisherName: 'TEST pub',
        title: 'TEST https source',
        url: 'https://example.invalid/a.pdf',
        accessedAt: null,
        reference: null,
        isPrimaryAuthority: true,
      },
      {
        id: 's2',
        sourceType: 'x',
        publisherName: 'TEST pub',
        title: 'TEST js source',
        url: 'javascript:alert(1)',
        accessedAt: null,
        reference: null,
        isPrimaryAuthority: false,
      },
    ];
    renderApp('/bylaws/u', makeRepositories({ documents: [d] }));
    expect(await screen.findByRole('link', { name: /TEST https source/ })).toHaveAttribute(
      'href',
      'https://example.invalid/a.pdf',
    );
    expect(screen.getByText('TEST js source')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /TEST js source/ })).not.toBeInTheDocument();
  });

  it('unrecorded provenance values say "Not recorded" rather than being blank', async () => {
    const d = doc({ id: 'n', title: 'TEST none' });
    d.versions[0]!.version = {
      ...d.versions[0]!.version,
      gazetteName: null,
      sourceFileSha256: null,
    };
    renderApp('/bylaws/n', makeRepositories({ documents: [d] }));
    await screen.findByText('Source and provenance');
    expect(screen.getAllByText('Not recorded').length).toBeGreaterThan(1);
  });

  it('a draft version carries a prominent not-law notice', async () => {
    renderApp(
      '/bylaws/sample-fixture-draft-proposal',
      makeRepositories({ documents: SAMPLE_DOCUMENTS }),
    );
    expect(
      await screen.findByText('This version is a draft. It is not current law.'),
    ).toBeInTheDocument();
  });

  it('a superseded version warns and links to the current version', async () => {
    renderApp(
      '/bylaws/sample-fixture-parks?v=sample-parks-v1',
      makeRepositories({ documents: SAMPLE_DOCUMENTS }),
    );
    expect(await screen.findByText(/repealed or superseded/)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'View the current version' });
    expect(link.getAttribute('href')).toBe('/bylaws/sample-fixture-parks?v=sample-parks-v2');
    expect(await screen.findByText(/superseded fictional rule/)).toBeInTheDocument();
    expect(screen.queryByText(/fictional benches may be used/i)).not.toBeInTheDocument();
  });

  it('a repealed instrument is labelled historical', async () => {
    renderApp('/bylaws/sample-fixture-repealed', makeRepositories({ documents: SAMPLE_DOCUMENTS }));
    expect(await screen.findByText(/historical text and is not current law/)).toBeInTheDocument();
  });

  it('an unknown version id falls back to the default version and says so', async () => {
    renderApp(
      '/bylaws/sample-fixture-parks?v=nope',
      makeRepositories({ documents: SAMPLE_DOCUMENTS }),
    );
    expect(await screen.findByText(/requested version was not found/)).toBeInTheDocument();
    expect(await screen.findByText(/Fictional benches may be used/)).toBeInTheDocument();
  });

  it('an in-force version that is not confirmed current gets a "not confirmed" warning', async () => {
    const d = doc({ id: 'nc', title: 'TEST not confirmed' });
    d.versions[0]!.version = { ...d.versions[0]!.version, isCurrentCandidate: false };
    renderApp('/bylaws/nc', makeRepositories({ documents: [d] }));
    expect(await screen.findByText(/not confirmed as current law/)).toBeInTheDocument();
    expect(screen.queryByText('Current law version')).not.toBeInTheDocument();
  });

  it('clause text is plain text with preserved line breaks, never markup', async () => {
    const d = doc({ id: 'x', title: 'TEST x' }, 'line one\n<script>window.__x=1</script>');
    const { container } = renderApp('/bylaws/x', makeRepositories({ documents: [d] }));
    await screen.findByText(/line one/);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('#clause-x-c1 p')?.className).toContain('whitespace-pre-wrap');
  });

  it('a missing document says so and never searches other municipalities', async () => {
    const other = doc({ id: 'tsh', title: 'TEST tshwane', municipalityId: TSH });
    const repos = makeRepositories({ documents: [other] });
    renderApp('/bylaws/tsh', repos);
    expect(await screen.findByRole('heading', { name: 'Document not found' })).toBeInTheDocument();
    expect(repos.getInstrument).toHaveBeenCalledWith(JHB, 'tsh');
    expect(repos.getInstrument).toHaveBeenCalledTimes(1);
  });

  it('shows an error if the document cannot be loaded', async () => {
    renderApp('/bylaws/a', makeRepositories({ libraryFails: true }));
    expect(await screen.findByText(/could not be loaded right now/)).toBeInTheDocument();
  });

  it('a coming-soon metro loads no document', async () => {
    const repos = makeRepositories({ documents: SAMPLE_DOCUMENTS });
    renderApp('/bylaws/sample-fixture-parks?metro=city-of-tshwane', repos);
    expect(await screen.findByText(/legal library not available yet/)).toBeInTheDocument();
    expect(repos.getInstrument).not.toHaveBeenCalled();
    expect(repos.getVersionDetail).not.toHaveBeenCalled();
  });

  it('has no axe violations', async () => {
    const { container } = renderApp(
      '/bylaws/sample-fixture-parks',
      makeRepositories({ documents: SAMPLE_DOCUMENTS }),
    );
    await screen.findByText(/Fictional benches may be used/);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('home highlights', () => {
  it('lists current-law documents only', async () => {
    const repos = makeRepositories({ documents: SAMPLE_DOCUMENTS });
    renderApp('/', repos);
    await screen.findByText(/Example Parks Rules/);
    expect(repos.search).toHaveBeenCalledWith(
      expect.objectContaining({ scope: 'current', limit: 6 }),
    );
    expect(screen.queryByText(/Example Draft Proposal/)).not.toBeInTheDocument();
  });
});
