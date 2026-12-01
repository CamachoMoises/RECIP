/// <reference types="vite/client" />

interface ImportMetaEnv {
	readonly DEV_MODE?: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
