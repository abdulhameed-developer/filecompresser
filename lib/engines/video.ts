import {
  getFFmpeg,
  terminateFFmpeg,
  toBytes,
  writeInputFile,
  isFFmpegLoaded,
} from '../ffmpeg/loader'
import { replaceExtension, suffixFilename, uid } from '../format'
import { assertNotCancelled } from '../validation'
import type {
  CancelSignal,
  CompressionLevel,
  ProcessedResult,
  ProgressCallback,
} from '../types'
import { ProcessingError, listenForCancellation } from '../types'
import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { detectFormat } from '../validation'
import { applyResultPolicy } from '../result-policy'
import { displayDimensions, inspectMedia, verifyMediaDuration } from './media-inspection'
import type { MediaInspection } from './media-inspection'
import { correctedVideoBitrate, parseVideoTargetBytes, VIDEO_ENCODING_LIMIT_MS, videoAudioArgs, videoAudioTracks, videoByteBudget, videoMode, videoQualityPlan, videoSettingsError } from '../video-settings'
import type { VideoAudioPolicy, VideoMode } from '../video-settings'

export interface VideoOptions {
  level?: CompressionLevel
  resolution?: 'original' | '1080' | '720' | '480'
  outputFormat?: 'mp4'
  /** WebM is accepted only by the dedicated WebM → MP4 converter. */
  allowWebm?: boolean
  videoMode?: VideoMode
  videoAudio?: VideoAudioPolicy
  targetSize?: number
}

/**
 * Subscribe to FFmpeg's progress stream.
 *
 * FFmpeg emits 0..1 against the output duration, which is exactly what a user
 * expects to see. Returns a detach function — callers must invoke it so a
 * finished job stops writing into a dead component.
 */
export function attachFfmpegProgress(
  ffmpeg: FFmpeg,
  onPercent: (pct: number) => void,
): () => void {
  let highest = 0
  const handler = ({ progress }: { progress: number }) => {
    // FFmpeg reports 0..1 against the *output* duration. Guard NaN and clamp.
    if (typeof progress !== 'number' || !Number.isFinite(progress)) return
    highest = Math.max(highest, Math.max(0, Math.min(100, Math.round(progress * 100))))
    onPercent(highest)
  }
  ffmpeg.on('progress', handler)
  return () => {
    ffmpeg.off('progress', handler)
  }
}

interface RunSpec {
  input: File
  inputName: string
  outputName: string
  level: CompressionLevel
  resolution: VideoOptions['resolution']
  inputFormat: 'mp4' | 'mov' | 'webm'
  /** Text shown in the UI while this pass runs. */
  stage: string
  /** Fraction of the 5–95% budget this pass occupies, e.g. video vs audio pass. */
  weight?: number
  outputMime: string
  outputExtension: string
  outputFilename: string
  mode: VideoMode
  audioPolicy: VideoAudioPolicy
  targetBytes?: number
}

