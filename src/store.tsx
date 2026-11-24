import { configureStore } from '@reduxjs/toolkit';
import { createTransform, persistReducer, persistStore, FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER } from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import authSlice from './features/authSlice.ts';
import assessmentSlice from './features/assessmentSlice.ts';
import counterReducer from './features/counter/counterSlice';
import userReducer from './features/userSlice';
import courseSlice from './features/courseSlice';
import subjectSlice from './features/subjectSlice';
import testSlice from './features/testSlice';
import themeReducer from './features/themeSlice';
import attendanceSlice from './features/attendanceSlice';
import courseGroupReducer from './features/courseGroupSlice';
import emailReducer from './features/emailSlice';
import testReportReducer from './features/testReportSlice';
import instructorReducer from './features/instructorSlice';

/**
 * auth es el único slice persistido (localStorage). Durante una suplantación
 * Redux contiene el token del usuario destino, pero en disco debe seguir
 * guardando la sesión original del administrador: así cerrar el navegador o
 * recargar nunca deja al usuario atrapado con el JWT temporal de 1 h.
 */
const keepOriginalAuthSession = createTransform<any, any>(
	(state, key, fullState) => {
		const impersonation = fullState?.impersonation;
		if (!impersonation) return state;
		if (key === 'token') return impersonation.originalToken;
		if (key === 'user') return impersonation.originalUser;
		// El estado de suplantación se guarda aparte en sessionStorage.
		if (key === 'impersonation') return undefined;
		return state;
	},
	(state) => state,
);

const persistConfig = {
	key: 'root',
	storage,
	transforms: [keepOriginalAuthSession],
};

const persistedReducer = persistReducer(persistConfig, authSlice);

const store = configureStore({
	reducer: {
		auth: persistedReducer,
		counter: counterReducer,
		assessment: assessmentSlice,
		users: userReducer,
		courses: courseSlice,
		subjects: subjectSlice,
		tests: testSlice,
		theme: themeReducer,
		attendance: attendanceSlice,
		courseGroups: courseGroupReducer,
		emailHistory: emailReducer,
		testReports: testReportReducer,
		instructor: instructorReducer,
	},
	middleware: (getDefaultMiddleware) =>
		getDefaultMiddleware({
			serializableCheck: {
				ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
			},
		}),
});

const persistor = persistStore(store);
export { store, persistor };

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;