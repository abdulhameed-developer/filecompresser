import type { CompressionLevel, EngineKind, ProcessingOptions, QueueItem, SettingValue, ToolDefinition, WorkflowConfig } from './types'
import { optionsForQueue } from './image-settings'
import { videoMode } from './video-settings'

// The ordinary action uses adaptive quality and guarded PNG color reduction.
const DEFAULT_IMAGE_SETTINGS = { imageMode: 'recommended', pngMode: 'recommended', outputPolicy: 'recommended' } as const

export function workflowDefaults(tool: ToolDefinition): Record<string, SettingValue> {
  return {
    ...(tool.engine === 'image-compress' ? DEFAULT_IMAGE_SETTINGS : {}),
    ...(tool.engine === 'video-compress' ? { videoMode: 'recommended', videoAudio: 'preserve' } : {}),
    ...Object.fromEntries((tool.settings ?? []).map(setting => [setting.id, setting.defaultValue])),
  }
}

export function workflowEngine(tool: ToolDefinition, format?: string): EngineKind {
  if (tool.slug !== 'compress') return tool.engine
  if (format === 'pdf') return 'pdf-compress'
  if (format === 'gif') return 'gif-compress'
  if (format === 'mp4' || format === 'mov') return 'video-compress'
  if (['mp3', 'wav', 'm4a', 'flac', 'ogg'].includes(format ?? '')) return 'audio-compress'
  if (format === 'zip') return 'zip-extract'
  return 'image-compress'
}

const numberValue = (value: SettingValue | undefined) => {
  if (value === undefined || value === '') return undefined
  return typeof value === 'number' || typeof value === 'string' ? Number(value) : Number.NaN
}

/** Normalize only effects the engine actually consumes, not hidden UI controls. */
export function normalizedWorkflowOptions(engine: EngineKind, format: string | undefined, options: ProcessingOptions): ProcessingOptions {
  const level = options.level === 'maximum' ? 'maximum' : 'recommended'
  if (engine === 'image-compress') {
    const imageMode = ['recommended', 'balanced', 'high-quality', 'maximum', 'target'].includes(String(options.imageMode))
      ? options.imageMode! : level === 'maximum' ? 'maximum' : 'recommended'
    const outputFormat = ['jpeg', 'png', 'webp'].includes(String(options.outputFormat)) ? options.outputFormat : undefined
    const result: ProcessingOptions = { imageMode }
    // An explicit source format must also prevent automatic format selection.
    if (outputFormat && outputFormat !== format) result.outputFormat = outputFormat
    const pngOutput = (outputFormat ?? format) === 'png'
    if (pngOutput) {
      const pngMode = ['recommended', 'lossless', 'smart', 'maximum', 'target'].includes(String(options.pngMode)) ? options.pngMode! : 'recommended'
      delete result.imageMode
      result.pngMode = pngMode
      if (pngMode === 'target') result.targetSize = numberValue(options.targetSize)
    } else if (imageMode === 'target') result.targetSize = numberValue(options.targetSize)
    else {
      const preset = imageMode === 'high-quality' ? 0.93 : imageMode === 'maximum' ? 0.6 : 0.82
      const quality = numberValue(options.quality)
      // Leaving quality absent is essential: Recommended is chosen per input by
      // the engine, rather than being overwritten by the old fixed 82 preset.
      if (typeof quality === 'number') result.quality = Math.min(1, Math.max(0.1, quality))
      else if (imageMode !== 'recommended') result.quality = preset
    }
    const automaticMode = pngOutput ? result.pngMode === 'recommended' : imageMode === 'recommended'
    if (options.outputPolicy === 'recommended' && automaticMode && typeof result.quality !== 'number' && !outputFormat) result.outputPolicy = 'recommended'
    else if (options.outputPolicy === 'original' || outputFormat === format && options.outputPolicy === 'recommended' && automaticMode) result.outputPolicy = 'original'
    return Object.fromEntries(Object.entries(result).filter(([, value]) => value !== undefined))
  }
  if (engine === 'video-compress') {
    const mode = videoMode(options)
    return { level: mode === 'maximum' ? 'maximum' : 'recommended', videoMode: mode, videoAudio: options.videoAudio ?? 'preserve', resolution: ['1080', '720', '480'].includes(String(options.resolution)) ? options.resolution : 'original', ...(mode === 'target' ? { targetSize: numberValue(options.targetSize) } : {}) }
  }
  if (engine === 'audio-compress') return { bitrate: typeof options.bitrate === 'string' && options.bitrate ? options.bitrate : level === 'maximum' ? '96k' : '192k' }
  if (engine === 'gif-compress') return { level }
  return {}
}

export function scopeWorkflowOptions(tool: ToolDefinition, scope: QueueItem[], level: CompressionLevel, settings: Record<string, SettingValue>): ProcessingOptions {
  const options = optionsForQueue(tool, scope, { level, ...settings })
  // Generic/mixed queues do not display video transformation controls.
  if (tool.slug === 'compress') { delete options.videoMode; delete options.videoAudio }
  if (tool.slug === 'compress' && (!scope.length || scope.some(item => !['jpeg', 'png', 'webp'].includes(item.inputFormat ?? '')))) {
    for (const key of ['imageMode', 'pngMode', 'quality', 'targetSize', 'outputFormat', 'outputPolicy']) delete options[key]
    options.level = 'recommended'
    // Only the image defaults carry into mixed queues. Hidden transformations
    // and targets never apply; media keep their own recommended defaults.
    options.imageMode = DEFAULT_IMAGE_SETTINGS.imageMode
    options.pngMode = DEFAULT_IMAGE_SETTINGS.pngMode
    options.outputPolicy = DEFAULT_IMAGE_SETTINGS.outputPolicy
  }
  return options
}

export function workflowConfig(tool: ToolDefinition, item: Pick<QueueItem, 'inputFormat'>, level: CompressionLevel, settings: Record<string, SettingValue>, scopedOptions: ProcessingOptions): WorkflowConfig {
  const engine = workflowEngine(tool, item.inputFormat)
  const options = normalizedWorkflowOptions(engine, item.inputFormat, scopedOptions)
  const ordered = Object.fromEntries(Object.entries(options).sort(([a], [b]) => a.localeCompare(b)))
  return Object.freeze({
    toolSlug: tool.slug, engine, level,
    settings: Object.freeze({ ...settings }),
    options: Object.freeze(options),
    fingerprint: JSON.stringify([tool.slug, engine, ordered]),
  })
}

export function sameWorkflowSources(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index])
}
