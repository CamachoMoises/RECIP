/// <reference types="vite/client" />

interface ImportMetaEnv {
	readonly DEV_MODE?: string;
	/** Debe coincidir con CLOUDINARY_SIGNATURES_FOLDER del backend. */
	readonly VITE_CLOUDINARY_SIGNATURES_FOLDER?: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
