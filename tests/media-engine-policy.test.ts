import { beforeEach, describe, expect, it, vi } from 'vitest'
import { compressVideo } from '@/lib/engines/video'
import { processAudio } from '@/lib/engines/audio'
import { compressGif } from '@/lib/engines/gif'
import { createCancelSignal } from '@/lib/types'

// These are orchestration/policy tests. Real codec output is verified separately
// by the local pinned-core harness and browser/download checks.
const state = vi.hoisted(() => ({ source: {} as object, output: {} as object, bytes: new Uint8Array(), probes: new Map<string, Uint8Array>(), probeInputs: new Map<string, string>(), inspectedOutput: false, handlers: new Set<(event: { progress: number }) => void>(), probeExit: 0, exec: vi.fn(), deleted: [] as string[] }))
vi.mock('@/lib/ffmpeg/loader', () => {
  const ffmpeg = {
    on: (_event: string, handler: (event: { progress: number }) => void) => { state.handlers.add(handler) },
    off: (_event: string, handler: (event: { progress: number }) => void) => { state.handlers.delete(handler) },
    exec: state.exec,
    ffprobe: async (args: string[]) => {
      const filename = args[args.indexOf('-o') - 1]
      const metadata = /^(vout|out|aout)_/.test(filename) ? state.output : state.source
      state.probes.set(args[args.length - 1], new TextEncoder().encode(JSON.stringify(metadata)))
      state.probeInputs.set(args[args.length - 1], filename)
      for (const handler of state.handlers) handler({ progress: 0 })
      return state.probeExit
    },
    readFile: async (name: string) => {
      if (/^(vout|out|aout)_/.test(state.probeInputs.get(name) ?? '')) state.inspectedOutput = true
      return state.probes.get(name) ?? state.bytes
    },
    deleteFile: async (name: string) => { state.deleted.push(name) },
  }
  return { getFFmpeg: async () => ffmpeg, writeInputFile: async () => {}, toBytes: (value: Uint8Array) => value, isFFmpegLoaded: () => true, terminateFFmpeg: vi.fn() }
})

function mp4(size: number, mov = false): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(size)
  bytes.set([0, 0, 0, 24, ...new TextEncoder().encode(`ftyp${mov ? 'qt  ' : 'isom'}`), 0, 0, 0, 0, ...new TextEncoder().encode('isommp42')])
  return bytes
}
function mp3(size: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(size)
  bytes.set([73, 68, 51, 3, 0, 0, 0, 0, 0, 0])
  return bytes
}
const videoInfo = (width = 320, height = 240) => ({ streams: [{ index: 0, codec_type: 'video', codec_name: 'h264', pix_fmt: 'yuv420p', width, height }, { index: 1, codec_type: 'audio', codec_name: 'aac', channels: 2, sample_rate: '44100' }], format: { duration: '2' } })
const audioInfo = (codec = 'mp3', channels = 2, duration = '2', sampleRate = 44100, bitRate = 192000) => ({ streams: [{ index: 0, codec_type: 'audio', codec_name: codec, channels, sample_rate: String(sampleRate), bit_rate: String(bitRate) }], format: { duration } })
beforeEach(() => {
  state.exec.mockReset().mockImplementation(async () => {
    for (const progress of [0, 0.7, 0.2, 1]) for (const handler of state.handlers) handler({ progress })
    return 0
  })
  state.probes.clear()
  state.probeInputs.clear()
  state.inspectedOutput = false
  state.handlers.clear()
  state.probeExit = 0
  state.deleted.length = 0
  state.source = videoInfo()
  state.output = videoInfo()
  state.bytes = mp4(100)
})

function tinyGif(): Uint8Array<ArrayBuffer> {
  return new Uint8Array([
    ...new TextEncoder().encode('GIF89a'), 1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255,
    0x21, 0xff, 11, ...new TextEncoder().encode('NETSCAPE2.0'), 3, 1, 2, 0, 0,
    0x21, 0xf9, 4, 0, 10, 0, 0, 0, 0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x44, 1, 0, 0x3b,
  ])
}

