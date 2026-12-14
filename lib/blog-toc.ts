import type { Block } from './blog'

export interface TocEntry { id: string; text: string; children: { id: string; text: string }[] }

/**
 * Table of contents built from the article's own headings. The ids match the
 * `section-<index>` anchors BlogContent already renders, so existing deep links
 * (for example from managed pages) keep working.
 */
export function articleToc(blocks: Block[]): TocEntry[] {
  const entries: TocEntry[] = []
  blocks.forEach((block, index) => {
    if (block.type === 'h2') entries.push({ id: `section-${index}`, text: block.text, children: [] })
    else if (block.type === 'h3' && entries.length) entries[entries.length - 1].children.push({ id: `section-${index}`, text: block.text })
  })
  return entries
}

const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu

function inlineText(value: string): string {
  // Inline links are written as [label](href); count only the visible label.
  return value.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/<[^>]+>/g, ' ')
}

/** Reader-visible words in the article body (headings, text, lists, tables, notes). */
export function articleWordCount(blocks: Block[]): number {
  let words = 0
  const add = (value?: string) => { if (value) words += inlineText(value).match(WORD)?.length ?? 0 }
  for (const block of blocks) {
    switch (block.type) {
      case 'p': case 'h2': case 'h3': add(block.text); break
      case 'html': add(block.html); break
      case 'ul': case 'ol': block.items.forEach(add); break
      case 'table': add(block.caption); block.columns.forEach(add); block.rows.forEach(row => row.cells.forEach(add)); break
      case 'callout': add(block.title); add(block.text); break
      default: break
    }
  }
  return words
}

const FAQ_HEADING = /^(?:frequently asked questions|faqs?)$/i

/**
 * Question-and-answer pairs from a visible "Frequently asked questions" section:
 * each H3 is a question and the paragraphs up to the next heading are its answer.
 * Structured data is derived only from text readers can see on the page.
 */
export function articleFaq(blocks: Block[]): { q: string; a: string }[] {
  const start = blocks.findIndex(block => block.type === 'h2' && FAQ_HEADING.test(block.text.trim()))
  if (start < 0) return []
  const faq: { q: string; a: string }[] = []
  for (const block of blocks.slice(start + 1)) {
    if (block.type === 'h2') break
    if (block.type === 'h3') faq.push({ q: block.text, a: '' })
    else if (block.type === 'p' && faq.length) faq[faq.length - 1].a = [faq[faq.length - 1].a, block.text].filter(Boolean).join(' ')
  }
  return faq.filter(entry => entry.q && entry.a)
}
