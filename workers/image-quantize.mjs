/**
 * Palette reduction for opaque photographic PNGs (for example AI-generated art).
 *
 * 1. Xiaolin Wu's variance-minimizing color quantizer (Graphics Gems II, 1991)
 *    builds an initial palette from a 32-level RGB histogram.
 * 2. A few k-means passes over sampled pixels move each palette entry to the
 *    mean of the colors it represents.
 * 3. Pixels are mapped with serpentine Floyd–Steinberg error diffusion so smooth
 *    gradients stay smooth instead of breaking into visible bands.
 *
 * Pure JavaScript, no new dependency. Alpha is copied unchanged; callers use it
 * only for opaque images so the result can be stored as an indexed PNG.
 */
import { ImagePipelineError } from './image-metadata.mjs'

const SIDE = 33 // 32 histogram levels per channel plus the zero border Wu's moments need
const index3 = (r, g, b) => (r * SIDE + g) * SIDE + b

function buildMoments(data, cancelled) {
  const size = SIDE * SIDE * SIDE
  const wt = new Float64Array(size), mr = new Float64Array(size), mg = new Float64Array(size), mb = new Float64Array(size), m2 = new Float64Array(size)
  for (let i = 0; i < data.length; i += 4) {
    if ((i & 0x3ffff) === 0 && cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
    const r = data[i], g = data[i + 1], b = data[i + 2]
    const at = index3((r >> 3) + 1, (g >> 3) + 1, (b >> 3) + 1)
    wt[at]++; mr[at] += r; mg[at] += g; mb[at] += b; m2[at] += r * r + g * g + b * b
  }
  // Cumulative moments so any box sum is eight lookups.
  for (let r = 1; r < SIDE; r++) {
    const area = new Float64Array(SIDE * 5), line = new Float64Array(5)
    for (let g = 1; g < SIDE; g++) {
      line.fill(0)
      for (let b = 1; b < SIDE; b++) {
        const at = index3(r, g, b)
        line[0] += wt[at]; line[1] += mr[at]; line[2] += mg[at]; line[3] += mb[at]; line[4] += m2[at]
        const a = b * 5
        area[a] += line[0]; area[a + 1] += line[1]; area[a + 2] += line[2]; area[a + 3] += line[3]; area[a + 4] += line[4]
        const prev = index3(r - 1, g, b)
        wt[at] = wt[prev] + area[a]; mr[at] = mr[prev] + area[a + 1]; mg[at] = mg[prev] + area[a + 2]; mb[at] = mb[prev] + area[a + 3]; m2[at] = m2[prev] + area[a + 4]
      }
    }
  }
  return { wt, mr, mg, mb, m2 }
}

const volume = (box, m) =>
  m[index3(box.r1, box.g1, box.b1)] - m[index3(box.r1, box.g1, box.b0)] - m[index3(box.r1, box.g0, box.b1)] + m[index3(box.r1, box.g0, box.b0)]
  - m[index3(box.r0, box.g1, box.b1)] + m[index3(box.r0, box.g1, box.b0)] + m[index3(box.r0, box.g0, box.b1)] - m[index3(box.r0, box.g0, box.b0)]

function bottom(box, axis, m) {
  if (axis === 0) return -m[index3(box.r0, box.g1, box.b1)] + m[index3(box.r0, box.g1, box.b0)] + m[index3(box.r0, box.g0, box.b1)] - m[index3(box.r0, box.g0, box.b0)]
  if (axis === 1) return -m[index3(box.r1, box.g0, box.b1)] + m[index3(box.r1, box.g0, box.b0)] + m[index3(box.r0, box.g0, box.b1)] - m[index3(box.r0, box.g0, box.b0)]
  return -m[index3(box.r1, box.g1, box.b0)] + m[index3(box.r1, box.g0, box.b0)] + m[index3(box.r0, box.g1, box.b0)] - m[index3(box.r0, box.g0, box.b0)]
}

function top(box, axis, position, m) {
  if (axis === 0) return m[index3(position, box.g1, box.b1)] - m[index3(position, box.g1, box.b0)] - m[index3(position, box.g0, box.b1)] + m[index3(position, box.g0, box.b0)]
  if (axis === 1) return m[index3(box.r1, position, box.b1)] - m[index3(box.r1, position, box.b0)] - m[index3(box.r0, position, box.b1)] + m[index3(box.r0, position, box.b0)]
  return m[index3(box.r1, box.g1, position)] - m[index3(box.r1, box.g0, position)] - m[index3(box.r0, box.g1, position)] + m[index3(box.r0, box.g0, position)]
}

function variance(box, M) {
  const dr = volume(box, M.mr), dg = volume(box, M.mg), db = volume(box, M.mb), w = volume(box, M.wt)
  return w ? volume(box, M.m2) - (dr * dr + dg * dg + db * db) / w : 0
}

function maximize(box, axis, first, last, whole, M) {
  const baseR = bottom(box, axis, M.mr), baseG = bottom(box, axis, M.mg), baseB = bottom(box, axis, M.mb), baseW = bottom(box, axis, M.wt)
  let best = 0, cut = -1
  for (let i = first; i < last; i++) {
    let r = baseR + top(box, axis, i, M.mr), g = baseG + top(box, axis, i, M.mg), b = baseB + top(box, axis, i, M.mb), w = baseW + top(box, axis, i, M.wt)
    if (w === 0) continue
    let score = (r * r + g * g + b * b) / w
    r = whole.r - r; g = whole.g - g; b = whole.b - b; w = whole.w - w
    if (w === 0) continue
    score += (r * r + g * g + b * b) / w
    if (score > best) { best = score; cut = i }
  }
  return { best, cut }
}

function split(one, two, M) {
  const whole = { r: volume(one, M.mr), g: volume(one, M.mg), b: volume(one, M.mb), w: volume(one, M.wt) }
  const red = maximize(one, 0, one.r0 + 1, one.r1, whole, M)
  const green = maximize(one, 1, one.g0 + 1, one.g1, whole, M)
  const blue = maximize(one, 2, one.b0 + 1, one.b1, whole, M)
  let axis
  if (red.best >= green.best && red.best >= blue.best) { if (red.cut < 0) return false; axis = 0 }
  else if (green.best >= red.best && green.best >= blue.best) axis = 1
  else axis = 2
  Object.assign(two, { r1: one.r1, g1: one.g1, b1: one.b1 })
  if (axis === 0) { two.r0 = one.r1 = red.cut; two.g0 = one.g0; two.b0 = one.b0 }
  else if (axis === 1) { two.g0 = one.g1 = green.cut; two.r0 = one.r0; two.b0 = one.b0 }
  else { two.b0 = one.b1 = blue.cut; two.r0 = one.r0; two.g0 = one.g0 }
  return true
}

/** Initial palette (flat RGB triples) from Wu's quantizer. */
export function wuPalette(data, colorLimit, cancelled = () => false) {
  const M = buildMoments(data, cancelled)
  const boxes = [{ r0: 0, g0: 0, b0: 0, r1: 32, g1: 32, b1: 32 }]
  const scores = [variance(boxes[0], M)]
  while (boxes.length < colorLimit) {
    let next = 0
    for (let i = 1; i < boxes.length; i++) if (scores[i] > scores[next]) next = i
    if (scores[next] <= 0) break
    const added = {}
    if (!split(boxes[next], added, M)) { scores[next] = 0; continue }
    boxes.push(added)
    const volumeOf = b => (b.r1 - b.r0) * (b.g1 - b.g0) * (b.b1 - b.b0)
    scores[next] = volumeOf(boxes[next]) > 1 ? variance(boxes[next], M) : 0
    scores.push(volumeOf(added) > 1 ? variance(added, M) : 0)
  }
  const palette = []
  for (const box of boxes) {
    const w = volume(box, M.wt)
    if (w > 0) palette.push(Math.round(volume(box, M.mr) / w), Math.round(volume(box, M.mg) / w), Math.round(volume(box, M.mb) / w))
  }
  return Uint8Array.from(palette)
}

/** Nearest palette entry with a 6-bit-per-channel memo of earlier answers. */
function nearestFinder(palette) {
  const count = palette.length / 3
  const memo = new Int16Array(1 << 18).fill(-1)
  return (r, g, b) => {
    const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2)
    const cached = memo[key]
    if (cached >= 0) return cached
    let best = 0, bestDistance = Infinity
    for (let i = 0, p = 0; i < count; i++, p += 3) {
      const dr = r - palette[p], dg = g - palette[p + 1], db = b - palette[p + 2]
      const distance = 3 * dr * dr + 4 * dg * dg + 2 * db * db
      if (distance < bestDistance) { bestDistance = distance; best = i }
    }
    memo[key] = best
    return best
  }
}