describe('media progress through inspection, encoding and validation', () => {
  it.each(['video', 'audio', 'gif'] as const)('%s progress stays nondecreasing even when codec events regress', async engine => {
    const progress: { value: number; stage?: string; inspected: boolean }[] = []
    const onProgress = (value: number, stage?: string) => { progress.push({ value, stage, inspected: state.inspectedOutput }) }
    if (engine === 'audio') {
      state.source = audioInfo(); state.output = audioInfo(); state.bytes = mp3(100)
      await processAudio(new File([mp3(1000)], 'sound.mp3'), {}, onProgress)
    } else if (engine === 'video') {
      await compressVideo(new File([mp4(1000)], 'video.mp4'), {}, onProgress)
    } else {
      const gif = tinyGif()
      state.bytes = gif
      const larger = new Uint8Array([...gif.slice(0, -1), 0x21, 0xfe, 64, ...new Array(64).fill(65), 0, 0x3b])
      await compressGif(new File([larger], 'animated.gif'), {}, onProgress)
    }
    expect(progress.every((entry, index) => !index || entry.value >= progress[index - 1].value)).toBe(true)
    expect(progress.filter(entry => entry.value === 100)).toHaveLength(1)
    expect(progress.at(-1)?.value).toBe(100)
    if (engine !== 'gif') expect(progress.at(-1)?.inspected).toBe(true)
    expect(progress.some(entry => /Finishing/.test(entry.stage ?? ''))).toBe(true)
    expect(state.handlers.size).toBe(0)
  })
  it.each(['video', 'audio', 'gif'] as const)('%s never announces completion when output validation fails', async engine => {
    const progress: number[] = []
    const onProgress = (value: number) => { progress.push(value) }
    let operation: Promise<unknown>
    if (engine === 'audio') {
      state.source = audioInfo(); state.output = audioInfo('mp3', 1); state.bytes = mp3(100)
      operation = processAudio(new File([mp3(1000)], 'sound.mp3'), {}, onProgress)
    } else if (engine === 'video') {
      state.output = videoInfo(318, 240)
      operation = compressVideo(new File([mp4(1000)], 'video.mp4'), {}, onProgress)
    } else {
      state.bytes = new Uint8Array([1, 2, 3])
      operation = compressGif(new File([tinyGif()], 'animated.gif'), {}, onProgress)
    }
    await expect(operation).rejects.toThrow()
    expect(progress).not.toContain(100)
    expect(state.handlers.size).toBe(0)
  })
})

