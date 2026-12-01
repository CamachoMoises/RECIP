import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { EmailHistoryState, emailHistory } from '../types/utilities';
import { axiosDeleteSlice, axiosGetSlice, axiosPostSlice } from "../services/axios";

const initialState: EmailHistoryState = {
    emailList: [],
    status: 'idle',
    error: null,
};

/**
 * `error.message` de Axios solo dice "Request failed with status code 403".
 * El backend responde el motivo real en el body: `{ message }` en los
 * `400/401/403` del GET y texto plano en los `404` del DELETE.
 */
const backendErrorMessage = (error: any, fallback: string): string => {
    const data = error?.response?.data;
    return (
        (typeof data === 'string' ? data : data?.error || data?.message) ||
        error?.message ||
        fallback
    );
};

/**
 * `user_id` ausente = todos (solo admin). El backend fuerza el historial
 * propio para usuarios no admin y responde `403` si piden el de otro.
 */
export const fetchEmailHistory = createAsyncThunk<emailHistory[], { user_id?: number }>(
    'email/fetchEmailHistory',
    async ({ user_id }, { rejectWithValue }) => {
        try {
            const params: { user_id?: number } = {};
            if (user_id !== undefined) params.user_id = user_id;
            const response = await axiosGetSlice('api/email_history', params);
            return response.data || response;
        } catch (error: any) {
            return rejectWithValue(
                backendErrorMessage(error, 'Error al cargar el historial de correos'),
            );
        }
    }
);

export const createEmailHistory = createAsyncThunk<emailHistory, {
    user_id?: number;
    email: string;
    /** Nombre del destinatario; `null` en las filas históricas o envíos a mano. */
    nombre_destinatario?: string | null;
    nombre_archivo: string;
    fecha: string;
    tipo?: string;
    descripcion: string;
    modulo: string;
}>(
    'email/createEmailHistory',
    async (data, { rejectWithValue }) => {
        try {
            const payload = {
                ...data,
                tipo: data.tipo || 'correo',
            };
            // Si aún no se ejecutó la migración `nombre_destinatario` (o el
            // envío fue manual), se omite la clave para no romper el INSERT:
            // un `null` explícito obligaría a Sequelize a escribir la columna.
            if (payload.nombre_destinatario === null || payload.nombre_destinatario === undefined) {
                delete payload.nombre_destinatario;
            }
            const response = await axiosPostSlice('api/email_history', payload);
            return response;
        } catch (error: any) {
            return rejectWithValue(
                backendErrorMessage(error, 'Error al registrar el correo enviado'),
            );
        }
    }
);

export const deleteEmailHistory = createAsyncThunk<number, number>(
    'email/deleteEmailHistory',
    async (id, { rejectWithValue }) => {
        try {
            await axiosDeleteSlice(`api/email_history/${id}`);
            return id;
        } catch (error: any) {
            return rejectWithValue(
                backendErrorMessage(error, 'Error al eliminar el registro de correo'),
            );
        }
    }
);

const emailSlice = createSlice({
    name: 'emailHistory',
    initialState,
    reducers: {
        clearEmailHistory: (state) => {
            state.emailList = [];
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchEmailHistory.pending, (state) => {
                state.status = 'loading';
            })
            .addCase(fetchEmailHistory.fulfilled, (state, action: PayloadAction<emailHistory[]>) => {
                state.status = 'succeeded';
                state.emailList = Array.isArray(action.payload) ? action.payload : [];
            })
            .addCase(fetchEmailHistory.rejected, (state, action) => {
                state.status = 'failed';
                state.error = action.payload as string;
            })

            .addCase(createEmailHistory.pending, (state) => {
                state.status = 'loading';
            })
            .addCase(createEmailHistory.fulfilled, (state, action: PayloadAction<emailHistory>) => {
                state.status = 'succeeded';
                if (!Array.isArray(state.emailList)) state.emailList = [];
                state.emailList.push(action.payload);
            })
            .addCase(createEmailHistory.rejected, (state, action) => {
                state.status = 'failed';
                state.error = action.payload as string;
            })

            .addCase(deleteEmailHistory.pending, (state) => {
                state.status = 'loading';
            })
            .addCase(deleteEmailHistory.fulfilled, (state, action: PayloadAction<number>) => {
                state.status = 'succeeded';
                if (!Array.isArray(state.emailList)) state.emailList = [];
                state.emailList = state.emailList.filter(e => e.id !== action.payload);
            })
            .addCase(deleteEmailHistory.rejected, (state, action) => {
                state.status = 'failed';
                state.error = action.payload as string;
            });
    },
});

export const { clearEmailHistory } = emailSlice.actions;
export default emailSlice.reducer;
