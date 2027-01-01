import { describe, expect, it } from 'vitest'
import { correctedVideoBitrate, MAX_VIDEO_TARGET_BYTES, parseVideoTargetBytes, videoAudioArgs, videoAudioTracks, videoByteBudget, videoMode, videoQualityPlan, videoSettingsError } from '@/lib/video-settings'
import type { MediaInspection } from '@/lib/engines/media-inspection'

const video = { codec_type: 'video' as const, codec_name: 'h264', width: 720, height: 1280, frameRate: 30, frameCount: 660, duration: 22 }
const source: MediaInspection = { duration: 22.12, streams: [video, { codec_type: 'audio', codec_name: 'aac', bit_rate: 74_000, channels: 2, sample_rate: 48_000, duration: 22.12 }] }

describe('video modes and strict byte settings', () => {
  it('retains legacy strong requests while separating target size from quality modes', () => {
    expect(videoMode({})).toBe('recommended')
    expect(videoMode({ level: 'maximum' })).toBe('maximum')
    expect(videoMode({ videoMode: 'target', level: 'maximum' })).toBe('target')
    expect(videoSettingsError({ videoMode: 'target' })).toMatch(/target/i)
    expect(videoSettingsError({ videoMode: 'target', targetSize: 500_000 })).toBeNull()
    expect(videoSettingsError({ videoMode: 'recommended', targetSize: Number.NaN })).toBeNull()
  })
  it.each([0, -1, 0.5, Number.NaN, Infinity, MAX_VIDEO_TARGET_BYTES + 1, 'unknown'])('rejects an invalid exact byte limit %s', value => {
    expect(parseVideoTargetBytes(value)).toBeUndefined()
    expect(videoSettingsError({ videoMode: 'target', targetSize: value })).toMatch(/whole bytes/)
  })
  it('accepts whole decimal bytes without expanding the requested limit', () => {
    expect(parseVideoTargetBytes('500000')).toBe(500000)
    expect(parseVideoTargetBytes(MAX_VIDEO_TARGET_BYTES)).toBe(MAX_VIDEO_TARGET_BYTES)
    expect(videoSettingsError({ videoAudio: 'mute' })).toMatch(/audio/i)
    expect(videoSettingsError({ videoMode: 'unrecognized' })).toMatch(/Choose/)
  })
})

describe('input-aware video/audio plans', () => {
  it('copies lower-bitrate compatible AAC rather than expanding it to 128kbps', () => {
    const audio = videoAudioTracks(source, 'preserve')
    expect(audio[0]).toMatchObject({ copy: true, bitrate: 74000 })
    expect(videoAudioArgs(audio)).toEqual(['-c:a', 'copy'])
    expect(videoAudioTracks(source, '64k')[0]).toMatchObject({ copy: false, bitrate: 64000 })
    expect(videoAudioArgs(videoAudioTracks(source, '48k'))).toEqual(['-c:a:0', 'aac', '-b:a:0', '48000'])
  })
  it('retains all audio tracks and only converts codecs that require it', () => {
    const mixed = { ...source, streams: [...source.streams, { codec_type: 'audio' as const, codec_name: 'pcm_s16le', channels: 1, bit_rate: 705600 }] }
    expect(videoAudioArgs(videoAudioTracks(mixed, 'preserve'))).toEqual(['-c:a:0', 'copy', '-c:a:1', 'aac', '-b:a:1', '64000'])
    expect(videoAudioArgs([])).toEqual(['-an'])
  })
  it('bounds workload by choosing a faster preset without inventing a content-quality score', () => {
    const ordinary = videoQualityPlan('recommended', video, 22)
    const expensive = videoQualityPlan('recommended', { ...video, width: 3840, height: 2160 }, 120)
    expect(ordinary.preset).toBe('fast')
    expect(expensive.preset).toBe('veryfast')
    expect(expensive.crf).toBeLessThan(ordinary.crf)
    expect(videoQualityPlan('maximum', video, 22).crf).toBeGreaterThan(ordinary.crf)
    expect(videoQualityPlan('target', video, 22).preset).toBe('medium')
  })
})

describe('video byte budgeting', () => {
  it('subtracts real audio and MP4 overhead before allocating video bitrate', () => {
    const audio = videoAudioTracks(source, 'preserve')
    const budget = videoByteBudget(500000, source, video, audio)
    expect(budget.audioBytes).toBe(Math.ceil(74000 * 22.12 / 8))
    expect(budget.reserveBytes).toBeGreaterThan(16000)
    expect(budget.videoBitrate).toBeGreaterThan(80000)
    expect(budget.videoBitrate).toBeLessThan(105000)
    expect(budget.videoBitrate * 22 / 8 + budget.audioBytes + budget.reserveBytes).toBeLessThanOrEqual(500000)
    expect(videoByteBudget(500000, { ...source, streams: [video] }, video, []).videoBitrate).toBeGreaterThan(budget.videoBitrate)
    expect(videoByteBudget(500000, source, video, videoAudioTracks(source, '48k')).videoBitrate).toBeGreaterThan(budget.videoBitrate)
  })
  it('accounts for every audio track instead of budgeting only the first', () => {
    const audio = videoAudioTracks(source, 'preserve')
    expect(videoByteBudget(1_000_000, source, video, [...audio, ...audio]).audioBytes).toBe(audio.length * 2 * Math.ceil(74000 * 22.12 / 8))
  })
  it('refuses unknown duration, unknown retained-audio rate and impossible targets before encoding', () => {
    expect(() => videoByteBudget(500000, { streams: [] }, { ...video, duration: undefined }, [])).toThrow(/duration/)
    expect(() => videoByteBudget(500000, source, video, [{ copy: true, duration: 22, sampleRate: 48000 }])).toThrow(/audio bitrate/)
    expect(() => videoByteBudget(100000, source, video, videoAudioTracks(source, 'preserve'))).toThrow(/too little space/)
  })
  it('corrects a measured overshoot while retaining the non-video budget and a minimum bitrate', () => {
    const next = correctedVideoBitrate(100000, 500000, 520000, { ...video, bit_rate: 110000 }, 22)
    expect(next).toBeGreaterThanOrEqual(24000)
    expect(next).toBeLessThan(100000)
    expect(next * 22 / 8 + (520000 - 110000 * 22 / 8)).toBeLessThan(500000 - 4096)
    expect(() => correctedVideoBitrate(25000, 10000, 200000, video, 22)).toThrow(/No verified video fits/)
  })
})
