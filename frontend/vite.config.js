import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Overridable, because port 8000 is a popular place for someone else's
// dev server to already be listening.
const API_TARGET = process.env.BOLOBILL_API || 'http://127.0.0.1:8000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/ui/',
  build: {
    outDir: '../app/frontend_dist',
    emptyOutDir: true,
  },
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      '/auth': API_TARGET,
      '/bills': API_TARGET,
      '/accounts': API_TARGET,
      '/approvals': API_TARGET,
      '/recurring': API_TARGET,
      '/profile': API_TARGET,
      '/billers': API_TARGET,
      '/voice': API_TARGET,
      '/household': API_TARGET,
    },
  },
})
