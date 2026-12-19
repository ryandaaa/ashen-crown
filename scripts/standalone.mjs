import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { extname, basename } from 'node:path'

const types = {
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}
const data = (path) =>
  'data:' + types[extname(path)] + ';base64,' + readFileSync('dist/' + path, 'base64')
const sprites = Object.fromEntries(
  readdirSync('dist/art')
    .filter((p) => p.endsWith('.png'))
    .map((p) => [basename(p, '.png'), data('art/' + p)]),
)
const html = readFileSync('dist/index.html', 'utf8')
  .replaceAll('/crest.svg', data('crest.svg'))
  .replace(/<link rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/, (_, href) => {
    const css = readFileSync('dist' + href, 'utf8').replace(
      /url\(\/?(assets\/[^)]+)\)/g,
      (_, font) => 'url(' + data(font) + ')',
    )
    return '<style>' + css + '</style>'
  })
  .replace(/<script type="module"[^>]+src="([^"]+)"><\/script>/, (_, src) => {
    const js = readFileSync('dist' + src, 'utf8')
    return (
      '<script type="module">globalThis.ashenSprites=' +
      JSON.stringify(sprites) +
      ';\n' +
      js +
      '</script>'
    )
  })
const credits = ['@fontsource-variable/onest', '@fontsource/pixelify-sans', 'vite']
  .map((name) =>
    readFileSync('node_modules/' + name + '/' + (name === 'vite' ? 'LICENSE.md' : 'LICENSE'), 'utf8'),
  )
  .join('\n')
writeFileSync('dist/Ashen-Crown.html', html + '\n<!--\n' + credits.replaceAll('--', '—') + '\n-->\n')
