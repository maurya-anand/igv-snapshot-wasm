import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/igv-snapshot-wasm/',
  server: { hmr: false },
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] })
  ],
})
