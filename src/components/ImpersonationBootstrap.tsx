import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '../store';
import { applyImpersonation } from '../features/authSlice';
import {
	clearImpersonationSession,
	readImpersonationSession,
} from '../utils/impersonationSession';

/**
 * Se monta dentro de PersistGate: cuando la sesión original se rehidrató desde
 * localStorage, vuelve a aplicar la suplantación guardada en sessionStorage
 * para que el token temporal siga vigente en la misma pestaña.
 */
const ImpersonationBootstrap = () => {
	const dispatch = useDispatch<AppDispatch>();
	const { token, impersonation } = useSelector(
		(state: RootState) => state.auth,
	);

	useEffect(() => {
		if (impersonation) return;
		const saved = readImpersonationSession();
		if (!saved) return;
		if (token === saved.originalToken) {
			// Si el JWT de 1 h venció mientras la pestaña estaba cerrada,
			// rehidratamos igual el estado para que el banner ofrezca volver
			// al administrador (nunca hacemos logout ni refrescamos el token).
			const expired =
				saved.expired ||
				(!!saved.expiresAt && Date.now() >= saved.expiresAt);
			dispatch(applyImpersonation(expired ? { ...saved, expired } : saved));
		} else {
			// El localStorage ya no es la sesión original (logout u otra
			// cuenta): la suplantación guardada quedó obsoleta.
			clearImpersonationSession();
		}
	}, [dispatch, token, impersonation]);

	return null;
};

export default ImpersonationBootstrap;
