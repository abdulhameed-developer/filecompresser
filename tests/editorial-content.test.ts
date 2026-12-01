import { describe, expect, it } from 'vitest'
import { readFileSync, statSync } from 'node:fs'
import { BLOG_POSTS } from '@/lib/blog'
import { BLOG_ART, articleImage } from '@/lib/blog-art'
import { TOOLS } from '@/lib/tools'
import { TOOL_GUIDES } from '@/lib/tool-guides'

describe('editorial publication integrity', () => {
  it('has distinct responsive raster assets and useful alt text for all articles', () => {
    expect(Object.keys(BLOG_ART).sort()).toEqual(['dataflow', 'formattree', 'pipeline', 'qualitycurve', 'sizebars'])
    for (const figure of Object.keys(BLOG_ART) as (keyof typeof BLOG_ART)[]) {
      expect(BLOG_ART[figure].alt.length).toBeGreaterThan(25)
      for (const file of [articleImage(figure), articleImage(figure, true), `/blog/${figure}-640.webp`]) {
        const bytes = readFileSync(`public${file}`)
        expect(statSync(`public${file}`).size).toBeLessThan(200000)
        if (file.endsWith('webp')) expect(bytes.subarray(8, 12).toString()).toBe('WEBP')
        else expect([...bytes.subarray(0, 2)]).toEqual([255, 216])
      }
      for (const slug of BLOG_ART[figure].tools) expect(TOOLS.some(tool => tool.slug === slug)).toBe(true)
    }
    for (const post of BLOG_POSTS) expect(BLOG_ART[post.figure]).toBeDefined()
  })
  it('gives every canonical tool distinct and complete decision guidance', () => {
    expect(Object.keys(TOOL_GUIDES).sort()).toEqual(TOOLS.map(tool => tool.slug).sort())
    expect(new Set(Object.values(TOOL_GUIDES).map(guide => guide.output)).size).toBe(14)
  })
  it('does not revive stale font-network or unsupported benchmark claims', () => {
    const text = JSON.stringify(BLOG_POSTS)
    expect(text).not.toMatch(/Web fonts are loaded from Google|405 KB to 308 KB|factor of three or four|architecture makes the thing impossible/)
  })
})