function verifyVideoOutput(source: MediaInspection, output: MediaInspection, dimensions: { width: number; height: number }, resolution: VideoOptions['resolution']) {
  const originalVideo = source.streams.find(stream => stream.codec_type === 'video' && !stream.attachedPicture)!
  const video = output.streams.find(stream => stream.codec_type === 'video' && !stream.attachedPicture)
  if (!video || video.codec_name !== 'h264') throw new ProcessingError('The video output failed its H.264 stream check. The original file is unchanged.')
  const outputDimensions = displayDimensions(video)
  const resized = dimensions.width !== outputDimensions.width || dimensions.height !== outputDimensions.height
  if ((!resolution || resolution === 'original') && resized) throw new ProcessingError('The encoder changed the video dimensions unexpectedly. The original file is unchanged.')
  const expected = resizedDimensions(dimensions, resolution)
  if (expected.width !== outputDimensions.width || expected.height !== outputDimensions.height) throw new ProcessingError('The output dimensions did not match the requested resolution. The original file is unchanged.')
  const sourceAspect = dimensions.width / dimensions.height * (Math.abs((originalVideo.rotation ?? 0) % 180) === 90 ? 1 / (originalVideo.sampleAspectRatio ?? 1) : originalVideo.sampleAspectRatio ?? 1)
  const outputAspect = outputDimensions.width / outputDimensions.height * (Math.abs((video.rotation ?? 0) % 180) === 90 ? 1 / (video.sampleAspectRatio ?? 1) : video.sampleAspectRatio ?? 1)
  if (Math.abs(outputAspect / sourceAspect - 1) > 0.01) throw new ProcessingError('The output display aspect ratio changed unexpectedly. The original file is unchanged.')
  const beforeAudio = source.streams.filter(stream => stream.codec_type === 'audio')
  const afterAudio = output.streams.filter(stream => stream.codec_type === 'audio')
  if (beforeAudio.length !== afterAudio.length || afterAudio.some((stream, index) => stream.codec_name !== 'aac' || (beforeAudio[index].channels && beforeAudio[index].channels !== stream.channels))) throw new ProcessingError('The output audio streams did not match the original video. The original file is unchanged.')
  verifyMediaDuration(source, output)
  if (originalVideo.frameCount && video.frameCount !== originalVideo.frameCount) throw new ProcessingError('The output video frame count changed unexpectedly. No frames were intentionally removed; the original is unchanged.')
  if (originalVideo.frameCount && originalVideo.frameRate && originalVideo.frameRate <= 240 && (!video.frameRate || Math.abs(originalVideo.frameRate - video.frameRate) > Math.max(0.2, 1 / (originalVideo.duration ?? source.duration ?? 1), originalVideo.frameRate * 0.01))) throw new ProcessingError('The output frame rate changed unexpectedly. The original file is unchanged.')
  for (let index = 0; index < beforeAudio.length; index++) {
    const before = beforeAudio[index], after = afterAudio[index]
    if (before.startTime !== undefined && originalVideo.startTime !== undefined && after.startTime !== undefined && video.startTime !== undefined && Math.abs((before.startTime - originalVideo.startTime) - (after.startTime - video.startTime)) > 0.1) throw new ProcessingError('The audio/video start alignment changed unexpectedly. The original file is unchanged.')
  }
  return { video, resized }
}

