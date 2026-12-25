import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import still from './tools/still.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), still()],
})
