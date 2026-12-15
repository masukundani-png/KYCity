import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { makeRepositories, renderApp } from './test/renderApp';

const JHB = /City of Johannesburg Metropolitan Municipality/;

async function ready() {
  await waitFor(() =>
    expect(screen.getByTestId('municipality-banner')).toHaveTextContent(
      /Metropolitan Municipality/,
    ),
  );
}

describe('Johannesburg home page', () => {
  it('shows Johannesburg as the selected pilot municipality with its status', async () => {
    renderApp('/');
    await ready();
    const banner = screen.getByTestId('municipality-banner');
    expect(banner).toHaveTextContent(JHB);
    expect(banner).toHaveTextContent('Pilot live');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('City of Johannesburg');
  });

  it('lists all eight metros in the selector and the directory', async () => {
    renderApp('/');
    await ready();
    const select = screen.getByLabelText('Municipality');
    expect(within(select).getAllByRole('option')).toHaveLength(8);
    const dir = screen.getByRole('region', { name: /all eight metropolitan municipalities/i });
    expect(within(dir).getAllByRole('listitem')).toHaveLength(8);
    expect(within(dir).getAllByText('Coming soon')).toHaveLength(7);
    expect(within(dir).getAllByText('Pilot live')).toHaveLength(1);
  });

  it('offers search, ten topic categories and official channel link', async () => {
    renderApp('/');
    await ready();
    expect(await screen.findByRole('search')).toBeInTheDocument();
    const topics = screen.getByRole('region', { name: /browse by topic/i });
    expect(within(topics).getAllByRole('link')).toHaveLength(10);
    const official = screen.getByRole('link', { name: /Official website of City of Johannesburg/ });
    expect(official).toHaveAttribute('href', 'https://www.joburg.org.za/');
    expect(official).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('states honestly that no documents are published when the library is empty', async () => {
    renderApp('/');
    expect(
      await screen.findByText(
        /No current-law documents have been published for City of Johannesburg yet/,
      ),
    ).toBeInTheDocument();
  });

  it('shows the disclaimer: not official, not legal advice', async () => {
    renderApp('/');
    await ready();
    expect(
      screen.getByText(/Not an official municipal product\. Not legal advice\./),
    ).toBeInTheDocument();
  });

  it('has no axe accessibility violations', async () => {
    const { container } = renderApp('/');
    await screen.findByText(/No current-law documents have been published/);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('jurisdiction integrity (RULE-02: no cross-municipality fallback)', () => {
  it('a coming-soon metro shows status and NO legal content, search or topics', async () => {
    const { repositories } = renderApp('/?metro=city-of-tshwane');
    expect(
      await screen.findByRole('heading', {
        name: /City of Tshwane: legal library not available yet/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('municipality-banner')).toHaveTextContent('City of Tshwane');
    expect(screen.queryByRole('search')).not.toBeInTheDocument();
    expect(screen.queryByText(/Browse by topic/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Recently reviewed documents/)).not.toBeInTheDocument();
    expect(repositories.search).not.toHaveBeenCalled();
  });

  it.each(['/bylaws', '/ask', '/notices', '/services', '/categories/waste-and-illegal-dumping'])(
    'coming-soon metro on %s loads no documents',
    async (path) => {
      const { repositories } = renderApp(`${path}?metro=city-of-cape-town`);
      expect(await screen.findByText(/legal library not available yet/)).toBeInTheDocument();
      expect(repositories.search).not.toHaveBeenCalled();
    },
  );

  it('an unknown municipality slug is an error, never a silent switch to Johannesburg', async () => {
    const { repositories } = renderApp('/?metro=atlantis');
    expect(await screen.findAllByText(/Unrecognised municipality/)).not.toHaveLength(0);
    expect(screen.queryByText(/Understand the rules that apply in/)).not.toBeInTheDocument();
    expect(repositories.search).not.toHaveBeenCalled();
  });

  it('queries the library only for the selected live municipality id', async () => {
    const { repositories } = renderApp('/');
    await screen.findByText(/No current-law documents have been published/);
    expect(repositories.search).toHaveBeenCalledWith(
      expect.objectContaining({ municipalityId: 'fixture-city-of-johannesburg' }),
    );
  });

  it('switching municipality in the selector updates banner and content', async () => {
    renderApp('/');
    await ready();
    await userEvent.selectOptions(screen.getByLabelText('Municipality'), 'city-of-tshwane');
    expect(
      await screen.findByRole('heading', {
        name: /City of Tshwane: legal library not available yet/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('municipality-banner')).toHaveTextContent('City of Tshwane');
  });

  it('coming-soon page has no axe violations', async () => {
    const { container } = renderApp('/?metro=ethekwini');
    await screen.findByText(/legal library not available yet/);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('failure states', () => {
  it('shows an error and no legal information if the directory cannot load', async () => {
    renderApp('/', makeRepositories({ directoryFails: true }));
    expect(
      await screen.findAllByText(/municipality directory could not be loaded/),
    ).not.toHaveLength(0);
    expect(screen.queryByText(/Understand the rules that apply in/)).not.toBeInTheDocument();
  });

  it('shows an error (not an empty library) if documents cannot load', async () => {
    renderApp('/', makeRepositories({ libraryFails: true }));
    expect(await screen.findByText(/could not be loaded right now/)).toBeInTheDocument();
    expect(
      screen.queryByText(/No current-law documents have been published/),
    ).not.toBeInTheDocument();
  });
});

describe('languages', () => {
  it('offers five languages with truthful status labels', async () => {
    renderApp('/');
    await ready();
    const options = within(screen.getByLabelText('Language')).getAllByRole('option');
    expect(options.map((o) => o.getAttribute('value'))).toEqual(['en', 'zu', 'st', 'tn', 'af']);
    expect(options[0]).toHaveTextContent('Source language');
    for (const o of options.slice(1))
      expect(o).toHaveTextContent(/machine draft, not yet human-reviewed/);
  });

  it('switching language translates chrome, sets <html lang>, and shows the machine-draft notice', async () => {
    renderApp('/');
    await ready();
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'af');
    expect(await screen.findByRole('link', { name: 'Verordeninge' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('af');
    expect(screen.getByTestId('language-notice')).toHaveTextContent(/machine-generated draft/);
    expect(screen.getByTestId('language-notice')).toHaveTextContent(/Afrikaans/);
  });

  it('marks untranslated fallback text as English for screen readers', async () => {
    renderApp('/?lang=zu');
    const heading = await screen.findByRole('heading', { level: 1 });
    expect(heading.querySelector('span[lang="en"]')).not.toBeNull();
  });

  it('English shows no notice', async () => {
    renderApp('/');
    await ready();
    expect(screen.queryByTestId('language-notice')).not.toBeInTheDocument();
  });

  it('carries language and municipality through internal links', async () => {
    renderApp('/?lang=zu&metro=city-of-johannesburg');
    const link = await screen.findByRole('link', { name: 'Imithetho kamasipala' });
    expect(link.getAttribute('href')).toBe('/bylaws?lang=zu');
  });

  it('a non-English page has no axe violations', async () => {
    const { container } = renderApp('/?lang=st');
    await screen.findByText(/No current-law documents have been published/);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('civic assistant (not built in this milestone)', () => {
  it('renders no input and no chat controls, and says answers need verified sources', async () => {
    renderApp('/ask');
    expect(await screen.findByText(/The civic assistant is not available yet/)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.getByText(/only answer from verified, approved sources/)).toBeInTheDocument();
  });
});

describe('navigation, routes and about page', () => {
  it('has a skip link and a labelled main navigation', async () => {
    renderApp('/');
    await ready();
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
      'href',
      '#main',
    );
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Home', 'Bylaws', 'Ask', 'Notices', 'Services', 'About']);
  });

  it.each([
    ['/bylaws', /Bylaw library/],
    ['/bylaws/anything', /Document not found/],
    ['/categories/waste-and-illegal-dumping', /Waste and illegal dumping/],
    ['/notices', /Notices and public participation/],
    ['/services', /Municipal services directory/],
    ['/about', /About, scope and limits/],
    ['/no-such-page', /Page not found/],
  ])('route %s renders and shows the selected municipality', async (path, heading) => {
    renderApp(path);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.getByTestId('municipality-banner')).toHaveTextContent(/Johannesburg/);
  });

  it('unknown category slug is reported, not silently mapped', async () => {
    renderApp('/categories/not-a-topic');
    expect(await screen.findByText(/This topic does not exist/)).toBeInTheDocument();
  });

  it('about page states scope, limits, privacy and the real language review status', async () => {
    renderApp('/about');
    expect(await screen.findByText(/not legal advice/i)).toBeInTheDocument();
    expect(screen.getByText(/not an official service of any municipality/i)).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(6);
    expect(within(table).getAllByText(/machine draft/)).toHaveLength(4);
  });

  it('mobile menu toggles with aria-expanded', async () => {
    renderApp('/');
    await ready();
    const button = screen.getByRole('button', { name: 'Open menu' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(button);
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('about page has no axe violations', async () => {
    const { container } = renderApp('/about');
    await screen.findByText(/not legal advice/i);
    expect(await axe(container)).toHaveNoViolations();
  });
});