async function runFfmpeg(
  ffmpeg: FFmpeg,
  spec: RunSpec,
  onProgress?: ProgressCallback,
  signal?: CancelSignal,
): Promise<ProcessedResult> {
  assertNotCancelled(signal)

  // Reserve 0–5% for loading, 95–100% for handing the result back.
  const start = 9
  const end = 95
  const weight = spec.weight ?? 1

  onProgress?.(5, 'Inspecting video streams and dimensions…')

  // We own the instance for the duration of this run, so a cancel can terminate it.
  let cancelledHere = false
  const releaseCancel = listenForCancellation(signal, () => {
    if (!cancelledHere) {
      cancelledHere = true
      void terminateFFmpeg()
    }
  })

  let elapsedTimer: ReturnType<typeof setInterval> | undefined
  const passLog = `pass_${uid()}`
  const analysisName = `analysis_${uid()}.mp4`

  try {
    await writeInputFile(ffmpeg, spec.inputName, spec.input)

    assertNotCancelled(signal)
    const source = await inspectMedia(ffmpeg, spec.inputName, signal)
    const sourceVideo = source.streams.find(stream => stream.codec_type === 'video' && !stream.attachedPicture)
    if (!sourceVideo) throw new ProcessingError('This file has no supported video stream.')
    const dimensions = displayDimensions(sourceVideo)
    if (dimensions.width * dimensions.height > 32_000_000) throw new ProcessingError('This video exceeds the 32 megapixel frame limit.')
    if (dimensions.width < 2 || dimensions.height < 2) throw new ProcessingError('This video is too small for the browser MP4 encoder. Keep the original file.')
    const compatibleVideo = sourceVideo.codec_name === 'h264' && sourceVideo.pixelFormat === 'yuv420p'
    const compatibleAudio = source.streams.filter(stream => stream.codec_type === 'audio').every(stream => stream.codec_name === 'aac')
    const compatibleOriginal = compatibleVideo && compatibleAudio
    const expected = resizedDimensions(dimensions, spec.resolution)
    if (spec.targetBytes && spec.inputFormat === 'mp4' && compatibleOriginal && spec.audioPolicy === 'preserve' && spec.input.size <= spec.targetBytes && dimensions.width === expected.width && dimensions.height === expected.height) {
      // A small file can still have a readable header and a truncated payload.
      // Decode it fully before offering an unchanged target result. The null
      // muxer/AVFrame wrapper are verified in the pinned browser core; no lossy
      // encode, resize, frame-rate change or output buffer is needed here.
      let decodedFrames = 0
      const log = ({ message }: { message: string }) => {
        if (typeof message !== 'string' || message.length > 8192) return
        const match = /^\s*frame=\s*(\d+)\s+fps=/.exec(message)
        if (match) decodedFrames = Math.max(decodedFrames, Number(match[1]))
      }
      const detach = attachFfmpegProgress(ffmpeg, percent => onProgress?.(9 + percent * 0.85, 'Checking the original video and audio…'))
      ffmpeg.on('log', log)
      try {
        onProgress?.(9, 'Checking the original video and audio…')
        const args = ['-xerror', '-stats', '-i', spec.inputName, '-map', sourceVideo.index === undefined ? '0:v:0' : `0:${sourceVideo.index}`, '-map', '0:a?', '-fps_mode', 'passthrough', '-c:v', 'wrapped_avframe', '-c:a', 'pcm_s16le', '-f', 'null', '-']
        if ((await ffmpeg.exec(args, VIDEO_ENCODING_LIMIT_MS)) !== 0) throw new ProcessingError('The original video could not be decoded completely. No target result was saved; keep the source and obtain a valid copy.', 'video-integrity')
        assertNotCancelled(signal)
        if (sourceVideo.frameCount && decodedFrames !== sourceVideo.frameCount) throw new ProcessingError('The original video payload did not match its declared frame count. No target result was saved.', 'video-integrity')
      } finally { detach(); ffmpeg.off('log', log) }
      onProgress?.(95, 'Finishing…')
      const retained = applyResultPolicy(spec.input, { blob: spec.input, filename: spec.input.name, mimeType: 'video/mp4' })
      onProgress?.(100, 'Done')
      return { ...retained, outcome: 'target-met', targetBytes: spec.targetBytes, note: 'The verified original already fits your exact maximum. Original video, audio and metadata are retained unchanged.', targetNote: 'No video or audio was re-encoded.' }
    }
    if ((!spec.resolution || spec.resolution === 'original') && (dimensions.width % 2 || dimensions.height % 2)) {
      throw new ProcessingError(`This video is ${dimensions.width} × ${dimensions.height}. The compatible H.264 MP4 encoder requires even dimensions. Choose an explicit Max resolution to resize, or keep your original file.`, 'video-dimensions')
    }
    // Chrome screen recordings can contain compatible H.264 even when their
    // container is named .webm. Changing that container does not need a lossy,
    // expensive re-encode. Restrict copying to 8-bit 4:2:0 H.264 and unchanged
    // display dimensions; every result still receives the same integrity checks.
    const copyVideo = spec.inputFormat === 'webm' && compatibleVideo && (!spec.resolution || spec.resolution === 'original')
    const copyAudio = copyVideo && compatibleAudio
    const stage = copyVideo ? 'Packaging compatible video as MP4…' : spec.stage
    const encodingStarted = performance.now()
    const deadline = encodingStarted + VIDEO_ENCODING_LIMIT_MS
    const audio = videoAudioTracks(source, spec.audioPolicy)
    const quality = videoQualityPlan(spec.mode, sourceVideo, source.duration)
    let passStart = start
    let passEnd = end
    let activeStage = stage
    const reportEncoding = (pct: number) => {
      if (signal?.cancelled) return
      // MediaRecorder files often omit duration. A percentage derived from the
      // core's negative progress sentinel would remain stuck at 9%. Show an
      // indeterminate bar and real elapsed time instead of inventing an ETA.
      if (!source.duration) onProgress?.(0, `${activeStage} ${Math.floor((performance.now() - encodingStarted) / 1000)}s elapsed.`)
      else onProgress?.(passStart + (pct / 100) * (passEnd - passStart) * weight, activeStage)
    }
    reportEncoding(0)
    if (!source.duration) elapsedTimer = setInterval(() => reportEncoding(0), 1000)

    const execute = async (outputName: string, strategy: VideoEncodeStrategy, from: number, to: number, label: string) => {
      assertNotCancelled(signal)
      passStart = from; passEnd = to; activeStage = label
      reportEncoding(0)
      const detach = attachFfmpegProgress(ffmpeg, reportEncoding)
      try {
        const remaining = Math.floor(deadline - performance.now())
        if (remaining < 1_000 || (await ffmpeg.exec(buildEncodeArgs(spec.inputName, outputName, spec.level, spec.resolution, dimensions, sourceVideo.index, strategy), remaining)) !== 0) throw new ProcessingError('Video encoding failed or exceeded the shared five-minute encoding limit. Try a shorter clip or explicitly choose a lower resolution.')
        assertNotCancelled(signal)
      } finally { detach() }
    }
    const compression = spec.inputFormat !== 'webm'
    const strategy: VideoEncodeStrategy = { copyVideo, copyAudio, conversion: !compression, ...(compression ? { quality, audioArgs: videoAudioArgs(audio) } : {}) }
    let bitrate: number | undefined
    if (spec.targetBytes) {
      bitrate = videoByteBudget(spec.targetBytes, source, sourceVideo, audio).videoBitrate
      await execute(analysisName, { ...strategy, videoBitrate: bitrate, pass: 1, passLog, analysis: true }, 9, 30, 'Analyzing video for your target size…')
      // Pass two needs the small statistics files, not the first-pass MP4.
      // Release that owned buffer before allocating the final result.
      try { await ffmpeg.deleteFile(analysisName) } catch { /* final cleanup retries */ }
    }
    let bytes: Uint8Array
    let output: MediaInspection
    let verified: ReturnType<typeof verifyVideoOutput>
    for (let attempt = 0; ; attempt++) {
      await execute(spec.outputName, { ...strategy, ...(bitrate ? { videoBitrate: bitrate, pass: 2 as const, passLog } : {}) }, spec.targetBytes ? attempt ? 88 : 30 : start, spec.targetBytes ? attempt ? 94 : 86 : end, spec.targetBytes ? attempt ? 'Refining the video byte budget…' : 'Encoding video to your target size…' : stage)
      if (spec.targetBytes) onProgress?.(attempt ? 94 : 87, 'Checking actual MP4 bytes and streams…')
      bytes = toBytes(await ffmpeg.readFile(spec.outputName))
      if (bytes.length < 12 || String.fromCharCode(...bytes.slice(4, 8)) !== 'ftyp') throw new ProcessingError('The video encoder returned an invalid MP4.')
      output = await inspectMedia(ffmpeg, spec.outputName, signal)
      verified = verifyVideoOutput(source, output, dimensions, spec.resolution)
      if (!spec.targetBytes || bytes.length <= spec.targetBytes) break
      if (attempt >= 1) throw new ProcessingError('Target not met. No verified MP4 fits your exact byte limit with these settings. Increase the limit or explicitly choose Compact audio or a lower resolution. No above-limit result was saved.', 'target-unreachable')
      bitrate = correctedVideoBitrate(bitrate!, spec.targetBytes, bytes.length, verified.video, sourceVideo.duration ?? source.duration!)
    }
    if (elapsedTimer) clearInterval(elapsedTimer)
    elapsedTimer = undefined
    onProgress?.(end, 'Finishing…')

    const candidate: ProcessedResult = {
      blob: new Blob([bytes], { type: spec.outputMime }),
      filename: spec.outputFilename,
      mimeType: spec.outputMime,
    }
    const { resized } = verified
    candidate.note = copyVideo
      ? `Converted to MP4 without re-encoding the compatible H.264 video. Original video quality and display dimensions are preserved.${copyAudio ? '' : ' Audio was encoded as AAC.'}`
      : resized
      ? 'Resized to your selected resolution and encoded as H.264/AAC MP4. Dimensions are rounded down to even pixels for compatible playback.'
      : spec.inputFormat === 'mov' ? 'Converted MOV to H.264/AAC MP4 while preserving display dimensions.' : spec.inputFormat === 'webm' ? 'Converted WebM to H.264/AAC MP4 while preserving display dimensions.' : !compatibleOriginal ? 'Converted the source codecs to compatible H.264/AAC MP4 while preserving display dimensions. A compatibility conversion can produce a larger file.' : 'Encoded as H.264/AAC MP4 while preserving display dimensions.'
    if (compression && audio.length) candidate.note += audio.every(track => track.copy) ? ' Original AAC audio was kept without re-encoding.' : spec.audioPolicy !== 'preserve' ? ` Audio was explicitly encoded at ${spec.audioPolicy === '64k' ? '64' : '48'} kbps per track.` : ' Non-AAC audio was converted to AAC.'
    if (compression) candidate.note += ' Original video frame timing is preserved.'
    if (spec.targetBytes) {
      candidate.targetBytes = spec.targetBytes
      candidate.targetNote = `Verified ${bytes.length.toLocaleString('en-US')} output bytes within your ${spec.targetBytes.toLocaleString('en-US')}-byte maximum. Target size prioritizes file size and may reduce visible detail.`
      candidate.outcome = 'target-met'
    }
    onProgress?.(100, 'Done')
    // Keeping an original only satisfies this tool's H.264/AAC promise when
    // those streams were already compatible. HEVC/VP9/4:4:4 MP4 inputs are
    // compatibility conversions even if their filename already ends in .mp4.
    return spec.targetBytes ? candidate : applyResultPolicy(spec.input, candidate, resized ? 'resize' : spec.inputFormat === 'mp4' && compatibleOriginal ? 'reduce' : 'convert')
  } catch (e) {
    if (signal?.cancelled || cancelledHere) {
      throw new ProcessingError('Processing was cancelled.', 'cancelled')
    }
    if (e instanceof ProcessingError) throw e
    throw new ProcessingError(
      'This video could not be processed. It may be corrupted, or use a codec this browser engine cannot decode.',
    )
  } finally {
    if (elapsedTimer) clearInterval(elapsedTimer)
    releaseCancel()
    // Best-effort cleanup of the virtual FS so a long session does not grow.
    if (!cancelledHere && isFFmpegLoaded()) {
      try {
        await ffmpeg.deleteFile(spec.inputName)
      } catch {
        /* entry may not exist */
      }
      try {
        await ffmpeg.deleteFile(spec.outputName)
      } catch {
        /* entry may not exist */
      }
      for (const name of [analysisName, `${passLog}-0.log`, `${passLog}-0.log.mbtree`]) {
        try { await ffmpeg.deleteFile(name) } catch { /* optional pass files */ }
      }
    }
  }
}

