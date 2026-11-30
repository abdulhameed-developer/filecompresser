import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { collections } from '../tina/collections.mjs'
import { parsePublishedPost, parseEditorialContent } from '@/lib/content'
import { parseManagedPage } from '@/lib/managed-pages'

type Collection = { name: string; ui: { beforeSubmit: (args: { values: Record<string, unknown> }) => Promise<unknown> } }
const submit = (name: string, values: Record<string, unknown>) => (collections as unknown as Collection[]).find(item => item.name === name)!.ui.beforeSubmit({ values })
const post = { published: true, archived: false, title: 'A useful guide', description: 'Check a copy.', date: '2026-09-04', updated: '2026-11-28', readingTime: '4 min', figure: 'pipeline', body: [{ _template: 'p', text: 'Keep a source.' }] }
const tool = { heading: 'Tool guide', introduction: 'Choose a file.' }
const managed = { title: 'About', seoTitle: 'About FileCompresser', seoDescription: 'Learn how the tools work.', sections: [] }
const unsafe = 'Read [this](javascript:alert(1))'
const valid = 'Read [privacy](/privacy) or keep <code> as literal text.'

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-30T12:00:00Z')) })
afterEach(() => vi.useRealTimers())

describe('every rendered inline-link family is checked before Save and rendering', () => {
  const blocks = [
    { _template: 'ul', items: [unsafe] },
    { _template: 'ol', items: [unsafe] },
    { _template: 'callout', title: 'A note', text: unsafe },
    { _template: 'table', columns: ['Setting'], rows: [{ cells: [unsafe] }] },
  ]
  it.each(blocks)('rejects unsafe links in an unopened published block: %j', async block => {
    const values = { ...post, body: [block] }
    await expect(submit('post', values)).rejects.toThrow(/body\[0\]/)
    expect(() => parsePublishedPost(values, 'guide')).toThrow()
  })
  it.each(['body', 'items'])('checks managed-page %s list items before Save and rendering', async key => {
    const values = { ...managed, sections: [{ heading: 'Information', [key]: [unsafe] }] }
    await expect(submit('managedPage', values)).rejects.toThrow(/sections\[0\]/)
    expect(() => parseManagedPage(values, 'about')).toThrow()
  })
  it('retains valid links, literal angle-bracket text and ordinary draft work', async () => {
    const values = { ...post, body: [{ _template: 'ul', items: [valid] }, { _template: 'ol', items: [valid] }, { _template: 'callout', title: 'A note', text: valid }, { _template: 'table', columns: ['Setting'], rows: [{ cells: [valid] }] }] }
    await expect(submit('post', values)).resolves.toBe(values)
    expect(() => parsePublishedPost(values, 'guide')).not.toThrow()
    const draft = { ...post, published: false, description: '', body: [{ _template: 'h2', text: '' }] }
    await expect(submit('post', draft)).resolves.toBe(draft)
    expect(parsePublishedPost(draft, 'draft')).toBeUndefined()
    const unfinished = { published: false, title: 'Draft guide', description: '', date: '', readingTime: '', figure: '', body: [] }
    await expect(submit('post', unfinished)).resolves.toBe(unfinished)
    await expect(submit('post', { ...unfinished, published: true })).rejects.toThrow()
    await expect(submit('post', { ...draft, body: [blocks[0]] })).rejects.toThrow()
  })
  it('does not emit an empty published list while the editor requires an item', async () => {
    const values = { ...post, body: [{ _template: 'ol', items: [] }] }
    await expect(submit('post', values)).rejects.toThrow()
    expect(() => parsePublishedPost(values, 'guide')).toThrow(/list|item/i)
  })
})

describe('truthful publication dates', () => {
  it('does not invent the first-publication date or reading time when a draft is created', () => {
    const schema = collections.find(item => item.name === 'post')!
    const defaults = (schema as unknown as { defaultItem: () => { date: string; readingTime: string; published: boolean } }).defaultItem()
    expect(defaults).toMatchObject({ published: false, date: '', readingTime: '' })
  })
  it.each([{ date: '2026-12-01', updated: '2026-12-01' }, { updated: '2026-12-01' }])('blocks future published dates in editor and reader: %j', async changes => {
    const values = { ...post, ...changes }
    await expect(submit('post', values)).rejects.toThrow(/future|today/i)
    expect(() => parsePublishedPost(values, 'guide')).toThrow(/future|today/i)
  })
  it('keeps future dates editable on a draft without publishing or inventing scheduling', async () => {
    const values = { ...post, published: false, date: '2026-12-01', updated: '2026-12-01' }
    await expect(submit('post', values)).resolves.toBe(values)
    expect(parsePublishedPost(values, 'draft')).toBeUndefined()
    await expect(submit('post', { ...values, published: true })).rejects.toThrow(/future|today/i)
  })
  it('rejects a future information-page review date without changing a genuine date', async () => {
    await expect(submit('managedPage', { ...managed, updated: '2026-12-01' })).rejects.toThrow(/future|today/i)
    expect(() => parseManagedPage({ ...managed, updated: '2026-12-01' }, 'about')).toThrow(/future|today/i)
    await expect(submit('managedPage', { ...managed, updated: '2026-11-30' })).resolves.toMatchObject({ updated: '2026-11-30' })
  })
})

describe('usable search metadata without needless required overrides', () => {
  it.each([{ seoTitle: 'x'.repeat(161) }, { seoDescription: 'x'.repeat(351) }, { seoTitle: 'A title\nAnother title' }, { seoDescription: 'Bad\u0000description' }])('rejects excessive or control-bearing metadata consistently: %j', async changes => {
    for (const [name, values, parse] of [
      ['post', { ...post, ...changes }, () => parsePublishedPost({ ...post, ...changes }, 'guide')],
      ['toolPage', { ...tool, ...changes }, () => parseEditorialContent({ ...tool, ...changes }, 'tool')],
      ['managedPage', { ...managed, ...changes }, () => parseManagedPage({ ...managed, ...changes }, 'about')],
    ] as const) {
      await expect(submit(name, values)).rejects.toThrow(/seoTitle|seoDescription/)
      expect(parse).toThrow()
    }
  })
  it('preserves optional fallbacks and accepts concise accurate metadata', async () => {
    const values = { ...post, seoTitle: '', seoDescription: '' }
    await expect(submit('post', values)).resolves.toBe(values)
    expect(parsePublishedPost(values, 'guide')!.seoTitle).toBeUndefined()
    await expect(submit('post', { ...post, seoTitle: 'PNG guide', seoDescription: 'Choose settings and check the output.' })).resolves.toMatchObject({ seoTitle: 'PNG guide' })
  })
})
