import type { LanguageCode } from './languages';

/**
 * English is the authored source of truth. Every key must exist here.
 *
 * Other languages are PARTIAL and MACHINE-DRAFTED (written without a human speaker's review). They cover
 * only short navigation/chrome strings; anything missing falls back to English, and the UI says so.
 * They MUST be reviewed by competent human speakers before being relabelled 'human_reviewed'.
 * Legal source text is never translated by this interface layer.
 */
export const en = {
  'app.name': 'Know Your City',
  'app.tagline': 'Municipal rules, explained and traced to their official sources.',
  'a11y.skipToContent': 'Skip to main content',
  'a11y.openMenu': 'Open menu',
  'a11y.closeMenu': 'Close menu',
  'a11y.externalLink': '(opens the official website in a new tab)',

  'nav.primary': 'Main navigation',
  'nav.home': 'Home',
  'nav.bylaws': 'Bylaws',
  'nav.ask': 'Ask',
  'nav.notices': 'Notices',
  'nav.services': 'Services',
  'nav.about': 'About',

  'lang.label': 'Language',
  'lang.status.source': 'Source language',
  'lang.status.machine_draft': 'machine draft, not yet human-reviewed',
  'lang.status.human_reviewed': 'human-reviewed',
  'lang.status.not_available': 'not available',
  'lang.banner':
    'The {language} interface text is a machine-generated draft that has not yet been reviewed by a human speaker. Parts of the site that are not translated appear in English, which is the reference version. Legal source text is never translated by this interface.',

  'metro.label': 'Municipality',
  'metro.showing': 'Showing information for',
  'metro.directory.title': 'All eight metropolitan municipalities',
  'metro.directory.intro':
    'Every metro is listed. Legal content is available only for a municipality whose library has been verified; we never show one municipality’s law for another.',
  'metro.status.live': 'Pilot live',
  'metro.status.coming_soon': 'Coming soon',
  'metro.status.researching': 'Source discovery under way',
  'metro.status.verification': 'Legal verification in progress',
  'metro.status.paused': 'Temporarily unavailable',
  'metro.select': 'View this municipality',
  'metro.selected': 'Currently selected',
  'metro.notLive.title': '{municipality}: legal library not available yet',
  'metro.notLive.body':
    'We are listing {municipality} in the directory, but its municipal legal documents have not been collected and verified. Until they have been, we will not answer legal questions for it, and we will never substitute another municipality’s law.',
  'metro.notLive.official': 'Official municipal website (external)',
  'metro.notLive.switch': 'Switch to {municipality}',
  'metro.pilot.note':
    'Pilot municipality. Documents appear in the library only after human legal verification. This site is not an official {municipality} service.',
  'metro.unknown':
    'Unrecognised municipality. Choose one from the list; no other municipality is assumed.',
  'metro.loading': 'Loading municipalities…',
  'metro.error.title': 'The municipality directory could not be loaded',
  'metro.error.body':
    'Please check your connection and try again. No legal information is shown without a municipality.',
  'metro.error.retry': 'Try again',

  'home.hero.title': 'Understand the rules that apply in {municipality}',
  'home.hero.body':
    'Know Your City explains municipal bylaws and services in plain language and links each explanation to the official source. It is independent civic education, not legal advice.',
  'home.search.label': 'Search bylaws and topics',
  'home.search.placeholder': 'For example: dogs, noise, trading',
  'home.search.submit': 'Search',
  'home.search.suggested': 'Suggested topics',
  'home.categories.title': 'Browse by topic',
  'home.categories.intro':
    'Topics are navigation labels. A topic is not a claim that it is covered by a single bylaw.',
  'home.recent.title': 'Current published documents',
  'home.recent.empty':
    'No current-law documents have been published for {municipality} yet. A document is listed here only after its source, legal status and effective date have been verified by a human reviewer.',
  'home.recent.loadError': 'Published documents could not be loaded right now.',
  'home.official.title': 'Official channels',
  'home.official.body':
    'For authoritative information, permits, payments, or to report a problem, use {municipality}’s own channels.',
  'home.official.link': 'Official website of {municipality} (external)',
  'home.trust.title': 'How we handle the law',
  'home.trust.1': 'Every document shows its source, legal status and review state.',
  'home.trust.2':
    'Draft, repealed and superseded material is clearly labelled and is not presented as current law.',
  'home.trust.3': 'Translations are explanations, not the law. The original text always prevails.',
  'home.trust.link': 'Read about our scope and limits',

  'status.in_force': 'In force',
  'status.draft': 'Draft',
  'status.repealed': 'Repealed',
  'status.superseded': 'Superseded',
  'status.unknown': 'Status not verified',
  'status.label': 'Legal status',
  'status.note.unknown': 'Not verified as current law.',
  'status.note.draft': 'A proposal. Not current law.',
  'status.note.historic': 'Historical version. Not current law.',

  'source.title': 'Source and provenance',
  'source.none': 'No source record is available.',

  'bylaws.title': 'Bylaw library',
  'bylaws.intro':
    'Published bylaws and related instruments for the selected municipality, with their legal status.',
  'bylaws.empty': 'No documents have been published for {municipality} yet.',
  'bylaws.back': 'Back to the library',

  'lib.search.label': 'Search the library',
  'lib.search.hint':
    'Searches the reviewed original text of published documents for this municipality only.',
  'lib.search.submit': 'Search',
  'lib.search.clear': 'Clear search',
  'lib.scope.label': 'Show',
  'lib.scope.current': 'Current law only',
  'lib.scope.draft': 'Drafts (not law)',
  'lib.scope.historical': 'Repealed and superseded (historical)',
  'lib.scope.unverified': 'Status not verified',
  'lib.scope.all': 'Everything, grouped by status',
  'lib.scope.note':
    'Anything other than “Current law only” may include material that is not in force. Each result is labelled.',
  'lib.category.label': 'Topic',
  'lib.category.all': 'All topics',
  'lib.category.unknown':
    'The topic “{slug}” is not recognised, so no topic filter was applied. Showing all topics.',
  'lib.results.title': 'Results',
  'lib.results.loading': 'Searching…',
  'lib.results.range': 'Showing {from}–{to} of {total}',
  'lib.results.none':
    'No published documents matched this search for {municipality}. This does not mean that no rule applies: the library only contains documents that have been verified and published so far. Check {municipality}’s official channels or ask the municipality directly.',
  'lib.results.noneBrowse':
    'No documents have been published for {municipality} in this view yet. The library only contains documents that have been verified and published so far.',
  'lib.results.error': 'The search could not be completed right now. Please try again.',
  'lib.results.badPage': 'There is no page {page} for this search.',
  'lib.results.firstPage': 'Go to the first page',
  'lib.results.officialLink': 'Official website of {municipality} (external)',
  'lib.group.current': 'Current law',
  'lib.group.draft': 'Drafts (not law)',
  'lib.group.historical': 'Repealed and superseded (historical, not current law)',
  'lib.group.inforceOther': 'Recorded as in force, but not confirmed as current law',
  'lib.group.unknown': 'Status not verified',
  'lib.page.prev': 'Previous page',
  'lib.page.next': 'Next page',
  'lib.page.nav': 'Results pages',
  'lib.page.current': 'Page {page} of {pages}',
  'result.version': 'Version: {label}',
  'result.effective': 'Effective from {date}',
  'result.clause': 'Clause {number}: {heading}',
  'result.clauseNumberOnly': 'Clause {number}',
  'result.clauseHeadingOnly': '{heading}',
  'result.notCurrent':
    'Recorded as in force, but not confirmed as current law (effective date or current-version flag is missing).',
  'result.viewDocument': 'Open document',

  'doc.loading': 'Loading document…',
  'doc.error': 'This document could not be loaded right now. Please try again.',
  'doc.notFound.title': 'Document not found',
  'doc.notFound.body':
    'There is no published document with this address for {municipality}. We do not look in other municipalities’ libraries.',
  'doc.originalPrevails':
    'This is the original text as recorded from the source. Always check the official source. The original text prevails. This is not legal advice.',
  'doc.versions.title': 'Versions',
  'doc.versions.current': 'Viewing',
  'doc.versions.unlabelled': 'Unlabelled version',
  'doc.versions.badVersion':
    'The requested version was not found for this document, so the default version is shown.',
  'doc.notice.draft': 'This version is a draft. It is not current law.',
  'doc.notice.historical':
    'This version is repealed or superseded. It is historical text and is not current law.',
  'doc.notice.unknown':
    'The legal status of this version has not been verified. Do not treat it as current law.',
  'doc.notice.not_effective':
    'This version is recorded as in force, but it is not confirmed as current law (it may not have commenced yet, may have ended, or is not flagged as the current version).',
  'doc.notice.viewCurrent': 'View the current version',
  'doc.current.badge': 'Current law version',
  'doc.provenance.notRecorded': 'Not recorded',
  'doc.provenance.sources': 'Sources',
  'doc.provenance.primary': 'Primary authority',
  'doc.provenance.secondary': 'Secondary source',
  'doc.provenance.publisher': 'Publisher',
  'doc.provenance.accessed': 'Accessed',
  'doc.provenance.reference': 'Reference',
  'doc.provenance.gazette': 'Gazette',
  'doc.provenance.gazetteNumber': 'Gazette number',
  'doc.provenance.notice': 'Notice number',
  'doc.provenance.pages': 'Pages',
  'doc.provenance.published': 'Published',
  'doc.provenance.commenced': 'Commenced',
  'doc.provenance.effectiveFrom': 'Effective from',
  'doc.provenance.effectiveTo': 'Effective to',
  'doc.provenance.verified': 'Verified by a reviewer on',
  'doc.provenance.approved': 'Approved on',
  'doc.provenance.sha': 'Source file SHA-256',
  'doc.provenance.extraction': 'Text extraction method',
  'doc.provenance.noSources': 'No source record is available for this version.',
  'doc.clauses.title': 'Text of the document',
  'doc.clauses.toc': 'Contents',
  'doc.clauses.none': 'No reviewed clause text has been published for this version.',
  'doc.clauses.truncated':
    'Only the first 5,000 clauses are shown here. Use the official source for the complete text.',
  'doc.clauses.permalink': 'Link to this clause',
  'doc.clauses.page': 'Page {page}',
  'doc.clauses.pages': 'Pages {from}–{to}',
  'doc.clauses.loadError': 'The text of this version could not be loaded right now.',
  'doc.back': 'Back to the library',

  'category.title': 'Topic',
  'category.notFound': 'This topic does not exist.',
  'category.empty': 'No documents have been published under this topic for {municipality} yet.',

  'ask.title': 'Civic assistant',
  'ask.unavailable.title': 'The civic assistant is not available yet',
  'ask.unavailable.body':
    'The assistant will only answer from verified, approved sources, with citations, and will say so when it cannot find enough verified information. It opens only after a verified document library, human review of its answers and a security review are complete. Until then, no automated legal answers are given.',
  'ask.unavailable.alt':
    'In the meantime, use the official sources for your municipality or browse the library.',
  'ask.intro':
    'Ask a question about verified, current-law bylaws for {municipality}. Answers cite approved sources only and will abstain if verified evidence is insufficient.',
  'ask.input.label': 'Your question',
  'ask.input.placeholder':
    'For example: What are the rules for waste collection or street trading?',
  'ask.input.submit': 'Ask verified sources',
  'ask.loading': 'Searching verified sources…',
  'ask.abstained': 'Insufficient verified evidence',
  'ask.citations.title': 'Verified citations',
  'ask.translationWarning':
    'Interface and summary translation note: the authoritative text is English. Always check the cited official source.',

  'notices.title': 'Notices and public participation',
  'notices.intro':
    'Official notices and public-participation opportunities appear here only after they have been verified against their source. A deadline is shown only when it has been explicitly verified.',
  'notices.filter.label': 'Status',
  'notices.filter.all': 'All verified notices',
  'notices.status.open_for_comment': 'Open for comment',
  'notices.status.published': 'Published',
  'notices.status.closed': 'Closed',
  'notices.deadline.verified': 'Verified comment deadline: {date}',
  'notices.deadline.unverified': 'Comment deadline not yet verified — check official source',
  'notices.published': 'Published: {date}',
  'notices.sourceLink': 'Official notice source',
  'notices.loadError': 'Verified notices could not be loaded right now.',

  'services.title': 'Municipal services directory',
  'services.intro':
    'Service links and contact details appear here only after they have been verified. Third-party and community resources are labelled separately. This site cannot lodge reports with a municipality.',
  'services.notice.noReports':
    'Know Your City is an independent directory only. It cannot lodge service requests, accept payments, or issue permits.',
  'services.filter.label': 'Filter by service or category',
  'services.filter.placeholder': 'For example: water, electricity, advice',
  'services.group.official': 'Official municipal services',
  'services.group.thirdParty': 'Third-party and community resources (non-municipal)',
  'services.badge.official': 'Verified municipal channel',
  'services.badge.thirdParty': 'Third-party / community resource',
  'services.loadError': 'Verified services could not be loaded right now.',
  'section.pending': 'Verified entries will be listed here as they become available.',
  'nav.admin': 'Staff admin',

  'about.title': 'About, scope and limits',
  'about.what.title': 'What this is',
  'about.what.body':
    'Know Your City is an independent civic education service. It helps people understand municipal rules and find official sources. It starts with the City of Johannesburg and lists all eight South African metropolitan municipalities.',
  'about.not.title': 'What this is not',
  'about.not.body':
    'It is not an official service of any municipality, is not endorsed by any municipality, and does not give legal advice. It does not issue permits, determine compliance, accept payments, or lodge complaints. For legal advice consult a qualified professional.',
  'about.sources.title': 'Sources and legal status',
  'about.sources.body':
    'Legal text comes from official sources such as the Provincial Gazette and official municipal publications. A listing on a municipal webpage is treated only as a lead until a reviewer has verified publication, commencement, amendments and repeal. Draft, superseded and repealed documents are labelled and are not treated as current law.',
  'about.languages.title': 'Languages',
  'about.languages.body':
    'The interface can be switched between English, isiZulu, Sesotho, Setswana and Afrikaans. The table shows the true review status of each language. These five languages do not describe every resident’s language needs, and we plan to add more.',
  'about.languages.col.language': 'Language',
  'about.languages.col.status': 'Interface translation status',
  'about.privacy.title': 'Privacy',
  'about.privacy.body':
    'You can use this site without an account. It currently sets no cookies, runs no advertising or analytics, and does not store your questions. Your language and municipality choices are kept only in the page address. A full privacy notice will be published before public launch.',
  'about.disclaimer.title': 'Disclaimer',
  'about.disclaimer.body':
    'Information on this site is provided for general civic education and may be incomplete or out of date. Always check the official source. Nothing here is legal advice.',

  'footer.disclaimer':
    'Independent civic education service. Not an official municipal product. Not legal advice.',
  'footer.pilot': 'Pilot: City of Johannesburg. All eight metropolitan municipalities are listed.',

  'notfound.title': 'Page not found',
  'notfound.body': 'The page you asked for does not exist.',
  'notfound.home': 'Go to the home page',

  'config.title': 'Application is not configured',
  'config.body': 'The application cannot start safely. Fix the following and reload:',
  'demo.banner':
    'PUBLIC DEMONSTRATION: every document, notice and service on this site is a fictional sample for trying the interface. None of it is real law and none of it has been verified. There is no database and no assistant behind it.',
  'demo.ask.title': 'The civic assistant is switched off in this demonstration',
  'demo.ask.body':
    'The assistant needs a separately hosted, secured server and a library of verified official documents. This demonstration site is static and contains only fictional samples, so it cannot and does not answer legal questions. You can still explore the sample library.',
  'demo.admin.title': 'Staff console not available in this demonstration',
  'demo.admin.body':
    'Document ingestion and review need a real database, authentication and staff accounts. None of that exists on this static demonstration site.',
  'fixtures.banner':
    'DEVELOPMENT FIXTURE DATA: directory metadata is bundled with the app and is not read from the database.',
} as const;

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;