/** Move palette entries to the mean of the pixels they represent. */
export function refinePalette(data, palette, passes = 3, cancelled = () => false) {
  const count = palette.length / 3
  const pixels = data.length / 4
  const stride = Math.max(1, Math.floor(pixels / 250_000)) * 4
  let current = Float64Array.from(palette)
  for (let pass = 0; pass < passes; pass++) {
    if (cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
    const rounded = Uint8Array.from(current, value => Math.max(0, Math.min(255, Math.round(value))))
    const nearest = nearestFinder(rounded)
    const sums = new Float64Array(count * 4)
    for (let i = 0; i < data.length; i += stride) {
      const at = nearest(data[i], data[i + 1], data[i + 2]) * 4
      sums[at] += data[i]; sums[at + 1] += data[i + 1]; sums[at + 2] += data[i + 2]; sums[at + 3]++
    }
    const next = new Float64Array(current)
    for (let c = 0; c < count; c++) if (sums[c * 4 + 3]) for (let k = 0; k < 3; k++) next[c * 3 + k] = sums[c * 4 + k] / sums[c * 4 + 3]
    current = next
  }
  return Uint8Array.from(current, value => Math.max(0, Math.min(255, Math.round(value))))
}

/**
 * Serpentine Floyd–Steinberg mapping. `strength` scales the diffused error;
 * accumulated error is clamped so a long run of one color cannot streak.
 */
/**
 * Per-pixel dither strength: full in smooth areas, where banding would be
 * visible, and reduced on edges and texture, where the eye does not notice the
 * small color error but the extra noise would cost bytes (the same idea as
 * pngquant's dithering map). Local contrast is the luma range of a 3×3 window.
 */
export function ditherMap(data, width, height) {
  const luma = new Uint8Array(width * height)
  for (let p = 0, i = 0; p < luma.length; p++, i += 4) luma[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8
  const map = new Float32Array(width * height)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let low = 255, high = 0
    for (let dy = -1; dy <= 1; dy++) {
      const yy = Math.min(height - 1, Math.max(0, y + dy))
      for (let dx = -1; dx <= 1; dx++) {
        const value = luma[yy * width + Math.min(width - 1, Math.max(0, x + dx))]
        if (value < low) low = value
        if (value > high) high = value
      }
    }
    const range = high - low
    map[y * width + x] = range <= 6 ? 1 : range >= 40 ? 0.3 : 1 - 0.7 * (range - 6) / 34
  }
  return map
}

export function ditherToPalette(data, width, height, palette, { strength = 0.85, adaptive = true, cancelled = () => false } = {}) {
  const out = new Uint8Array(data.length)
  const nearest = nearestFinder(palette)
  const map = adaptive ? ditherMap(data, width, height) : null
  let current = new Float32Array((width + 2) * 3), next = new Float32Array((width + 2) * 3)
  const LIMIT = 40
  for (let y = 0; y < height; y++) {
    if ((y & 31) === 0 && cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
    const reverse = y & 1
    for (let step = 0; step < width; step++) {
      const x = reverse ? width - 1 - step : step
      const i = (y * width + x) * 4, e = (x + 1) * 3
      const r = Math.max(0, Math.min(255, data[i] + Math.max(-LIMIT, Math.min(LIMIT, current[e]))))
      const g = Math.max(0, Math.min(255, data[i + 1] + Math.max(-LIMIT, Math.min(LIMIT, current[e + 1]))))
      const b = Math.max(0, Math.min(255, data[i + 2] + Math.max(-LIMIT, Math.min(LIMIT, current[e + 2]))))
      const p = nearest(r | 0, g | 0, b | 0) * 3
      out[i] = palette[p]; out[i + 1] = palette[p + 1]; out[i + 2] = palette[p + 2]; out[i + 3] = data[i + 3]
      const local = map ? strength * map[y * width + x] : strength
      const errors = [(r - palette[p]) * local, (g - palette[p + 1]) * local, (b - palette[p + 2]) * local]
      const ahead = reverse ? e - 3 : e + 3, behind = reverse ? e + 3 : e - 3
      for (let k = 0; k < 3; k++) {
        const error = errors[k]
        current[ahead + k] += error * 7 / 16
        next[behind + k] += error * 3 / 16
        next[e + k] += error * 5 / 16
        next[ahead + k] += error / 16
      }
    }
    const swap = current; current = next; next = swap; next.fill(0)
  }
  return out
}

/** Full pipeline: palette, refinement and dithered mapping of an RGBA buffer. */
export function quantizeDithered(data, width, height, colorLimit, { strength = 0.85, cancelled = () => false } = {}) {
  const palette = refinePalette(data, wuPalette(data, colorLimit, cancelled), 3, cancelled)
  return ditherToPalette(data, width, height, palette, { strength, cancelled })
}

/**
 * Perceived difference for dithered output: compare 3×3 box-averaged RGB so
 * fine dither noise (which the eye averages too) is not scored as an error,
 * while banding, color shifts and lost detail still are. Returns PSNR in dB.
 */
export function smoothedRgbPsnr(original, actual, width, height) {
  let error = 0, samples = 0
  const sum = (buffer, x, y, channel) => {
    let total = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) total += buffer[((y + dy) * width + (x + dx)) * 4 + channel]
    return total / 9
  }
  for (let y = 1; y < height - 1; y += 2) for (let x = 1; x < width - 1; x += 2) {
    for (let channel = 0; channel < 3; channel++) {
      const difference = sum(original, x, y, channel) - sum(actual, x, y, channel)
      error += difference * difference; samples++
    }
  }
  const mse = samples ? error / samples : 0
  return mse === 0 ? Infinity : 10 * Math.log10(255 * 255 / mse)
}
