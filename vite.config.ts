import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { pwa } from './build/pwa.mjs'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), pwa()],
  server: {
    port: 5173,
    host: true,
    open: false,
    allowedHosts: true,
  }
})
