import { Link, type LinkProps } from 'react-router';
import { buildSearch, useAppParams } from '../lib/appParams';

type Props = Omit<LinkProps, 'to'> & { to: string; extra?: Record<string, string>; hash?: string };

/** Internal link that carries the selected municipality and language forward. */
export function AppLink({ to, extra, hash, ...rest }: Props) {
  const { metroSlug, language } = useAppParams();
  return (
    <Link to={{ pathname: to, search: buildSearch(metroSlug, language, extra), hash }} {...rest} />
  );
}
