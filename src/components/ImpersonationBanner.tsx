import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { LogOut, UserRound } from 'lucide-react';
import { AppDispatch, RootState } from '../store';
import {
	exitImpersonation,
	markImpersonationExpired,
} from '../features/authSlice';

/** "1h" → "1 h", "30m" → "30 min". */
const formatDuration = (expiresIn: string): string => {
	const match = /^(\d+)\s*([mhs])$/i.exec(expiresIn?.trim() ?? '');
	if (!match) return expiresIn || '1 h';
	const amount = match[1];
	const unit = match[2].toLowerCase();
	return `${amount} ${unit === 'h' ? 'h' : unit === 'm' ? 'min' : 's'}`;
};

const ImpersonationBanner = () => {
	const dispatch = useDispatch<AppDispatch>();
	const impersonation = useSelector(
		(state: RootState) => state.auth.impersonation,
	);

	// Corre el navbar para que no tape el banner (ver index.css).
	useEffect(() => {
		document.body.classList.toggle('impersonating', !!impersonation);
		return () => document.body.classList.remove('impersonating');
	}, [impersonation]);

	// El JWT temporal puede vencerse mientras la pestaña sigue abierta.
	useEffect(() => {
		if (!impersonation?.expiresAt || impersonation.expired) return;
		const check = () => {
			if (Date.now() >= (impersonation.expiresAt ?? 0)) {
				dispatch(markImpersonationExpired());
			}
		};
		check();
		const timer = window.setInterval(check, 30_000);
		return () => window.clearInterval(timer);
	}, [dispatch, impersonation?.expiresAt, impersonation?.expired]);

	if (!impersonation) return null;

	const handleExit = () => {
		dispatch(exitImpersonation());
		// Recarga completa: las pantallas filtran por user.id y tiene que
		// descartarse cualquier caché cargada con el usuario suplantado.
		window.location.assign('/dashboard');
	};

	return (
		<div className="impersonation-banner fixed inset-x-0 top-0 z-[70] flex justify-center px-2 sm:px-4">
			<div
				className={`mt-1 flex w-full max-w-3xl items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs shadow-lg sm:text-sm ${
					impersonation.expired
						? 'border-red-300 bg-red-50 text-red-800'
						: 'border-amber-300 bg-amber-50 text-amber-900'
				}`}
				role="status"
			>
				<UserRound size={16} className="shrink-0" />
				<span className="min-w-0 truncate">
					{impersonation.expired ? (
						<>
							La sesión suplantada expiró. Volvé a tu cuenta de
							administrador.
						</>
					) : (
						<>
							Estás viendo como{' '}
							<strong className="font-semibold">
								{impersonation.targetName}
							</strong>{' '}
							· {formatDuration(impersonation.expiresIn)}
						</>
					)}
				</span>
				<button
					type="button"
					onClick={handleExit}
					className={`ml-auto flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 font-medium transition-colors ${
						impersonation.expired
							? 'border-red-300 bg-white hover:bg-red-100'
							: 'border-amber-300 bg-white hover:bg-amber-100'
					}`}
				>
					<LogOut size={14} />
					<span className="hidden sm:inline">
						{impersonation.expired
							? 'Volver al administrador'
							: 'Salir de la suplantación'}
					</span>
					<span className="sm:hidden">Salir</span>
				</button>
			</div>
		</div>
	);
};

export default ImpersonationBanner;
