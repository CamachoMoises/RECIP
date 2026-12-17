import { Helmet } from 'react-helmet-async';
import { buildPageTitle } from '../lib/pageTitle';

/**
 * Actualiza el `<title>` de la pestaña del navegador. Se usa desde `PageTitle`
 * (dashboard) y desde las pantallas sin PageTitle, para que al navegar dentro
 * del SPA el título cambie sin necesidad de recargar.
 */
export default function DocumentTitle({ title }: { title: string }) {
	return (
		<Helmet>
			<title>{buildPageTitle(title)}</title>
		</Helmet>
	);
}
