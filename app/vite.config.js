import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: './', // Ensure relative paths for proper deployment on any subpath
  build: {
    outDir: 'dist', // Default output directory
    assetsDir: 'assets', // Ensure assets are organized
  }
})
