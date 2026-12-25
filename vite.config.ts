import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** Writes the service worker with the list of files to keep, so the game opens without connection. */
const offline = (): Plugin => ({
  name: 'offline',
  apply: 'build',
  closeBundle() {
    const files = readdirSync('dist', { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile() && f.name !== 'sw.js')
      .map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').replace(/^dist\//, ''))
      // Spanish only needs the latin fonts, and every browser with service workers reads woff2.
      .filter((f) => !/cyrillic|vietnamese|\.woff$/.test(f))
      .sort()
    const hash = createHash('sha256')
    const code = readFileSync('src/sw.js', 'utf8')
    for (const f of files) hash.update(f).update(readFileSync(`dist/${f}`))
    const cache = `spellkeep-${hash.update(code).digest('hex').slice(0, 12)}`
    writeFileSync('dist/sw.js', `const CACHE = ${JSON.stringify(cache)}\nconst FILES = ${JSON.stringify(files)}\n${code}`)
  },
})

export default defineConfig({ base: './', plugins: [react(), tailwindcss(), offline()] })