describe('video dimension and result policy', () => {
  const recording = () => new File([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4])], 'recording.webm', { type: 'video/webm' })
  it('remuxes compatible H.264 recordings without lossy video or AAC audio re-encoding', async () => {
    state.source = { ...videoInfo(), streams: [{ ...videoInfo().streams[0], pix_fmt: 'yuv420p' }, videoInfo().streams[1]] }
    state.bytes = mp4(1000)
    const result = await compressVideo(recording(), { allowWebm: true })
    const args = state.exec.mock.calls[0][0] as string[]
    expect(args.slice(args.indexOf('-c:v'), args.indexOf('-c:v') + 2)).toEqual(['-c:v', 'copy'])
    expect(args.slice(args.indexOf('-c:a'), args.indexOf('-c:a') + 2)).toEqual(['-c:a', 'copy'])
    expect(args).not.toContain('-preset')
    expect(result.outcome).toBe('converted')
    expect(result.note).toContain('without re-encoding')
  })
  it.each(['vp8', 'vp9'])('converts %s recordings to H.264 with timestamp passthrough and a fast preset', async codec => {
    state.source = { ...videoInfo(), streams: [{ ...videoInfo().streams[0], codec_name: codec, pix_fmt: 'yuv420p' }, videoInfo().streams[1]] }
    const progress: string[] = []
    await compressVideo(recording(), { allowWebm: true }, (_pct, stage) => { if (stage) progress.push(stage) })
    const args = state.exec.mock.calls[0][0] as string[]
    expect(args).toContain('libx264')
    expect(args.slice(args.indexOf('-fps_mode'), args.indexOf('-fps_mode') + 2)).toEqual(['-fps_mode', 'passthrough'])
    expect(args).toContain('ultrafast')
    expect(progress).toContain('Converting WebM to MP4…')
    expect(progress).not.toContain('Compressing video…')
  })
  it('re-encodes non-compatible H.264 pixel formats and never enables WebM in the compressor implicitly', async () => {
    state.source = { ...videoInfo(), streams: [{ ...videoInfo().streams[0], pix_fmt: 'yuv444p' }, videoInfo().streams[1]] }
    await compressVideo(recording(), { allowWebm: true })
    expect(state.exec.mock.calls[0][0]).toContain('libx264')
    await expect(compressVideo(recording())).rejects.toThrow(/MP4 or MOV/)
  })
  it('reports an indeterminate elapsed stage when a recording has no trustworthy duration', async () => {
    state.source = { streams: [{ codec_type: 'video', codec_name: 'vp9', width: 320, height: 240, pix_fmt: 'yuv420p' }, { codec_type: 'audio', codec_name: 'opus', channels: 2 }] }
    const progress: { percent: number; stage?: string }[] = []
    const result = await compressVideo(recording(), { allowWebm: true }, (percent, stage) => { progress.push({ percent, stage }) })
    const encoding = progress.filter(item => item.stage?.includes('Converting WebM'))
    expect(encoding.length).toBeGreaterThan(0)
    expect(encoding.every(item => item.percent === 0 && /\d+s elapsed/.test(item.stage ?? ''))).toBe(true)
    expect(progress.at(-1)?.percent).toBe(100)
    expect(result.durationMs).toBeGreaterThanOrEqual(0)
    expect(result.filename).toBe('recording.mp4')
  })
  it('preserves even original dimensions without a scale filter', async () => {
    const result = await compressVideo(new File([mp4(1000)], 'video.mp4'))
    expect(result.outcome).toBe('reduced')
    expect(state.exec.mock.calls[0][0]).not.toContain('-vf')
    expect(state.exec.mock.calls[0][0]).toContain('passthrough')
    expect(result.mimeType).toBe('video/mp4')
    expect(state.deleted.some(name => name.startsWith('probe_'))).toBe(true)
  })
  it('refuses odd dimensions before encoding when Keep original was requested', async () => {
    state.source = videoInfo(321, 241)
    await expect(compressVideo(new File([mp4(1000)], 'odd.mp4'))).rejects.toThrow(/321 × 241.*even dimensions.*explicit Max resolution/)
    expect(state.exec).not.toHaveBeenCalled()
  })
  it('retains an explicit even-pixel resize even when it increases file size', async () => {
    state.source = videoInfo(321, 241)
    state.bytes = mp4(1000)
    const result = await compressVideo(new File([mp4(100)], 'odd.mp4'), { resolution: '720' })
    expect(result.outcome).toBe('resized')
    expect(result.blob.size).toBe(1000)
    expect(state.exec.mock.calls[0][0]).toContain('scale=320:240')
    expect(result.note).toMatch(/rounded down to even pixels/)
  })
  it('retains a larger explicit MOV-to-MP4 conversion with an accurate outcome', async () => {
    state.bytes = mp4(1000)
    const result = await compressVideo(new File([mp4(100, true)], 'source.mov'))
    expect(result.outcome).toBe('converted')
    expect(result.blob.size).toBe(1000)
    expect(result.filename).toMatch(/\.mp4$/)
  })
  it('returns exact original bytes/name for a non-beneficial MP4 reduction', async () => {
    state.bytes = mp4(1000)
    const original = new File([mp4(100)], 'already-efficient.mp4')
    const result = await compressVideo(original)
    expect(result.outcome).toBe('unchanged')
    expect(result.filename).toBe(original.name)
    expect(new Uint8Array(await result.blob.arrayBuffer())).toEqual(new Uint8Array(await original.arrayBuffer()))
  })
  it.each(['hevc', 'vp9'])('keeps verified H.264 output when an %s MP4 compatibility conversion grows', async codec => {
    state.source = { ...videoInfo(), streams: [{ ...videoInfo().streams[0], codec_name: codec }, videoInfo().streams[1]] }
    state.bytes = mp4(1000)
    const result = await compressVideo(new File([mp4(100)], 'source.mp4'))
    expect(result.outcome).toBe('converted')
    expect(result.blob.size).toBe(1000)
    expect(result.filename).toMatch(/\.mp4$/)
  })
  it('rejects an unexpected encoded dimension change', async () => {
    state.output = videoInfo(318, 240)
    await expect(compressVideo(new File([mp4(1000)], 'video.mp4'))).rejects.toThrow(/changed the video dimensions/)
  })
  it('selects the actual video stream rather than an attached cover image', async () => {
    state.source = { streams: [{ index: 0, codec_type: 'video', codec_name: 'mjpeg', width: 600, height: 600, disposition: { attached_pic: 1 } }, { index: 2, codec_type: 'video', codec_name: 'h264', width: 320, height: 240 }, { index: 3, codec_type: 'audio', codec_name: 'aac', channels: 2 }], format: { duration: '2' } }
    await compressVideo(new File([mp4(1000)], 'video.mp4'))
    expect(state.exec.mock.calls[0][0]).toContain('0:2')
  })
})

