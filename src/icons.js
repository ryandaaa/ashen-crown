const palettes = {
  slash: ['#301428', '#c0473b'],
  guard: ['#182033', '#c38a33'],
  dash: ['#092c3e', '#0fa8aa'],
  thunder: ['#0b225b', '#318aff'],
  bolt: ['#291650', '#fb932e'],
  storm: ['#220e43', '#9855ee'],
}
export function drawIcon(canvas, name) {
  canvas.width = canvas.height = 32
  const c = canvas.getContext('2d')
  const [base, shine] = palettes[name]
  const g = c.createRadialGradient(16, 16, 1, 16, 16, 21)
  g.addColorStop(0, shine)
  g.addColorStop(1, base)
  c.fillStyle = g
  c.fillRect(0, 0, 32, 32)
  const ink = '#161326',
    gold = '#ffd36a',
    white = '#fffce7',
    ice = '#73eafa'
  const rect = (x, y, w, h, col) => {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  function path(col, thick, ...points) {
    for (let j = 2; j < points.length; j += 2) {
      let x = points[j - 2],
        y = points[j - 1],
        dx = points[j] - x,
        dy = points[j + 1] - y
      const len = Math.max(1, Math.abs(dx), Math.abs(dy))
      for (let i = 0; i <= len; i++)
        rect(Math.round(x + (dx * i) / len), Math.round(y + (dy * i) / len), thick, thick, col)
    }
  }
  for (let i = 0; i < 26; i++) rect((i * 17) % 31, (i * i * 7) % 31, 1, 1, '#fffcdc88')
  if (name === 'slash' || name === 'thunder') {
    path(ink, 5, 3, 24, 24, 3)
    path(ink, 3, 24, 4, 28, 2)
    path('#7b9ac7', 3, 10, 19, 25, 4)
    path(white, 2, 9, 19, 25, 3, 28, 2)
    path(ink, 4, 5, 14, 15, 24)
    path(gold, 2, 5, 14, 16, 25)
    path('#b76035', 2, 4, 26, 9, 21)
    rect(2, 26, 4, 4, gold)
    rect(10, 19, 3, 3, ice)
    if (name === 'thunder') {
      path(ice, 3, 4, 15, 12, 10, 10, 8, 21, 4, 12, 12, 15, 13, 7, 24)
      path(white, 1, 5, 16, 13, 11, 11, 9, 21, 5, 13, 13, 16, 14, 8, 25)
      path(ice, 2, 15, 27, 23, 21, 21, 19, 29, 11)
    } else path('#ffc87c', 1, 2, 13, 6, 7, 11, 4, 20, 2)
  }
  if (name === 'guard') {
    for (let i = 0; i < 24; i++) {
      const w = 10 - Math.max(0, Math.floor((i - 12) * 0.88)),
        y = i + 4
      rect(15 - w, y, 2 * w + 2, 1, ink)
      if (i < 2) continue
      rect(16 - w, y, 2 * w, 1, gold)
      if (w > 2 && i > 3) {
        rect(18 - w, y, w - 2, 1, '#637298')
        rect(16, y, w - 2, 1, '#253954')
      }
    }
    path(white, 2, 7, 6, 14, 4, 17, 4, 23, 6)
    rect(15, 9, 2, 13, gold)
    rect(11, 13, 10, 2, gold)
    rect(15, 13, 2, 2, white)
  }
  if (name === 'dash') {
    for (let j = 0; j < 5; j++) path(ice, 1, 1, 11 + j * 4, 18 - j, 8 + j * 4)
    rect(21, 5, 6, 5, white)
    rect(22, 10, 3, 2, ice)
    path(ice, 5, 18, 11, 13, 16)
    path(white, 3, 22, 11, 14, 18, 6, 24, 2, 25)
    path(white, 2, 20, 12, 13, 10, 7, 14)
    path(white, 2, 20, 13, 23, 16, 28, 12)
    path(white, 3, 15, 17, 20, 21, 14, 27)
  }
  if (name === 'bolt') {
    path(gold, 3, 17, 2, 8, 16, 17, 14, 10, 27, 24, 10, 16, 12, 22, 2)
    path(white, 2, 20, 2, 10, 16, 21, 13, 11, 28)
    path(gold, 1, 13, 13, 6, 14, 3, 20, 6, 18, 4, 23)
    path(gold, 1, 19, 18, 25, 16, 23, 22, 29, 18)
  }
  if (name === 'storm') {
    for (let i = 0; i < 5; i++) {
      const y = 3 + i * 5,
        w = 13 - i * 2,
        x = 16 + Math.round(Math.sin(i * 1.6) * 3)
      path('#c6a0ff', 2, x - w, y + 1, x - w + 3, y + 4, x + 3, y + 3, x + w, y, x + w - 3, y - 1)
      path(white, 1, x - w + 3, y + 5, x + 1, y + 4, x + w, y + 1)
    }
    path(ice, 1, 3, 10, 7, 17, 4, 16, 9, 25)
    path(ice, 1, 29, 8, 26, 16, 29, 14, 24, 24)
  }
}
