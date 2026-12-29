import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base './' makes assets resolve under any GitHub Pages repository name.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
