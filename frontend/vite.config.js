import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const API_TARGET = 'http://127.0.0.1:8000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/ui/',
  build: {
    outDir: '../app/frontend_dist',
    emptyOutDir: true,
  },
  server: {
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
