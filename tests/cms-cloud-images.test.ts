import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { collections } from '../tina/collections.mjs'
import { parsePublishedPost } from '@/lib/content'
import { safeEditorialImagePath } from '../lib/editorial-constraints.mjs'

type Field = { name: string; fields?: Field[]; ui?: { validate?: (value: unknown) => string | undefined } }
type Collection = { name: string; fields: Field[]; ui: { beforeSubmit: (args: { values: Record<string, unknown> }) => Promise<Record<string, unknown>> } }
const schema = (collections as unknown as Collection[]).find(item => item.name === 'post')!
const image = schema.fields.find(item => item.name === 'featuredImage')!.fields!.find(item => item.name === 'src')!
const project = '12345678-abcd-4000-8000-123456789abc'
const cloud = `https://assets.tina.io/${project}/`
const post = { published: true, archived: false, title: 'A useful guide', description: 'Check a copy.', date: '2026-09-04', updated: '2026-11-28', readingTime: '4 min', figure: 'pipeline', body: [{ _template: 'p', text: 'Keep a source.' }] }
const submit = (values: Record<string, unknown>) => schema.ui.beforeSubmit({ values })

beforeEach(() => vi.stubEnv('NEXT_PUBLIC_TINA_CLIENT_ID', project))
afterEach(() => vi.unstubAllEnvs())

describe('Tina hosted image values keep the strict repository image contract', () => {
  it('accepts its own project cloud projection in the actual mounted image validator', () => {
    expect(image.ui!.validate!(`${cloud}pipeline.webp`)).toBeUndefined()
  })

  it('normalizes featured and unopened body images through supported beforeSubmit without mutating the form', async () => {
    const values = { ...post, featuredImage: { src: `${cloud}pipeline.webp`, alt: 'A diagram.' }, body: [{ _template: 'image', src: `${cloud}nested/white%20space.JPG`, alt: 'A drawing.' }, ...post.body] }
    const snapshot = JSON.stringify(values)
    const result = await submit(values)
    expect(result.featuredImage).toEqual({ src: '/uploads/pipeline.webp', alt: 'A diagram.' })
    expect(result.body).toEqual([{ _template: 'image', src: '/uploads/nested/white%20space.JPG', alt: 'A drawing.' }, ...post.body])
    expect(JSON.stringify(values)).toBe(snapshot)
    const parsed = parsePublishedPost(result, 'guide')!
    expect(parsed.featuredImage!.src).toBe('/uploads/pipeline.webp')
    expect(parsed.body[0]).toMatchObject({ type: 'image', src: '/uploads/nested/white%20space.JPG' })
    // A CDN URL is editor state, never accepted directly by the public reader.
    expect(() => safeEditorialImagePath(values.featuredImage.src)).toThrow()
    expect(() => parsePublishedPost(values, 'guide')).toThrow()
  })

  it.each(['review-images', 'feature/images', 'feature%2Fimages'])('maps Tina staging transport for its project without storing the branch prefix: %s', async branch => {
    const src = `${cloud}__staging/${branch}/__file/nested/photo.webp`
    expect(image.ui!.validate!(src)).toBeUndefined()
    const result = await submit({ ...post, featuredImage: { src, alt: 'A drawing.' } })
    expect(result.featuredImage).toEqual({ src: '/uploads/nested/photo.webp', alt: 'A drawing.' })
    expect(parsePublishedPost(result, 'guide')!.featuredImage!.src).toBe('/uploads/nested/photo.webp')
  })

  it('normalizes image fields only while preserving other URLs and unchanged children', async () => {
    const body = [{ _template: 'link', text: 'Read', href: `${cloud}reference.png` }]
    const values = { ...post, featuredImage: { src: `${cloud}pipeline.webp`, alt: 'A diagram.' }, body }
    const result = await submit(values)
    expect(result.body).toBe(body)
    expect((result.body as typeof body)[0].href).toBe(`${cloud}reference.png`)
  })

  it.each(['/uploads/pipeline.webp', '/uploads/nested/white space.JPG', '/uploads/already%20encoded.avif'])('preserves existing local form values and their reference: %s', async src => {
    const values = { ...post, featuredImage: { src, alt: 'A diagram.' } }
    expect(image.ui!.validate!(src)).toBeUndefined()
    await expect(submit(values)).resolves.toBe(values)
  })

  it.each([
    'https://evil.example/pipeline.webp',
    `https://assets.tina.io/other-project/pipeline.webp`,
    `https://assets.tina.io/${project}-suffix/pipeline.webp`,
    `https://assets.tina.io.evil.example/${project}/pipeline.webp`,
    `https://assets.tina.io@evil.example/${project}/pipeline.webp`,
    `http://assets.tina.io/${project}/pipeline.webp`,
    `//assets.tina.io/${project}/pipeline.webp`,
    `${cloud}pipeline.webp?x=1`, `${cloud}pipeline.webp#x`,
    `${cloud}../outside.png`, `${cloud}%2e%2e/outside.png`,
    `${cloud}nested%2f..%2foutside.png`, `${cloud}file%5cname.png`,
    `${cloud}file%00name.png`, `${cloud}file%ZZ.png`,
    `${cloud}script.svg`, `${cloud}page.html`, `${cloud}/pipeline.webp`,
    `${cloud}__staging/main/photo.png`, `${cloud}__staging/%2e%2e/__file/photo.png`,
    `${cloud}__staging/feature%5cmain/__file/photo.png`, `${cloud}__staging/feature//main/__file/photo.png`,
    `${cloud}__staging/main/__file/../outside.png`, `${cloud}__staging/main/__file/photo.svg`,
  ])('rejects unsafe or unrelated remote input in both mounted and unopened image validation: %s', async src => {
    expect(image.ui!.validate!(src)).toBeTypeOf('string')
    for (const values of [{ ...post, featuredImage: { src, alt: 'A drawing.' } }, { ...post, body: [{ _template: 'image', src, alt: 'A drawing.' }] }]) {
      await expect(submit(values)).rejects.toThrow(/image|uploads/i)
    }
  })

  it('fails closed for a cloud image when no project client ID is configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_TINA_CLIENT_ID', '')
    expect(image.ui!.validate!(`${cloud}pipeline.webp`)).toBeTypeOf('string')
    await expect(submit({ ...post, featuredImage: { src: `${cloud}pipeline.webp`, alt: 'A diagram.' } })).rejects.toThrow()
  })
})
