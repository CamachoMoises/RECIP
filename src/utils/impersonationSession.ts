import { impersonationSession } from '../types/utilities';

/**
 * La suplantación vive en sessionStorage: sobrevive a recargas de la misma
 * pestaña (donde hay que re-aplicar el token al estado de Redux) pero muere al
 * cerrar el navegador. El localStorage sigue guardando SIEMPRE la sesión
 * original del administrador (ver el transform en `store.tsx`).
 */
const STORAGE_KEY = 'recip:impersonation:v1';

export const saveImpersonationSession = (
	session: impersonationSession,
): void => {
	try {
		sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
	} catch {
		// sessionStorage puede estar bloqueado (modo privado); la suplantación
		// sigue funcionando mientras la pestaña esté abierta.
	}
};

export const readImpersonationSession = (): impersonationSession | null => {
	try {
		const raw = sessionStorage.getItem(STORAGE_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as impersonationSession;
		if (!parsed?.token || !parsed?.originalToken || !parsed?.user) {
			clearImpersonationSession();
			return null;
		}
		return parsed;
	} catch {
		clearImpersonationSession();
		return null;
	}
};

export const clearImpersonationSession = (): void => {
	try {
		sessionStorage.removeItem(STORAGE_KEY);
	} catch {
		// ignorar almacenamiento no disponible
	}
};