describe('video exact targets and preservation', () => {
  it('rejects an unexpected change to anamorphic display aspect ratio', async () => {
    state.source = { ...videoInfo(), streams: videoInfo().streams.map(stream => stream.codec_type === 'video' ? { ...stream, sample_aspect_ratio: '4:3' } : stream) }
    await expect(compressVideo(new File([mp4(1000)], 'anamorphic.mp4'))).rejects.toThrow(/display aspect ratio/)
  })
  beforeEach(() => {
    const metadata = () => ({ ...videoInfo(), streams: [{ ...videoInfo().streams[0], bit_rate: '120000' }, { ...videoInfo().streams[1], bit_rate: '64000' }] })
    state.source = metadata()
    state.output = metadata()
    state.bytes = mp4(40000)
  })
  const source = () => new File([mp4(100000)], 'owned-test.mp4', { type: 'video/mp4' })

  it('uses real two-pass bitrate control, keeps AAC, and verifies bytes before completion', async () => {
    const progress: number[] = []
    const result = await compressVideo(source(), { videoMode: 'target', targetSize: 50000 }, value => progress.push(value))
    expect(state.exec).toHaveBeenCalledTimes(2)
    const [analysis, encode] = state.exec.mock.calls.map(call => call[0] as string[])
    expect(analysis.slice(analysis.indexOf('-pass'), analysis.indexOf('-pass') + 2)).toEqual(['-pass', '1'])
    expect(analysis).toContain('-an')
    expect(encode.slice(encode.indexOf('-pass'), encode.indexOf('-pass') + 2)).toEqual(['-pass', '2'])
    expect(encode).not.toContain('-crf')
    expect(encode).toContain('-b:v')
    expect(encode.slice(encode.indexOf('-c:a'), encode.indexOf('-c:a') + 2)).toEqual(['-c:a', 'copy'])
    expect(encode[encode.indexOf('-passlogfile') + 1]).toBe(analysis[analysis.indexOf('-passlogfile') + 1])
    expect(state.exec.mock.calls.every(call => call[1] > 0 && call[1] <= 300000)).toBe(true)
    expect(result).toMatchObject({ targetBytes: 50000, outcome: 'target-met' })
    expect(result.blob.size).toBe(40000)
    expect(progress.every((value, index) => !index || value >= progress[index - 1])).toBe(true)
    expect(progress.filter(value => value === 100)).toHaveLength(1)
    expect(state.deleted.some(name => /pass_.*-0\.log$/.test(name))).toBe(true)
    expect(state.deleted.some(name => /^analysis_/.test(name))).toBe(true)
    expect(state.handlers.size).toBe(0)
  })
  it('makes at most one measured correction after an above-limit output', async () => {
    state.exec.mockImplementation(async () => {
      state.bytes = mp4(state.exec.mock.calls.length < 3 ? 51000 : 45000)
      return 0
    })
    const result = await compressVideo(source(), { videoMode: 'target', targetSize: 50000 })
    expect(state.exec).toHaveBeenCalledTimes(3)
    const rates = state.exec.mock.calls.slice(1).map(call => Number(call[0][call[0].indexOf('-b:v') + 1]))
    expect(rates[1]).toBeLessThan(rates[0])
    expect(result.blob.size).toBe(45000)
  })
  it('never turns an above-limit output into a downloadable success', async () => {
    state.bytes = mp4(55000)
    const progress: number[] = []
    await expect(compressVideo(source(), { videoMode: 'target', targetSize: 50000 }, value => progress.push(value))).rejects.toThrow(/Target not met/)
    expect(state.exec).toHaveBeenCalledTimes(3)
    expect(progress).not.toContain(100)
    expect(state.handlers.size).toBe(0)
  })
  it('retains exact original bytes when a verified compatible source already fits', async () => {
    const original = new File([mp4(1000)], 'already-small.mp4', { type: 'video/mp4' })
    const result = await compressVideo(original, { videoMode: 'target', targetSize: 50000 })
    expect(state.exec).toHaveBeenCalledTimes(1)
    expect(state.exec.mock.calls[0][0]).toEqual(expect.arrayContaining(['-xerror', 'wrapped_avframe', 'null']))
    expect(state.exec.mock.calls[0][0]).not.toContain('libx264')
    expect(result).toMatchObject({ filename: original.name, targetBytes: 50000, outcome: 'target-met' })
    expect(await result.blob.arrayBuffer()).toEqual(await original.arrayBuffer())
  })
  it('does not offer a damaged original just because its header is readable and it fits', async () => {
    state.exec.mockResolvedValue(1)
    const original = new File([mp4(1000)], 'damaged.mp4', { type: 'video/mp4' })
    const progress: number[] = []
    await expect(compressVideo(original, { videoMode: 'target', targetSize: 50000 }, value => progress.push(value))).rejects.toThrow(/decoded completely/)
    expect(progress).not.toContain(100)
    expect(state.handlers.size).toBe(0)
  })
  it('rejects an impossible audio/size budget and unknown duration before encoding', async () => {
    await expect(compressVideo(source(), { videoMode: 'target', targetSize: 1000 })).rejects.toThrow(/too little space/)
    expect(state.exec).not.toHaveBeenCalled()
    state.source = { streams: videoInfo().streams }
    await expect(compressVideo(source(), { videoMode: 'target', targetSize: 50000 })).rejects.toThrow(/duration/)
    expect(state.exec).not.toHaveBeenCalled()
  })
  it('preserves explicit audio settings and does not copy audio when compact encoding was requested', async () => {
    const result = await compressVideo(source(), { videoAudio: '48k' })
    expect(state.exec.mock.calls[0][0]).toEqual(expect.arrayContaining(['-c:a:0', 'aac', '-b:a:0', '48000']))
    expect(result.note).toContain('48 kbps per track')
  })
  it('does not let Target size bypass frame integrity checks', async () => {
    state.source = { ...videoInfo(), streams: [{ ...videoInfo().streams[0], nb_frames: '60', avg_frame_rate: '30/1' }, { ...videoInfo().streams[1], bit_rate: '64000' }] }
    state.output = { ...videoInfo(), streams: [{ ...videoInfo().streams[0], nb_frames: '59', avg_frame_rate: '30/1' }, videoInfo().streams[1]] }
    await expect(compressVideo(source(), { videoMode: 'target', targetSize: 50000 })).rejects.toThrow(/frame count/)
  })
  it('rejects a changed audio/video start offset', async () => {
    state.source = { ...videoInfo(), streams: [{ ...videoInfo().streams[0], start_time: '0' }, { ...videoInfo().streams[1], start_time: '1' }] }
    state.output = { ...videoInfo(), streams: [{ ...videoInfo().streams[0], start_time: '0' }, { ...videoInfo().streams[1], start_time: '0' }] }
    await expect(compressVideo(source())).rejects.toThrow(/start alignment/)
  })
  it('cancellation after analysis prevents the final encode and any success', async () => {
    const signal = createCancelSignal()
    state.exec.mockImplementation(async () => { signal.cancel('owned test'); return 0 })
    const progress: number[] = []
    await expect(compressVideo(source(), { videoMode: 'target', targetSize: 50000 }, value => progress.push(value), signal)).rejects.toMatchObject({ code: 'cancelled' })
    expect(state.exec).toHaveBeenCalledTimes(1)
    expect(progress).not.toContain(100)
    expect(state.handlers.size).toBe(0)
  })
})

