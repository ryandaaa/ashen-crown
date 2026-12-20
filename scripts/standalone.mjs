import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { extname, basename, posix } from 'node:path'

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
  .replace(/(?:\.\/|\/)crest\.svg/g, data('crest.svg'))
  .replace(/<link rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/, (_, href) => {
    const relative = href.replace(/^(?:\.\/|\/)/, '')
    const css = readFileSync('dist/' + relative, 'utf8').replace(
      /url\(([^)]*\.woff2?)\)/g,
      (_, filename) => {
        const font = filename.startsWith('/') ? filename.slice(1) : posix.join(posix.dirname(relative), filename)
        return 'url(' + data(font) + ')'
      },
    )
    return '<style>' + css + '</style>'
  })
  .replace(/<script type="module"[^>]+src="([^"]+)"><\/script>/, (_, src) => {
    const js = readFileSync('dist/' + src.replace(/^(?:\.\/|\/)/, ''), 'utf8')
    return (
      '<script type="module">globalThis.ashenSprites=' +
      JSON.stringify(sprites) +
      ';\n' +
      js +
      '</script>'
    )
  })
for (const needle of ['<style>', 'globalThis.ashenSprites=', 'data:font/woff2;base64,', 'data:image/svg+xml;base64,']) {
  if (!html.includes(needle)) throw Error('Standalone build is missing ' + needle)
}
const credits = ['@fontsource-variable/onest', '@fontsource/pixelify-sans', 'vite']
  .map((name) =>
    readFileSync('node_modules/' + name + '/' + (name === 'vite' ? 'LICENSE.md' : 'LICENSE'), 'utf8'),
  )
  .join('\n')
writeFileSync('dist/Ashen-Crown.html', html + '\n<!--\n' + credits.replaceAll('--', '—') + '\n-->\n')