/**
 * H.264 + AAC in an MP4 container with `+faststart` so the result is seekable
 * on the web. `yuv420p` keeps it playable on iOS and Android browsers.
 */
export interface VideoEncodeStrategy {
  copyVideo?: boolean
  copyAudio?: boolean
  conversion?: boolean
  quality?: { crf: number; preset: string }
  audioArgs?: string[]
  videoBitrate?: number
  pass?: 1 | 2
  passLog?: string
  analysis?: boolean
}

export function buildEncodeArgs(
  inputName: string,
  outputName: string,
  level: CompressionLevel,
  resolution: VideoOptions['resolution'],
  dimensions?: { width: number; height: number },
  videoIndex?: number,
  strategy: VideoEncodeStrategy = {},
): string[] {
  const crf = String(strategy.quality?.crf ?? (strategy.conversion ? 23 : level === 'maximum' ? 34 : 30))
  // Conversion prioritizes getting a compatible file quickly. Compression
  // retains its denser presets; both paths preserve the source timestamps.
  const preset = strategy.quality?.preset ?? (strategy.conversion ? 'ultrafast' : 'fast')
  const audioBitrate = level === 'maximum' ? '96k' : '128k'
  const scale = scaleFilter(resolution, dimensions)

  const args = [
    '-y',
    // Compression is not a damaged-media repair mode. Do not hide decoder
    // errors by silently salvaging a partial stream as a successful result.
    '-xerror',
    '-i',
    inputName,
    // Skip cover art / non-video attachments some MOVs carry.
    '-map',
    videoIndex === undefined ? '0:v:0' : `0:${videoIndex}`,
  ]
  if (!strategy.analysis) args.push('-map', '0:a?')

  if (strategy.copyVideo) args.push('-c:v', 'copy')
  else {
    args.push('-c:v', 'libx264', '-preset', preset)
    if (strategy.videoBitrate) args.push('-b:v', String(strategy.videoBitrate))
    else args.push('-crf', crf)
    args.push('-pix_fmt', 'yuv420p')
    if (strategy.pass && strategy.passLog) args.push('-pass', String(strategy.pass), '-passlogfile', strategy.passLog)
  }
  // Browser screen recordings are variable-frame-rate and may advertise a
  // guessed 1000fps rate. FFmpeg's automatic CFR mode otherwise duplicates
  // thousands of frames. Pass through the real presentation timestamps.
  args.push('-fps_mode', 'passthrough')
  if (strategy.analysis) args.push('-an')
  else if (strategy.audioArgs) args.push(...strategy.audioArgs)
  else if (strategy.copyAudio) args.push('-c:a', 'copy')
  else args.push('-c:a', 'aac', '-b:a', audioBitrate)
  args.push('-movflags', '+faststart')

  if (scale) args.push('-vf', scale)

  args.push(outputName)
  return args
}

