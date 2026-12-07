import { describe, expect, it } from 'vitest'
import { getTool } from '../lib/tools'
import { normalizedWorkflowOptions, scopeWorkflowOptions, workflowDefaults } from '../lib/workflow-config'
import type { QueueItem } from '../lib/types'

describe('recommended format is a separate, explicit image policy', () => {
  it.each(['compress', 'image-compressor', 'jpg-compressor', 'jpeg-compressor', 'png-compressor', 'webp-compressor'])('starts %s with automatic format selection and no fixed quality', slug => {
    const settings = workflowDefaults(getTool(slug)!)
    const options = scopeWorkflowOptions(getTool(slug)!, [{ inputFormat: 'png' }] as QueueItem[], 'recommended', settings)
    expect(normalizedWorkflowOptions('image-compress', 'png', options)).toEqual({ pngMode: 'recommended', outputPolicy: 'recommended' })
  })
  it('keeps a fixed source format even when the editor previously chose Recommended', () => {
    expect(normalizedWorkflowOptions('image-compress', 'png', { pngMode: 'recommended', outputPolicy: 'recommended', outputFormat: 'png' }))
      .toEqual({ pngMode: 'recommended', outputPolicy: 'original' })
    expect(normalizedWorkflowOptions('image-compress', 'png', { pngMode: 'recommended', outputPolicy: 'original' }))
      .toEqual({ pngMode: 'recommended', outputPolicy: 'original' })
  })
  it.each(['balanced', 'high-quality', 'maximum', 'target'] as const)('never inserts format candidates into %s', imageMode => {
    const result = normalizedWorkflowOptions('image-compress', 'jpeg', { imageMode, targetSize: 50000, outputPolicy: 'recommended' })
    expect(result).not.toHaveProperty('outputPolicy')
    if (imageMode === 'target') expect(result).toEqual({ imageMode: 'target', targetSize: 50000 })
  })
  it.each(['lossless', 'smart', 'maximum', 'target'] as const)('keeps explicit PNG %s independent', pngMode => {
    const result = normalizedWorkflowOptions('image-compress', 'png', { pngMode, targetSize: 50000, outputPolicy: 'recommended' })
    expect(result).not.toHaveProperty('outputPolicy')
    if (pngMode === 'target') expect(result).toEqual({ pngMode: 'target', targetSize: 50000 })
  })
  it('keeps intentional conversion distinct from automatic format selection', () => {
    expect(normalizedWorkflowOptions('image-compress', 'png', { imageMode: 'recommended', outputPolicy: 'recommended', outputFormat: 'webp' }))
      .toEqual({ imageMode: 'recommended', outputFormat: 'webp' })
  })
})
