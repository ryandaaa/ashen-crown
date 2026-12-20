import { defineConfig } from 'vite'

// A game served by itch.io gets a nested asset path. The offline build is embedded separately.
export default defineConfig({ base: './' })