/** `scale=-2:min(H,ih)` keeps the aspect ratio and never upscales. */
function scaleFilter(resolution: VideoOptions['resolution'], dimensions?: { width: number; height: number }): string | null {
  if (!resolution || resolution === 'original') return null
  if (!dimensions) throw new ProcessingError('The original dimensions are required before resizing video.')
  const output = resizedDimensions(dimensions, resolution)
  return `scale=${output.width}:${output.height}`
}

export function resizedDimensions(dimensions: { width: number; height: number }, resolution: VideoOptions['resolution']): { width: number; height: number } {
  if (!resolution || resolution === 'original') return dimensions
  const maxHeight = resolution === '1080' ? 1080 : resolution === '480' ? 480 : 720
  const factor = Math.min(1, maxHeight / dimensions.height)
  const width = Math.floor(dimensions.width * factor / 2) * 2
  const height = Math.floor(dimensions.height * factor / 2) * 2
  if (width < 2 || height < 2) throw new ProcessingError('The selected resolution would make this video too narrow or short for a compatible MP4. Choose a higher resolution or keep the original.')
  return { width, height }
}

export async function compressVideo(
  file: File,
  options: VideoOptions = {},
  onProgress?: ProgressCallback,
  signal?: CancelSignal,
): Promise<ProcessedResult> {
  const started = performance.now()
  assertNotCancelled(signal)
  const settingsError = videoSettingsError(options)
  if (settingsError) throw new ProcessingError(settingsError, 'video-settings')
  if (options.allowWebm && videoMode(options) === 'target') throw new ProcessingError('Target size belongs to the Video Compressor. WebM to MP4 remains a compatibility conversion.', 'video-settings')
  if (file.size > 200 * 1024 * 1024) throw new ProcessingError('This video exceeds the 200 MiB input limit.')
  const inputFormat = await detectFormat(file)
  const supported = inputFormat === 'mp4' || inputFormat === 'mov' || (options.allowWebm && inputFormat === 'webm')
  if (!supported) throw new ProcessingError(options.allowWebm ? 'Choose a verified WebM video file.' : 'Choose a verified MP4 or MOV video file.')

  onProgress?.(1, 'Loading the video engine…')

  let ffmpeg: FFmpeg
  try {
    ffmpeg = await getFFmpeg()
  } catch (e) {
    throw e instanceof ProcessingError
      ? e
      : new ProcessingError('The video engine could not start in this browser.')
  }

  assertNotCancelled(signal)

  const stamp = uid()
  const inputName = `in_${stamp}${guessExt(file.name)}`
  const outputName = `out_${stamp}.mp4`
  const level = options.level ?? 'recommended'

  const result = await runFfmpeg(
    ffmpeg,
    {
      input: file,
      inputName,
      outputName,
      level,
      resolution: options.resolution,
      inputFormat,
      stage: inputFormat === 'webm' ? 'Converting WebM to MP4…' : 'Compressing video…',
      outputMime: 'video/mp4',
      outputExtension: 'mp4',
      outputFilename: inputFormat === 'webm' ? replaceExtension(file.name, 'mp4') : replaceExtension(suffixFilename(file.name, '-compressed'), 'mp4'),
      mode: videoMode(options),
      audioPolicy: options.videoAudio ?? 'preserve',
      targetBytes: videoMode(options) === 'target' ? parseVideoTargetBytes(options.targetSize) : undefined,
    },
    onProgress,
    signal,
  )
  return { ...result, durationMs: Math.round(performance.now() - started) }
}

function guessExt(name: string): string {
  const i = name.lastIndexOf('.')
  const ext = i >= 0 ? name.slice(i).toLowerCase() : ''
  const safe = /^\.[a-z0-9]{2,5}$/.test(ext) ? ext : ''
  return safe || '.mp4'
}
