// The terrain base is a complete grid of opaque, non-overlapping color tiles.
// Write it as pixels once instead of issuing hundreds of thousands of tiny
// Canvas2D calls. Translucent details and paths are still drawn by Canvas2D.
export function opaqueTiles(context, width, height) {
  const image = context.createImageData(width, height)
  const pixels = image?.data && new Uint32Array(image.data.buffer)
  const colors = new Map()
  const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1
  return {
    tile(x, y, size, color) {
      // Also support the minimal no-pixel canvas used by collision-only tests.
      if (!pixels) {
        context.fillStyle = color
        context.fillRect(x - width / 2, y - height / 2, size, size)
        return
      }
      let packed = colors.get(color)
      if (packed === undefined) {
        const rgb = Number.parseInt(color.slice(1), 16)
        const r = rgb >> 16, g = (rgb >> 8) & 255, b = rgb & 255
        packed = littleEndian ? (255 << 24) | (b << 16) | (g << 8) | r
          : (r << 24) | (g << 16) | (b << 8) | 255
        colors.set(color, packed)
      }
      for (let row = y; row < Math.min(height, y + size); row++) {
        const start = row * width
        pixels.fill(packed, start + x, start + Math.min(width, x + size))
      }
    },
    finish() {
      if (pixels) context.putImageData(image, 0, 0)
    },
  }
}
