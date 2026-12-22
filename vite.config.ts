import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Chemins relatifs : le même build marche sur n'importe quel hébergement et dans Capacitor.
  base: './',
  plugins: [react()],
  build: { target: 'es2022', modulePreload: false },
})