type PartialMessages = Partial<Record<MessageKey, string>>;

const zu: PartialMessages = {
  'nav.primary': 'Ukuzulula okuyinhloko',
  'nav.home': 'Ikhaya',
  'nav.bylaws': 'Imithetho kamasipala',
  'nav.ask': 'Buza',
  'nav.notices': 'Izaziso',
  'nav.services': 'Izinsizakalo',
  'nav.about': 'Mayelana nathi',
  'lang.label': 'Ulimi',
  'metro.label': 'Umasipala',
  'home.search.submit': 'Sesha',
  'a11y.skipToContent': 'Yeqela ku-okuqukethwe okuyinhloko',
};

const st: PartialMessages = {
  'nav.primary': 'Tsamaiso e kholo',
  'nav.home': 'Lehae',
  'nav.bylaws': 'Melao ea masepala',
  'nav.ask': 'Botsa',
  'nav.notices': 'Litsebiso',
  'nav.services': 'Litšebeletso',
  'nav.about': 'Ka ho rona',
  'lang.label': 'Puo',
  'metro.label': 'Masepala',
  'home.search.submit': 'Batla',
  'a11y.skipToContent': 'Tlola ho ea litabeng tse ka sehloohong',
};

const tn: PartialMessages = {
  'nav.primary': 'Tsamaiso e kgolo',
  'nav.home': 'Gae',
  'nav.bylaws': 'Melao ya masepala',
  'nav.ask': 'Botsa',
  'nav.notices': 'Dikitsiso',
  'nav.services': 'Ditirelo',
  'nav.about': 'Kaga rona',
  'lang.label': 'Puo',
  'metro.label': 'Masepala',
  'home.search.submit': 'Batla',
  'a11y.skipToContent': 'Tlola go ya kwa diteng tse dikgolo',
};

const af: PartialMessages = {
  'nav.primary': 'Hoofnavigasie',
  'nav.home': 'Tuis',
  'nav.bylaws': 'Verordeninge',
  'nav.ask': 'Vra',
  'nav.notices': 'Kennisgewings',
  'nav.services': 'Dienste',
  'nav.about': 'Oor ons',
  'lang.label': 'Taal',
  'metro.label': 'Munisipaliteit',
  'home.search.submit': 'Soek',
  'a11y.skipToContent': 'Slaan oor na hoofinhoud',
};

export const messagesByLanguage: Record<LanguageCode, PartialMessages> = { en, zu, st, tn, af };

export function translate(
  language: LanguageCode,
  key: MessageKey,
  params?: Record<string, string>,
): { text: string; fellBack: boolean } {
  const own = messagesByLanguage[language][key];
  const raw = own ?? en[key];
  const text = params ? raw.replace(/\{(\w+)\}/g, (m, name: string) => params[name] ?? m) : raw;
  return { text, fellBack: own === undefined };
}
