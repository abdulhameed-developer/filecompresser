import { describe, expect, it } from 'vitest'
import { articleFaq } from '@/lib/blog-toc'
import type { Block } from '@/lib/blog'

const blocks = (items: [string, string][]) => items.map(([type, text]) => ({ type, text })) as Block[]

describe('article FAQ structured data source', () => {
  it('reads H3 questions and their paragraphs from the visible FAQ section only', () => {
    expect(articleFaq(blocks([
      ['h2', 'Intro'], ['h3', 'Not a question here'], ['p', 'Body text.'],
      ['h2', 'Frequently asked questions'], ['h3', 'Why?'], ['p', 'Because.'], ['p', 'And more.'], ['h3', 'Empty?'],
      ['h2', 'Summary'], ['h3', 'Later'], ['p', 'Ignored.'],
    ]))).toEqual([{ q: 'Why?', a: 'Because. And more.' }])
  })

  it('returns nothing when an article has no FAQ section', () => {
    expect(articleFaq(blocks([['h2', 'Intro'], ['p', 'Text.']]))).toEqual([])
  })
})
