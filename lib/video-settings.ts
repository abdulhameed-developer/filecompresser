import type { CompressionLevel } from './types'
import { ProcessingError } from './types'
import type { MediaInspection, MediaStream } from './engines/media-inspection'

export type VideoMode = 'recommended' | 'maximum' | 'target'
export type VideoAudioPolicy = 'preserve' | '64k' | '48k'
export const MAX_VIDEO_TARGET_BYTES = 200_000_000
export const MIN_VIDEO_BITRATE = 24_000
export const VIDEO_ENCODING_LIMIT_MS = 300_000

export function videoMode(options: { videoMode?: unknown; level?: CompressionLevel }): VideoMode {
  return options.videoMode === 'target' || options.videoMode === 'maximum' || options.videoMode === 'recommended'
    ? options.videoMode : options.level === 'maximum' ? 'maximum' : 'recommended'
}

export function parseVideoTargetBytes(value: unknown): number | undefined {
  if (value === undefined || value === '') return undefined
  const bytes = typeof value === 'number' || typeof value === 'string' ? Number(value) : Number.NaN
  return Number.isSafeInteger(bytes) && bytes >= 1 && bytes <= MAX_VIDEO_TARGET_BYTES ? bytes : undefined
}

export function videoSettingsError(options: { videoMode?: unknown; videoAudio?: unknown; targetSize?: unknown; level?: CompressionLevel }): string | null {
  if (options.videoMode !== undefined && !['recommended', 'maximum', 'target'].includes(String(options.videoMode))) return 'Choose Recommended, Strong compression or Target size for this video.'
  if (options.videoAudio !== undefined && !['preserve', '64k', '48k'].includes(String(options.videoAudio))) return 'Choose Keep original AAC audio, Compact 64 kbps or Compact 48 kbps.'
  if (videoMode(options) === 'target' && !parseVideoTargetBytes(options.targetSize)) return 'Choose a video target or enter 1 to 200,000,000 whole bytes. Target inputs use 1 KB = 1,000 bytes.'
  return null
}

export interface VideoAudioTrack {
  copy: boolean
  bitrate?: number
  duration?: number
  sampleRate: number
}

/** Copy compatible AAC instead of inflating/re-encoding a lower-bitrate source.
 * Other source codecs still need an explicitly described AAC conversion. */
export function videoAudioTracks(source: MediaInspection, policy: VideoAudioPolicy): VideoAudioTrack[] {
  return source.streams.filter(stream => stream.codec_type === 'audio').map(stream => {
    const copy = policy === 'preserve' && stream.codec_name === 'aac'
    const fallback = (stream.channels ?? 2) > 2 ? 256_000 : stream.channels === 1 ? 64_000 : 128_000
    const bitrate = copy ? stream.bit_rate : policy === 'preserve'
      ? Math.max(32_000, Math.min(fallback, stream.bit_rate ?? fallback)) : policy === '64k' ? 64_000 : 48_000
    return { copy, bitrate, duration: stream.duration ?? source.duration, sampleRate: stream.sample_rate ?? 48_000 }
  })
}

export function videoAudioArgs(tracks: VideoAudioTrack[]): string[] {
  if (!tracks.length) return ['-an']
  if (tracks.every(track => track.copy)) return ['-c:a', 'copy']
  return tracks.flatMap((track, index) => track.copy
    ? [`-c:a:${index}`, 'copy']
    : [`-c:a:${index}`, 'aac', `-b:a:${index}`, String(Math.floor(track.bitrate!))])
}

/** Work estimate, not a semantic image classifier or an input-quality score.
 * Expensive sources use a faster preset with a less aggressive CRF. */
export function videoQualityPlan(mode: VideoMode, video: MediaStream, duration?: number): { crf: number; preset: 'fast' | 'veryfast' | 'medium' } {
  const expensive = (video.width ?? 0) * (video.height ?? 0) * Math.min(120, video.frameRate ?? 30) * (duration ?? 60) > 1_000_000_000
  return { preset: expensive ? 'veryfast' : mode === 'target' ? 'medium' : 'fast', crf: (mode === 'maximum' ? 34 : 30) - (expensive ? 2 : 0) }
}

export interface VideoByteBudget { videoBitrate: number; audioBytes: number; reserveBytes: number }

/** Budget all mapped audio tracks and MP4 sample tables, then verify actual
 * output bytes. Estimated bitrate alone is never a target-success condition. */
export function videoByteBudget(targetBytes: number, source: MediaInspection, video: MediaStream, audio: VideoAudioTrack[]): VideoByteBudget {
  const duration = video.duration ?? source.duration
  if (!duration || !Number.isFinite(duration)) throw new ProcessingError('The video duration could not be verified. Exact Target size needs a known duration. Use Recommended or a different source.', 'video-target-duration')
  let audioBytes = 0
  let audioPackets = 0
  for (const track of audio) {
    if (!track.bitrate || !track.duration) throw new ProcessingError('The original audio bitrate could not be verified for Target size. Select an explicit Compact audio setting or use Recommended.', 'video-target-audio')
    audioBytes += Math.ceil(track.bitrate * track.duration / 8)
    audioPackets += Math.ceil(track.duration * track.sampleRate / 1024)
  }
  const frames = video.frameCount ?? Math.ceil(duration * Math.min(240, video.frameRate ?? 60))
  const reserveBytes = Math.ceil(4096 + frames * 12 + audioPackets * 8 + Math.max(4096, targetBytes * 0.025))
  const videoBitrate = Math.floor((targetBytes - audioBytes - reserveBytes) * 8 / duration)
  if (!Number.isSafeInteger(videoBitrate) || videoBitrate < MIN_VIDEO_BITRATE) throw new ProcessingError('This target leaves too little space for the video, its audio and MP4 overhead. Increase the target, choose Compact audio or explicitly select a lower resolution. Audio and frames were not silently removed.', 'target-unreachable')
  return { videoBitrate, audioBytes, reserveBytes }
}

/** One bounded correction after a measured overshoot; never loops on quality. */
export function correctedVideoBitrate(previous: number, target: number, outputBytes: number, video: MediaStream, duration: number): number {
  const measuredVideo = video.bit_rate ? video.bit_rate * (video.duration ?? duration) / 8 : undefined
  const fixedBytes = measuredVideo ? Math.max(0, outputBytes - measuredVideo) : outputBytes * 0.25
  const room = target - fixedBytes - Math.max(4096, target * 0.02)
  const ratio = measuredVideo ? room / measuredVideo : target / outputBytes * 0.9
  const next = Math.floor(previous * Math.min(0.97, ratio))
  if (!Number.isFinite(next) || next < MIN_VIDEO_BITRATE) throw new ProcessingError('No verified video fits this target with the selected dimensions and audio. Increase the limit or explicitly change those settings. No above-limit result was saved.', 'target-unreachable')
  return next
}
