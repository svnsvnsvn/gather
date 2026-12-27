// finds the edge of the thing in a photo so the page can trace it.
// this is only for looks, the model never sees it. it guesses what the background looks like from
// the edges of the photo and keeps whatever is different. busy photos get their whole frame traced instead
const SIZE = 140

export function outlineOf(canvas) {
  const scale = SIZE / Math.max(canvas.width, canvas.height)
  const w = Math.round(canvas.width * scale)
  const h = Math.round(canvas.height * scale)
  const small = document.createElement('canvas')
  small.width = w
  small.height = h
  const ctx = small.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(canvas, 0, 0, w, h)
  const px = ctx.getImageData(0, 0, w, h).data

  const box = { width: 100, height: (100 * h) / w }
  const inset = 1.5
  const frame = `M${inset} ${inset}H${100 - inset}V${box.height - inset}H${inset}Z`

  // the four corners, blended across the photo, stand in for the background
  const corner = (cx, cy) => {
    const sum = [0, 0, 0]
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        const i = 4 * ((cy + y) * w + cx + x)
        for (let c = 0; c < 3; c++) sum[c] += px[i + c] / 100
      }
    }
    return sum
  }
  const [tl, tr, bl, br] = [corner(0, 0), corner(w - 10, 0), corner(0, h - 10), corner(w - 10, h - 10)]

  const on = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w
      const v = y / h
      const d = [0, 1, 2].map((c) => px[4 * (y * w + x) + c]
        - ((tl[c] * (1 - u) + tr[c] * u) * (1 - v) + (bl[c] * (1 - u) + br[c] * u) * v))
      // a shadow is the same color but darker, so changes in color count for more than changes in light
      const light = (d[0] + d[1] + d[2]) / 3
      const color = Math.max(...d) - Math.min(...d)
      if (Math.abs(light) * 0.5 + color > 30) on[y * w + x] = 1
    }
  }

  // keep the biggest blob
  const blob = new Int32Array(w * h)
  let best = 0
  let bestSize = 0
  let count = 0
  for (let s = 0; s < on.length; s++) {
    if (!on[s] || blob[s]) continue
    const todo = [s]
    blob[s] = ++count
    let size = 0
    while (todo.length) {
      const i = todo.pop()
      size++
      const x = i % w
      for (const n of [x > 0 && i - 1, x < w - 1 && i + 1, i - w, i + w]) {
        if (n !== false && n >= 0 && n < on.length && on[n] && !blob[n]) {
          blob[n] = count
          todo.push(n)
        }
      }
    }
    if (size > bestSize) { bestSize = size; best = count }
  }
  const share = bestSize / on.length
  let cut = 0 // how much of it runs off the edge of the photo
  for (let i = 0; i < blob.length; i++) {
    const x = i % w
    if (blob[i] === best && (x === 0 || x === w - 1 || i < w || i >= w * (h - 1))) cut++
  }
  if (share < 0.02 || share > 0.7 || cut > (w + h) * 0.3) return { ...box, path: frame }

  // walk around its edge
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && blob[y * w + x] === best
  const start = blob.indexOf(best)
  let [x, y] = [start % w, Math.floor(start / w)]
  const [sx, sy] = [x, y]
  const steps = [[1, 0], [0, 1], [-1, 0], [0, -1]]
  // which pixels sit to the left and right of the next step along the grid
  const left = [[0, -1], [0, 0], [-1, 0], [-1, -1]]
  const right = [[0, 0], [-1, 0], [-1, -1], [0, -1]]
  let dir = 0
  let points = []
  do {
    points.push([x, y])
    x += steps[dir][0]
    y += steps[dir][1]
    if (inside(x + left[dir][0], y + left[dir][1])) dir = (dir + 3) % 4
    else if (!inside(x + right[dir][0], y + right[dir][1])) dir = (dir + 1) % 4
  } while ((x !== sx || y !== sy) && points.length < 6000)

  // round off the pixel steps
  const n = points.length
  for (let pass = 0; pass < 4; pass++) {
    points = points.map((_, i) => [0, 1].map((k) => {
      let sum = 0
      for (let j = -2; j <= 2; j++) sum += points[(i + j + n) % n][k]
      return sum / 5
    }))
  }
  const path = points.filter((_, i) => i % 3 === 0)
    .map(([a, b]) => `${((100 * a) / w).toFixed(1)} ${((100 * b) / w).toFixed(1)}`)
  return { ...box, path: `M${path.join('L')}Z` }
}
