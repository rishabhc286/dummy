import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The lazy 3D chunk (three, R3F, drei, gsap) is ~1.2 MB by nature; it loads after first paint.
  build: { chunkSizeWarningLimit: 1400 },
})
