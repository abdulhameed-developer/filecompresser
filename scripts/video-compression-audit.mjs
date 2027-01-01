/** Same shipped-WASM video engine, independent native decode/quality checks.
 * Run after prepare-static-assets: node scripts/video-compression-audit.mjs
 * Optional owned local input: VIDEO_QA_SAMPLE=/absolute/input.mp4
 * VIDEO_QA_FILTER filters case names; VIDEO_QA_OUTPUT defaults to .qa-results.
 * No media/network upload, browser certification or competitor-quality claim.
 * Requires native ffmpeg/ffprobe (or FFMPEG_PATH / FFPROBE_PATH).
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const root = process.cwd()
const output = path.resolve(process.env.VIDEO_QA_OUTPUT || '.qa-results/video-compression')
const fixtures = path.join(output, 'fixtures')
fs.mkdirSync(fixtures, { recursive: true })
const native = process.env.FFMPEG_PATH || 'ffmpeg'
const probe = process.env.FFPROBE_PATH || 'ffprobe'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const nativeVersion = execFileSync(native, ['-version'], { encoding: 'utf8', maxBuffer: 2_000_000 }).split('\n')[0]
const nativeRun = args => execFileSync(native, ['-hide_banner', '-nostats', '-v', 'error', '-y', ...args], { timeout: 180000, maxBuffer: 32_000_000 })
const generate = (name, args) => { const file = path.join(fixtures, name); nativeRun([...args, file]); return file }
const videoInput = (size, fps, seconds) => ['-f', 'lavfi', '-i', `testsrc2=size=${size}:rate=${fps}`, '-t', String(seconds)]
const h264 = ['-c:v', 'libx264', '-threads', '1', '-preset', 'ultrafast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
const short = generate('short.mp4', [...videoInput('320x240', 12, 2), ...h264])
const motion = generate('motion-audio.mp4', ['-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=24', '-f', 'lavfi', '-i', 'sine=frequency=730:sample_rate=48000', '-t', '6', ...h264, '-c:a', 'aac', '-b:a', '96k'])
const long = generate('long-silent.mp4', [...videoInput('160x120', 10, 90), ...h264])
const optimized = generate('already-optimized.mp4', [...videoInput('320x240', 8, 4), '-c:v', 'libx264', '-threads', '1', '-preset', 'medium', '-crf', '42', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'])
const rotated = generate('rotated.mp4', ['-i', short, '-c', 'copy', '-metadata:s:v:0', 'rotate=90'])
const anamorphic = generate('anamorphic.mp4', [...videoInput('320x240', 12, 2), '-vf', 'setsar=4/3', ...h264])
const offset = generate('audio-offset.mp4', ['-i', motion, '-itsoffset', '0.2', '-i', motion, '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy'])
const odd = generate('odd.mp4', ['-f', 'lavfi', '-i', 'testsrc=size=321x481:rate=8', '-t', '1', '-c:v', 'libx264', '-threads', '1', '-preset', 'ultrafast', '-pix_fmt', 'yuv444p'])
const multi = generate('two-audio-tracks.mp4', ['-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=12', '-f', 'lavfi', '-i', 'sine=frequency=300:sample_rate=48000', '-f', 'lavfi', '-i', 'sine=frequency=900:sample_rate=48000', '-t', '2', '-map', '0:v:0', '-map', '1:a:0', '-map', '2:a:0', ...h264, '-c:a', 'aac', '-b:a', '64k'])
const webm = generate('vp9.webm', [...videoInput('320x240', 12, 1.5), '-c:v', 'libvpx-vp9', '-threads', '1', '-deadline', 'realtime', '-cpu-used', '8'])
const compatible = generate('compatible.webm', ['-i', short, '-c', 'copy', '-f', 'matroska', '-live', '1'])
const truncated = path.join(fixtures, 'truncated.mp4')
const originalShort = fs.readFileSync(short)
fs.writeFileSync(truncated, originalShort.subarray(0, Math.floor(originalShort.length * 0.6)))
const oversized = path.join(fixtures, 'oversized.mp4')
const fd = fs.openSync(oversized, 'w'); fs.writeSync(fd, originalShort.subarray(0, 24)); fs.ftruncateSync(fd, 200 * 1024 * 1024 + 1); fs.closeSync(fd)

const asset = path.join(root, 'public/ffmpeg-core')
const manifest = JSON.parse(fs.readFileSync(path.join(asset, 'wasm-manifest.json')))
const wasm = Buffer.concat(manifest.chunks.map(chunk => fs.readFileSync(path.join(asset, chunk.file))))
assert.equal(hash(wasm), manifest.sha256)
globalThis.self = { location: { href: pathToFileURL(path.join(asset, 'ffmpeg-core.js')).href } }
const createCore = (await import('data:text/javascript;base64,' + fs.readFileSync(path.join(asset, 'ffmpeg-core.js')).toString('base64'))).default
const started = performance.now()
const core = await createCore({ wasmBinary: wasm })
const initializationMs = performance.now() - started
const progressHandlers = new Set(), logHandlers = new Set()
let logs = [], alive = true
core.setLogger(event => { logs.push(event); if (logs.length > 500) logs.shift(); for (const handler of logHandlers) handler(event) })
core.setProgress(event => { for (const handler of progressHandlers) handler(event) })
const writtenInputs = []
globalThis.__videoAudit = {
  get alive() { return alive }, terminate: () => { alive = false },
  write: async (name, file) => { const bytes = new Uint8Array(await file.arrayBuffer()); writtenInputs.push({ bytes: bytes.length, sha256: hash(bytes) }); core.FS.writeFile(name, bytes) },
  adapter: {
    on: (type, handler) => (type === 'log' ? logHandlers : progressHandlers).add(handler),
    off: (type, handler) => (type === 'log' ? logHandlers : progressHandlers).delete(handler),
    exec: async (args, timeout) => { core.setTimeout(timeout); try { return core.exec(...args) } finally { core.reset() } },
    ffprobe: async (args, timeout) => { core.setTimeout(timeout); try { return core.ffprobe(...args) } finally { core.reset() } },
    readFile: async name => core.FS.readFile(name), deleteFile: async name => core.FS.unlink(name),
  },
}
const bundle = path.join(output, 'production-video-engine.mjs')
await build({ stdin: { contents: "export {compressVideo} from './lib/engines/video'", resolveDir: root }, bundle: true, platform: 'node', format: 'esm', outfile: bundle,
  plugins: [{ name: 'same-core-transport-only', setup(builder) { builder.onLoad({ filter: /lib\/ffmpeg\/loader\.ts$/ }, () => ({ loader: 'js', contents: 'const a=globalThis.__videoAudit;export const getFFmpeg=async()=>a.adapter;export const terminateFFmpeg=async()=>a.terminate();export const isFFmpegLoaded=()=>a.alive;export const toBytes=v=>v;export const writeInputFile=async(_f,n,f)=>a.write(n,f);' })) } }],
})
const { compressVideo } = await import(pathToFileURL(bundle).href)
const nativeProbe = file => JSON.parse(execFileSync(probe, ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', file], { timeout: 180000, maxBuffer: 2_000_000 }))
const videoStream = info => info.streams.find(stream => stream.codec_type === 'video' && !stream.disposition?.attached_pic)
const decodedDuration = info => {
  const video = videoStream(info)
  const [numerator, denominator] = String(video.avg_frame_rate).split('/').map(Number)
  const duration = Number(video.duration ?? info.format.duration ?? Number(video.nb_read_frames) * denominator / numerator)
  assert(Number.isFinite(duration) && duration > 0, 'Independent decode must establish a duration')
  return duration
}
const pcmBytes = (file, index) => nativeRun(['-i', file, '-map', `0:a:${index}`, '-f', 's16le', '-c:a', 'pcm_s16le', '-'])
const audioPackets = (file, index) => JSON.parse(execFileSync(probe, ['-v', 'error', '-select_streams', `a:${index}`, '-show_packets', '-show_entries', 'packet=pts_time,dts_time,data_hash', '-show_data_hash', 'sha256', '-of', 'json', file], { timeout: 180000, maxBuffer: 4_000_000 })).packets.map(packet => ({ pts: packet.pts_time, dts: packet.dts_time, sha256: packet.data_hash, initialSkipSamples: (packet.side_data_list ?? []).reduce((sum, side) => sum + (side.skip_samples ?? 0), 0) }))
function qualityMetrics(test, filename, width, height) {
  if (hash(fs.readFileSync(test.file)) === hash(fs.readFileSync(filename))) return { method: 'Identical verified original bytes', ssim: 1, minimumFrameSsim: 1, psnrDb: 'infinite' }
  const ssimStats = `quality-${test.name}.ssim.log`, psnrStats = `quality-${test.name}.psnr.log`
  const filter = `[0:v]scale=${width}:${height},format=yuv420p,setsar=1,setpts=PTS-STARTPTS,split[r1][r2];[1:v]format=yuv420p,setsar=1,setpts=PTS-STARTPTS[t];[t][r1]ssim=shortest=1:stats_file=${ssimStats}[s];[s][r2]psnr=shortest=1:stats_file=${psnrStats}[out]`
  const quality = execFileSync(native, ['-hide_banner', '-nostats', '-threads', '1', '-i', test.file, '-threads', '1', '-i', filename, '-filter_complex_threads', '1', '-filter_complex', filter, '-map', '[out]', '-an', '-f', 'null', '-'], { cwd: output, timeout: 180000, maxBuffer: 2_000_000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  // execFileSync's return is stdout; metrics are in the independently written
  // per-frame files, so there is no reliance on an encoder's claimed score.
  void quality
  const ssim = fs.readFileSync(path.join(output, ssimStats), 'utf8').trim().split('\n').map(line => Number(/All:([0-9.]+)/.exec(line)?.[1]))
  assert(ssim.length > 0 && ssim.every(Number.isFinite))
  const psnr = fs.readFileSync(path.join(output, psnrStats), 'utf8').trim().split('\n').map(line => /mse_avg:([0-9.]+)/.exec(line)?.[1]).map(Number)
  assert(psnr.length > 0 && psnr.every(Number.isFinite))
  const mse = psnr.reduce((sum, value) => sum + value, 0) / psnr.length
  return { method: test.options?.resolution ? 'Independent native SSIM/PSNR; reference resized to the explicitly selected output geometry' : 'Independent native SSIM/PSNR at unchanged dimensions', ssim: ssim.reduce((sum, value) => sum + value, 0) / ssim.length, minimumFrameSsim: Math.min(...ssim), psnrDb: mse === 0 ? 'infinite' : 10 * Math.log10(255 * 255 / mse), framesMeasured: ssim.length }
}
const cases = [
  { name: 'short-default', file: short },
  { name: 'motion-audio-default', file: motion },
  { name: 'motion-audio-strong', file: motion, options: { videoMode: 'maximum' } },
  { name: 'motion-audio-target', file: motion, options: { videoMode: 'target', targetSize: 500000 } },
  { name: 'long-silent-default', file: long },
  { name: 'long-silent-target', file: long, options: { videoMode: 'target', targetSize: 500000 } },
  { name: 'already-optimized-default', file: optimized, expectOriginal: true },
  { name: 'already-fits-target', file: optimized, options: { videoMode: 'target', targetSize: 500000 }, expectOriginal: true },
  { name: 'rotated-default', file: rotated },
  { name: 'anamorphic-default', file: anamorphic },
  { name: 'audio-offset-default', file: offset },
  { name: 'odd-original-refused', file: odd, error: /even dimensions/ },
  { name: 'odd-explicit-cap', file: odd, options: { resolution: '480' }, expectedDimensions: [320, 480] },
  { name: 'two-audio-default', file: multi },
  { name: 'two-audio-target', file: multi, options: { videoMode: 'target', targetSize: 100000 } },
  { name: 'explicit-compact-audio', file: motion, options: { videoAudio: '64k' } },
  { name: 'vp9-conversion', file: webm, options: { allowWebm: true } },
  { name: 'compatible-remux', file: compatible, options: { allowWebm: true } },
  { name: 'truncated-original-refused', file: truncated, options: { videoMode: 'target', targetSize: 500000 }, error: /decoded completely|frame count|invalid|inspected|corrupt|supported/i },
  { name: 'truncated-default-refused', file: truncated, error: /encoding failed|frame count|invalid|inspected|corrupt|supported/i },
  { name: 'recovery-after-rejected-input', file: short },
]
if (process.env.VIDEO_QA_SAMPLE) {
  const sample = path.resolve(process.env.VIDEO_QA_SAMPLE)
  const stat = fs.lstatSync(sample); assert(stat.isFile() && !stat.isSymbolicLink() && stat.size <= 200 * 1024 * 1024)
  cases.push({ name: 'owner-sample-default', file: sample }, { name: 'owner-sample-target', file: sample, options: { videoMode: 'target', targetSize: 500000 } }, { name: 'owner-sample-explicit-720-target', file: sample, options: { videoMode: 'target', targetSize: 500000, resolution: '720' }, expectedDimensions: [404, 720] })
}
const selected = process.env.VIDEO_QA_FILTER ? cases.filter(test => test.name.includes(process.env.VIDEO_QA_FILTER)) : cases
assert(selected.length > 0)
const results = []
function assertEngineClean() {
  assert.equal(progressHandlers.size + logHandlers.size, 0, 'No callback may leak into the next job')
  assert.deepEqual(core.FS.readdir('/').filter(name => /^(in|out|analysis|pass|probe)_/.test(name)), [], 'Owned input, output, probe and pass buffers must be released')
}
for (const test of selected) {
  logs = []
  const progress = []
  try {
    const inputBytes = fs.readFileSync(test.file)
    const file = new File([inputBytes], test.name + (test.options?.allowWebm ? '.webm' : '.mp4'), { type: test.options?.allowWebm ? 'video/webm' : 'video/mp4' })
    const operation = compressVideo(file, test.options, (percent, stage) => progress.push({ percent, stage }))
    if (test.error) { await assert.rejects(operation, test.error); assertEngineClean(); results.push({ name: test.name, passed: true, expectedRejection: String(test.error) }); console.log('PASS', test.name, '(expected rejection)'); continue }
    const result = await operation
    const bytes = Buffer.from(await result.blob.arrayBuffer())
    const filename = path.join(output, test.name + '.mp4')
    fs.writeFileSync(filename, bytes)
    const input = nativeProbe(test.file), after = nativeProbe(filename)
    const beforeVideo = videoStream(input), afterVideo = videoStream(after)
    assert.equal(afterVideo.codec_name, 'h264')
    assert.equal(Number(afterVideo.nb_read_frames), Number(beforeVideo.nb_read_frames))
    assert(Math.abs(decodedDuration(input) - decodedDuration(after)) <= Math.max(0.25, decodedDuration(input) * 0.01))
    const beforeAudio = input.streams.filter(stream => stream.codec_type === 'audio'), afterAudio = after.streams.filter(stream => stream.codec_type === 'audio')
    assert.equal(afterAudio.length, beforeAudio.length)
    const audio = beforeAudio.map((stream, index) => {
      assert.equal(afterAudio[index].codec_name, 'aac'); assert.equal(afterAudio[index].channels, stream.channels)
      const comparePcm = (!test.options?.videoAudio || test.options.videoAudio === 'preserve') && stream.codec_name === 'aac'
      let identicalPcm, tailPaddingDifferenceMs
      if (comparePcm) {
        const originalPcm = pcmBytes(test.file, index), resultPcm = pcmBytes(filename, index)
        identicalPcm = originalPcm.equals(resultPcm)
        // MP4 muxer versions can trim the final HE-AAC frame differently.
        // Accept only identical packets/timestamps, an identical decoded
        // common prefix, and at most one AAC frame of end padding. Never
        // tolerate a changed start, re-encoded packets or missing content.
        if (!identicalPcm) {
          assert.deepEqual(audioPackets(filename, index), audioPackets(test.file, index), 'Copied AAC packets and presentation timestamps must be identical')
          const shared = Math.min(originalPcm.length, resultPcm.length)
          assert(originalPcm.subarray(0, shared).equals(resultPcm.subarray(0, shared)), 'Copied AAC must preserve all shared decoded samples')
          assert(resultPcm.length >= originalPcm.length && resultPcm.length - originalPcm.length <= 2048 * stream.channels * 2, 'Only bounded extra end padding is accepted; never truncate the source audio')
          tailPaddingDifferenceMs = (resultPcm.length - originalPcm.length) / (2 * stream.channels * Number(stream.sample_rate)) * 1000
        }
      }
      const oldOffset = Number(stream.start_time ?? 0) - Number(beforeVideo.start_time ?? 0)
      const newOffset = Number(afterAudio[index].start_time ?? 0) - Number(afterVideo.start_time ?? 0)
      assert(Math.abs(oldOffset - newOffset) <= 0.1, 'Audio/video start alignment must be preserved')
      return { channels: stream.channels, outputBitrate: afterAudio[index].bit_rate, identicalDecodedPcm: identicalPcm, tailPaddingDifferenceMs }
    })
    nativeRun(['-xerror', '-threads', '1', '-i', filename, '-map', '0:v:0', '-map', '0:a?', '-f', 'null', '-'])
    assert.equal(writtenInputs.at(-1).sha256, hash(inputBytes), 'Worker input bytes must equal the original')
    if (test.expectOriginal) assert.equal(hash(bytes), hash(inputBytes), 'Retained original bytes must be identical')
    if (test.options?.targetSize) assert(bytes.length <= test.options.targetSize, 'Never accept above-limit bytes')
    assert(progress.at(-1)?.percent === 100 && progress.filter(value => value.percent === 100).length === 1)
    assertEngineClean()
    const expectedRotation = Math.abs(Number(beforeVideo.side_data_list?.find(item => item.rotation !== undefined)?.rotation ?? 0) % 180) === 90
    if (!test.options?.resolution) assert.deepEqual([afterVideo.width, afterVideo.height], expectedRotation ? [beforeVideo.height, beforeVideo.width] : [beforeVideo.width, beforeVideo.height])
    if (test.expectedDimensions) assert.deepEqual([afterVideo.width, afterVideo.height], test.expectedDimensions)
    const aspectRatio = stream => {
      const [x, y] = String(stream.sample_aspect_ratio || '1:1').split(':').map(Number)
      const ratio = stream.width / stream.height * (x > 0 && y > 0 ? x / y : 1)
      return Math.abs(Number(stream.side_data_list?.find(item => item.rotation !== undefined)?.rotation ?? 0) % 180) === 90 ? 1 / ratio : ratio
    }
    assert(Math.abs(aspectRatio(afterVideo) / aspectRatio(beforeVideo) - 1) <= 0.01, 'Display aspect ratio must be preserved')
    const quality = qualityMetrics(test, filename, afterVideo.width, afterVideo.height)
    if (!test.options?.videoMode && !test.options?.allowWebm && !test.options?.resolution) assert(quality.ssim >= 0.94 && quality.minimumFrameSsim >= 0.85, 'Recommended corpus quality floor: mean SSIM >=0.94, every frame >=0.85')
    results.push({ name: test.name, passed: true, options: test.options ?? {}, sourceBytes: inputBytes.length, sourceSha256: hash(inputBytes), outputBytes: bytes.length, outputSha256: hash(bytes), reductionPercent: (inputBytes.length - bytes.length) / inputBytes.length * 100, durationMs: result.durationMs, output: { width: afterVideo.width, height: afterVideo.height, fps: afterVideo.avg_frame_rate, frames: afterVideo.nb_read_frames, duration: after.format.duration, aspect: afterVideo.display_aspect_ratio }, audio, quality, note: result.note, targetBytes: result.targetBytes, outcome: result.outcome })
    console.log('PASS', test.name, inputBytes.length, '→', bytes.length, 'bytes')
  } catch (error) { results.push({ name: test.name, passed: false, error: error.stack, logs }); console.error('FAIL', test.name, error.message); process.exitCode = 1 }
  finally { fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify({ recordedAt: new Date().toISOString(), method: 'Production engine + exact shipped WASM, direct Node transport; independent native decoding. Not browser/UI or hardware certification.', nativeVersion, nodeVersion: process.version, wasmSha256: manifest.sha256, engineBundleSha256: hash(fs.readFileSync(bundle)), initializationMs, oversizedFixture: { path: oversized, bytes: fs.statSync(oversized).size }, results }, null, 2) + '\n') }
}
