import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import marks from './tools/marks.js'
import still from './tools/still.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), marks(), still()],
})
