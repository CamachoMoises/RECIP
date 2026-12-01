import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react()],
    server: {
      // 5173 cae en el rango de puertos excluidos por Windows/Hyper-V
      // (5090-5189) y Node responde EACCES. 5200 está fuera de ese rango.
      port: 5200,
      strictPort: true,
    },
    optimizeDeps: {
      include: ['@react-pdf/renderer'],
    },
    define: {
      // Suppress MT v2 DOM prop warnings in development
      __SUPPRESS_MT_WARNINGS__: true,
      'import.meta.env.DEV_MODE': JSON.stringify(env.DEV_MODE ?? ''),
    },
    build: {
      commonjsOptions: {
        include: [/node_modules/],
      },
    },
  }
})