import { useEffect } from 'react';
import { FlaskConical } from 'lucide-react';

const isTestServer = import.meta.env.DEV_MODE === 'true';

const TestServerBanner = () => {
	useEffect(() => {
		if (!isTestServer) return;
		document.body.classList.add('test-server-banner');
		return () => document.body.classList.remove('test-server-banner');
	}, []);

	if (!isTestServer) return null;

	return (
		<div
			className="test-server-banner-bar fixed inset-x-0 top-0 z-[80] flex items-center justify-center gap-2 bg-amber-400 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-amber-950 shadow-sm sm:text-xs"
			role="status"
			aria-live="polite"
		>
			<FlaskConical size={14} className="shrink-0" />
			<span>Servidor de prueba</span>
		</div>
	);
};

export default TestServerBanner;