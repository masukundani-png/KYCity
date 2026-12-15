import { AppLink } from '../components/AppLink';
import { PageHeading } from '../components/ui/PageHeading';
import { primaryButtonClass } from '../components/ui/buttons';
import { T, useI18n } from '../i18n/I18nProvider';
import { LANGUAGES } from '../i18n/languages';
import { usePageTitle } from '../lib/usePageTitle';

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="max-w-prose">
      <h2 id={id} className="text-2xl font-bold text-slate-900">
        {title}
      </h2>
      <div className="mt-2 space-y-3 text-slate-800">{children}</div>
    </section>
  );
}

export function AboutPage() {
  const { t } = useI18n();
  usePageTitle(t('about.title'));
  return (
    <div className="space-y-10">
      <PageHeading>
        <T k="about.title" />
      </PageHeading>
      <Section id="about-what" title={<T k="about.what.title" />}>
        <p>
          <T k="about.what.body" />
        </p>
      </Section>
      <Section id="about-not" title={<T k="about.not.title" />}>
        <p>
          <T k="about.not.body" />
        </p>
      </Section>
      <Section id="about-sources" title={<T k="about.sources.title" />}>
        <p>
          <T k="about.sources.body" />
        </p>
      </Section>
      <Section id="about-lang" title={<T k="about.languages.title" />}>
        <p>
          <T k="about.languages.body" />
        </p>
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">
            <T k="about.languages.title" />
          </caption>
          <thead>
            <tr className="border-b border-slate-400">
              <th scope="col" className="py-2 pr-4">
                <T k="about.languages.col.language" />
              </th>
              <th scope="col" className="py-2">
                <T k="about.languages.col.status" />
              </th>
            </tr>
          </thead>
          <tbody>
            {LANGUAGES.map((l) => (
              <tr key={l.code} className="border-b border-slate-200">
                <th scope="row" className="py-2 pr-4 font-medium" lang={l.code}>
                  {l.nativeName}
                </th>
                <td className="py-2">
                  <T k={`lang.status.${l.uiStatus}` as const} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
      <Section id="about-privacy" title={<T k="about.privacy.title" />}>
        <p>
          <T k="about.privacy.body" />
        </p>
      </Section>
      <Section id="about-disclaimer" title={<T k="about.disclaimer.title" />}>
        <p>
          <T k="about.disclaimer.body" />
        </p>
      </Section>
    </div>
  );
}

export function NotFoundPage() {
  const { t } = useI18n();
  usePageTitle(t('notfound.title'));
  return (
    <div className="max-w-prose">
      <PageHeading intro={<T k="notfound.body" />}>
        <T k="notfound.title" />
      </PageHeading>
      <AppLink to="/" className={primaryButtonClass}>
        <T k="notfound.home" />
      </AppLink>
    </div>
  );
}
