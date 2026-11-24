import { PayloadAction, createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
	authState,
	credentials,
	impersonationResponse,
	impersonationSession,
} from '../types/utilities';
import { axiosPostSlice } from '../services/axios';
import type { AppDispatch, RootState } from '../store';
import {
	clearImpersonationSession,
	readImpersonationSession,
	saveImpersonationSession,
} from '../utils/impersonationSession';

const initialState: authState = {
	status: 'idle',
	token: null,
	error: null,
	user: null,
	impersonation: null,
};

/** `1h` → 3600000 ms. Si el backend cambiara el formato, no hay expiración local. */
const expiresInToMs = (expiresIn?: string | null): number | null => {
	const match = /^(\d+)\s*([mhs])$/i.exec(expiresIn?.trim() ?? '');
	if (!match) return null;
	const amount = Number(match[1]);
	const unit = match[2].toLowerCase();
	const factor = unit === 'h' ? 3_600_000 : unit === 'm' ? 60_000 : 1_000;
	return amount * factor;
};

/**
 * Llama a POST /auth/impersonate/:user_id con el token del administrador (lo
 * inyecta el interceptor). El usuario destino NO puede ser admin ni uno mismo:
 * el backend lo rechaza; la UI de todas formas oculta esos botones.
 */
export const impersonateUser = createAsyncThunk<
	impersonationSession,
	number,
	{ state: RootState; rejectValue: string }
>(
	'auth/impersonateUser',
	async (userId, { getState, rejectWithValue }) => {
		const adminToken = getState().auth.token;
		const adminUser = getState().auth.user ?? null;
		if (!adminToken) return rejectWithValue('No hay una sesión activa');

		try {
			const response = await axiosPostSlice<impersonationResponse>(
				`auth/impersonate/${userId}`,
				{},
				// Un 403 aquí es un error de validación ("No se puede suplantar
				// a un administrador"), no una sesión caída: no hay que hacer logout.
				{ skipAuthErrorHandling: true },
			);

			const lifetime = expiresInToMs(response.expires_in);
			const session: impersonationSession = {
				token: response.token,
				user: response.user,
				originalToken: adminToken,
				originalUser: adminUser,
				targetId: userId,
				adminId: response.impersonated_by ?? adminUser?.id ?? null,
				targetName:
					[response.user?.name, response.user?.last_name]
						.filter(Boolean)
						.join(' ')
						.trim() || response.email,
				expiresIn: response.expires_in,
				expiresAt: lifetime ? Date.now() + lifetime : null,
				expired: false,
			};
			saveImpersonationSession(session);
			return session;
		} catch (error: any) {
			const message =
				error.response?.data?.message ||
				(typeof error.response?.data === 'string'
					? error.response.data
					: null) ||
				'No se pudo iniciar la suplantación';
			return rejectWithValue(message);
		}
	},
);

export const loginUser = createAsyncThunk<credentials, credentials>(
	'auth/loginUser',
	async (credentials, { rejectWithValue }) => {
		try {
			const response = await axiosPostSlice('auth/', credentials);
			return response;
		} catch (error: any) {
			return rejectWithValue(error.message);
		}
	},
);

const enterImpersonation = (
	state: authState,
	session: impersonationSession,
) => {
	state.token = session.token;
	state.user = session.user;
	state.impersonation = session;
	state.status = 'succeeded';
	state.error = null;
};

const authSlice = createSlice({
	name: 'auth',
	initialState,
	reducers: {
		logout(state) {
			state.status = 'idle';
			state.token = null;
			state.error = null;
			state.user = null;
			state.impersonation = null;
		},
		setToken(state, action: PayloadAction<string>) {
			state.token = action.payload;
		},
		/** Re-aplica una suplantación guardada en sessionStorage tras una recarga. */
		applyImpersonation(state, action: PayloadAction<impersonationSession>) {
			enterImpersonation(state, action.payload);
		},
		/** Restaura la sesión original. El backend no revoca el JWT suplantado. */
		restoreSession(state, action: PayloadAction<impersonationSession>) {
			state.token = action.payload.originalToken;
			state.user = action.payload.originalUser;
			state.impersonation = null;
			state.status = 'succeeded';
			state.error = null;
		},
		/** Token viento: NO desloguea, sólo habilita la opción de volver al admin. */
		markImpersonationExpired(state) {
			if (state.impersonation) state.impersonation.expired = true;
		},
	},
	extraReducers: (builder) => {
		builder
			.addCase(loginUser.pending, (state) => {
				state.status = 'loading';
			})
			.addCase(loginUser.fulfilled, (state, action: PayloadAction<credentials>) => {
				state.status = 'succeeded';
				state.token = action.payload.token;
				state.user = action.payload.user ?? null;
				state.impersonation = null;
			})
			.addCase(loginUser.rejected, (state, action) => {
				state.status = 'failed';
				state.error = action.payload as string;
			})
			.addCase(impersonateUser.fulfilled, (state, action) => {
				enterImpersonation(state, action.payload);
			})
			.addCase(impersonateUser.rejected, (state, action) => {
				state.error = action.payload ?? 'No se pudo iniciar la suplantación';
			});
	},
});

export const {
	logout,
	setToken,
	applyImpersonation,
	restoreSession,
	markImpersonationExpired,
} = authSlice.actions;

/** Sale de la suplantación y limpia el espejo en sessionStorage. */
export const exitImpersonation =
	() =>
	(dispatch: AppDispatch, getState: () => RootState): impersonationSession | null => {
		const session = getState().auth.impersonation ?? readImpersonationSession();
		clearImpersonationSession();
		if (session) dispatch(restoreSession(session));
		return session;
	};

/** Cierre de sesión normal: también descarta cualquier suplantación vigente. */
export const logoutSession =
	() =>
	(dispatch: AppDispatch): void => {
		clearImpersonationSession();
		dispatch(logout());
	};

export default authSlice.reducer;
