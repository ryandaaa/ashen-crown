// Only cold destinations are generated here. The same deterministic painter
// runs in both the worker and the synchronous compatibility path.
import { landscape, landscapeLayout } from './world.js'
import { woodland, woodlandLayout } from './woods.js'

self.onmessage = ({ data: area }) => {
  try {
    const makeCanvas = () => new OffscreenCanvas(1, 1)
    const woods = area === 'woods'
    if (!woods && area !== 'village') throw new Error('Unknown terrain')
    // A slow device may take time, but advancing generation is not a hung
    // worker. Send a throttled heartbeat at painter checkpoints.
    let last = -Infinity
    const progress = () => {
      const now = performance.now()
      if (now - last >= 1000) {
        last = now
        self.postMessage({ area, progress: true })
      }
    }
    progress()
    const canvas = woods ? woodland(makeCanvas, progress) : landscape(makeCanvas, progress)
    progress()
    const layout = woods ? woodlandLayout() : landscapeLayout()
    const bitmap = canvas.transferToImageBitmap()
    self.postMessage({ area, bitmap, layout }, [bitmap])
  } catch (error) {
    self.postMessage({ area, error: String(error?.message ?? error) })
  }
}
