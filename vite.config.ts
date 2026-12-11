import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 5174,
    watch: {
      ignored: ['**/*.crdownload', '**/*.zip', '**/public/**', '**/images/**'],
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
      '/tpdb-api': {
        target: 'https://api.theporndb.net',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/tpdb-api/, ''),
      },
    },
  },
})
