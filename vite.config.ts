import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// web/ is the comparison page: plain files, copied as they are to the site root.
// The route planner is the only thing built here; it is served from planner/.
// kushrishi.com/examples/route-planner is this build with BASE_PATH=/examples/route-planner/.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/frameparity/',
  publicDir: 'web',
  build: { rollupOptions: { input: 'planner/index.html' } },
  plugins: [react()],
})
