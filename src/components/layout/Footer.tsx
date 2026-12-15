import { T } from '../../i18n/I18nProvider';
import { AppLink } from '../AppLink';

export function Footer() {
  return (
    <footer className="bg-navy-900 mt-16 text-slate-200">
      <div className="mx-auto max-w-6xl space-y-2 px-4 py-8 text-sm sm:px-6">
        <p className="font-semibold text-white">
          <T k="footer.disclaimer" />
        </p>
        <p>
          <T k="footer.pilot" />
        </p>
        <p className="flex flex-wrap gap-4">
          <AppLink to="/about" className="underline underline-offset-4">
            <T k="nav.about" />
          </AppLink>
          <AppLink to="/admin" className="underline underline-offset-4">
            <T k="nav.admin" />
          </AppLink>
        </p>
      </div>
    </footer>
  );
}