describe('audio output integrity and conversion policy', () => {
  beforeEach(() => { state.source = audioInfo(); state.output = audioInfo(); state.bytes = mp3(100) })
  it.each([8000, 16000, 22050].flatMap(rate => [96, 128, 160, 192, 256, 320].map(bitrate => [rate, bitrate])))('honors %s Hz source at %s kbps with only the necessary MP3 sample-rate change', async (rate, bitrate) => {
    const expectedRate = Math.max(rate, bitrate > 160 ? 32000 : 16000)
    state.source = audioInfo('pcm_s16le', 2, '2', rate)
    state.output = audioInfo('mp3', 2, '2', expectedRate, bitrate * 1000)
    const wav = new Uint8Array(100)
    wav.set([...new TextEncoder().encode('RIFF'), 92, 0, 0, 0, ...new TextEncoder().encode('WAVE')])
    const result = await processAudio(new File([wav], 'low-rate.wav'), { bitrate: `${bitrate}k` })
    const args = state.exec.mock.calls[0][0] as string[]
    if (expectedRate !== rate) {
      expect(args.slice(args.indexOf('-ar'), args.indexOf('-ar') + 2)).toEqual(['-ar', String(expectedRate)])
      expect(result.note).toContain('Resampling does not restore missing detail.')
    } else {
      expect(args).not.toContain('-ar')
      expect(result.note).not.toContain('Sample rate changed')
    }
    expect(result.note).toContain(`at ${bitrate} kbps`)
  })
  it('refuses a silently clamped bitrate instead of reporting the request as the output rate', async () => {
    state.source = audioInfo('pcm_s16le', 2, '2', 22050)
    state.output = audioInfo('mp3', 2, '2', 22050, 160000)
    await expect(processAudio(new File([mp3(1000)], 'sound.mp3'), { bitrate: '320k' })).rejects.toThrow(/selected MP3 bitrate/)
  })
  it('does not claim an output bitrate that inspection could not verify', async () => {
    state.output = { streams: [{ codec_type: 'audio', codec_name: 'mp3', channels: 2, sample_rate: '44100' }], format: { duration: '2' } }
    await expect(processAudio(new File([mp3(1000)], 'sound.mp3'))).rejects.toThrow(/selected MP3 bitrate/)
  })
  it('detects a same-format MP3 from bytes rather than a misleading source suffix', async () => {
    const result = await processAudio(new File([mp3(1000)], 'misnamed.wav'))
    expect(result.outcome).toBe('reduced')
    expect(result.filename).toBe('misnamed-compressed.mp3')
  })
  it('returns original MP3 bytes/name instead of offering a larger re-encode', async () => {
    state.bytes = mp3(1000)
    const source = new File([mp3(100)], 'small.mp3')
    const result = await processAudio(source)
    expect(result.outcome).toBe('unchanged')
    expect(result.filename).toBe('small.mp3')
    expect(await result.blob.arrayBuffer()).toEqual(await source.arrayBuffer())
  })
  it('preserves a genuine WAV-to-MP3 conversion even if a tiny source grows', async () => {
    const wav = new Uint8Array(100)
    wav.set([...new TextEncoder().encode('RIFF'), 92, 0, 0, 0, ...new TextEncoder().encode('WAVE')])
    state.source = audioInfo('pcm_s16le')
    state.bytes = mp3(1000)
    const result = await processAudio(new File([wav], 'tiny.wav'))
    expect(result.outcome).toBe('converted')
    expect(result.filename).toBe('tiny.mp3')
    expect(result.blob.size).toBe(1000)
  })
  it('does not offer an output with the wrong real format', async () => {
    state.bytes = mp4(100)
    await expect(processAudio(new File([mp3(1000)], 'sound.mp3'))).rejects.toThrow(/wrong output format/)
  })
  it('refuses an output which loses audio channels', async () => {
    state.output = audioInfo('mp3', 1)
    await expect(processAudio(new File([mp3(1000)], 'stereo.mp3'))).rejects.toThrow(/stream integrity/)
  })
  it('refuses an output with a materially shortened duration', async () => {
    state.source = audioInfo('mp3', 2, '5')
    await expect(processAudio(new File([mp3(1000)], 'sound.mp3'))).rejects.toThrow(/duration changed/)
  })
  it('accepts the pinned-core -1 sentinel only with valid fresh inspection JSON', async () => {
    state.probeExit = -1
    const result = await processAudio(new File([mp3(1000)], 'sound.mp3'))
    expect(result.outcome).toBe('reduced')
  })
  it('rejects empty stream data even when the core returns the -1 sentinel', async () => {
    state.probeExit = -1
    state.source = { streams: [], format: {} }
    await expect(processAudio(new File([mp3(1000)], 'sound.mp3'))).rejects.toThrow(/no supported streams/)
    expect(state.exec).not.toHaveBeenCalled()
  })
  it('rejects a real probe error even if a JSON payload exists', async () => {
    state.probeExit = 1
    await expect(processAudio(new File([mp3(1000)], 'sound.mp3'))).rejects.toThrow(/could not be inspected/)
    expect(state.exec).not.toHaveBeenCalled()
  })
})
