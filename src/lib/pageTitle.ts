/** Título base compartido por SEO (páginas públicas) y PageTitle (dashboard). */
export const SITE_NAME =
	'R.E.C.I.P. - Registro de Evaluación, Capacitación e Instrucción del Piloto';

export const buildPageTitle = (title: string) => `${title} | ${SITE_NAME}`;
