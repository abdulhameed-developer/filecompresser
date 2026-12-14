// @vitest-environment node
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { BlogPost } from '@/lib/blog'
const state = vi.hoisted(() => ({ post: undefined as BlogPost | undefined }))
vi.mock('@/lib/blog', async importOriginal => {
  const original = await importOriginal<typeof import('@/lib/blog')>()
  return { ...original, getPost: (slug: string) => state.post?.slug === slug ? state.post : original.getPost(slug) }
})
import { BLOG_POSTS, allPostSlugs, postImage, postRelatedTools } from '@/lib/blog'
import BlogPostPage from '@/app/blog/[slug]/page'
import { parsePublishedPost } from '@/lib/content'
import { TOOLS } from '@/lib/tools'
import { EDITORIAL_TOOL_OPTIONS, editorialRelatedToolSlugs } from '../lib/blog-related-tools.mjs'
import { collections } from '../tina/collections.mjs'
import { editorialReferences } from '../lib/editorial-graph.mjs'

// Parse server HTML without installing browser globals for imported components.
const { JSDOM } = createRequire(import.meta.url)('jsdom') as { JSDOM: new () => { window: { document: Document; close(): void } } }
const parser = new JSDOM()
const document = parser.window.document
afterAll(() => parser.window.close())

afterEach(() => { state.post = undefined })
const fixture = () => ({ published: true, title: 'PNG guide', description: 'Compare actual PNG output.', date: '2026-11-27', readingTime: '5 min', figure: 'qualitycurve', body: [{ _template: 'p', text: 'Keep the source.' }] })
const submit = (values: Record<string, unknown>) => (collections.find(item => item.name === 'post')! as unknown as { ui: { beforeSubmit(args: { values: Record<string, unknown> }): Promise<unknown> } }).ui.beforeSubmit({ values })
const oldTools: Record<string, string[]> = {
  'how-browser-compression-works': ['compress', 'image-compressor'],
  'choosing-a-compression-mode': ['jpg-compressor', 'webp-compressor'],
  'compressing-files-for-the-web': ['image-compressor', 'video-compressor', 'wav-compressor'],
  'honest-file-size-reporting': ['image-compressor', 'pdf-compressor'],
  'what-privacy-claim-really-means': ['compress', 'archive-compressor'],
}
const oldFigures: Record<string, BlogPost['figure']> = { 'how-browser-compression-works': 'pipeline', 'choosing-a-compression-mode': 'qualitycurve', 'compressing-files-for-the-web': 'formattree', 'honest-file-size-reporting': 'sizebars', 'what-privacy-claim-really-means': 'dataflow' }
function view(html: string) { const view = document.implementation.createHTMLDocument(); view.documentElement.innerHTML = html; return view }

describe('topic-based article tool suggestions', () => {
  it('offers exactly the14 existing canonical choices shared with the tool-page editor', () => {
    expect(EDITORIAL_TOOL_OPTIONS.map(option => option.value).sort()).toEqual(TOOLS.map(tool => tool.slug).sort())
    expect(EDITORIAL_TOOL_OPTIONS).toHaveLength(14)
    const schema = (name: string) => collections.find(item => item.name === name)! as unknown as { fields: { name: string; options?: unknown; required?: boolean; description?: string }[] }
    const post = schema('post'), tool = schema('toolPage')
    const field = post.fields.find(item => item.name === 'relatedTools')!
    expect(field.options).toEqual(tool.fields.find(item => item.name === 'relatedTools')!.options)
    expect(field.required).not.toBe(true)
    expect(field.description).toMatch(/independent of its illustration/i)
  })
  it('preserves all five legacy fallback contracts and supports the actual published inventory', () => {
    for (const [slug, expected] of Object.entries(oldTools)) {
      const post = parsePublishedPost({ ...fixture(), figure: oldFigures[slug] }, slug)!
      expect(postRelatedTools(post)).toEqual(expected)
      expect(postRelatedTools({ ...post, relatedTools: [] })).toEqual(expected)
    }
    for (const post of BLOG_POSTS) {
      const legacySlug = Object.keys(oldFigures).find(slug => oldFigures[slug] === post.figure)!
      expect(postRelatedTools(post)).toEqual(post.relatedTools?.length ? post.relatedTools : oldTools[legacySlug])
      expect(postRelatedTools({ ...post, relatedTools: [] })).toEqual(oldTools[legacySlug])
    }
  })
  it('retains explicit canonical selection order independent of illustration', async () => {
    const values = { ...fixture(), relatedTools: ['png-compressor', 'image-compressor'] }
    const post = parsePublishedPost(values, 'png-guide')!
    expect(post.relatedTools).toEqual(values.relatedTools)
    expect(postRelatedTools(post)).toEqual(values.relatedTools)
    expect(postImage(post).src).toBe('/blog/qualitycurve.jpg')
    await expect(submit(values)).resolves.toMatchObject({ relatedTools: values.relatedTools })
  })
  it.each([['not-a-tool'], ['wav-to-mp3'], ['/png-compressor'], ['png-compressor', 'png-compressor'], [42], 'png-compressor'].map(value => [value]))('rejects malformed, unknown, alias or duplicate choices: %j', async relatedTools => {
    expect(() => editorialRelatedToolSlugs(relatedTools)).toThrow(/relatedTools/)
    expect(() => parsePublishedPost({ ...fixture(), relatedTools }, 'png-guide')).toThrow(/relatedTools/)
    await expect(submit({ ...fixture(), relatedTools })).rejects.toThrow(/relatedTools/)
    await expect(submit({ ...fixture(), published: false, relatedTools })).rejects.toThrow(/relatedTools/)
  })
  it.each([undefined, null, []].map(value => [value]))('keeps an optional clear as the established fallback: %j', async relatedTools => {
    const post = parsePublishedPost({ ...fixture(), relatedTools }, 'png-guide')!
    expect(postRelatedTools(post)).toEqual(['jpg-compressor', 'webp-compressor'])
    await expect(submit({ ...fixture(), relatedTools })).resolves.toBeTruthy()
  })
  it('checks explicit rendered links in the source graph without exposing draft links', () => {
    const values = { ...fixture(), relatedTools: ['png-compressor'] }
    expect(editorialReferences({ collection: 'post', path: 'content/posts/png-guide.json', values })).toContainEqual({ kind: 'link', href: '/png-compressor', field: 'relatedTools[0]', reference: false })
    expect(editorialReferences({ collection: 'post', path: 'content/posts/png-guide.json', values: { ...values, published: false } })).toEqual([])
  })
  it('renders the selected PNG action on the actual article server component and hides the article while it is a draft', async () => {
    const slug = 'png-lossless-smart-maximum-measured', source = readFileSync(`content/posts/${slug}.json`, 'utf8'), stored = JSON.parse(source)
    expect(stored.relatedTools).toEqual(['png-compressor'])
    expect(parsePublishedPost({ ...stored, published: false }, slug)).toBeUndefined()
    if (stored.published === false) expect(allPostSlugs()).not.toContain(slug)
    state.post = parsePublishedPost({ ...stored, published: true }, slug)!
    const rendered = view(renderToStaticMarkup(await BlogPostPage({ params: Promise.resolve({ slug }) })))
    expect([...rendered.querySelectorAll('.articleToolCta a')].map(link => link.getAttribute('href'))).toEqual(['/png-compressor'])
    expect(rendered.querySelector('.articleToolCta')!.textContent).toContain('PNG Compressor')
    expect(state.post.figure).toBe('qualitycurve')
    expect(readFileSync(`content/posts/${slug}.json`, 'utf8')).toBe(source)
  })
})
