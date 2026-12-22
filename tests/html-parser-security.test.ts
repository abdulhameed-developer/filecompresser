import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { parse, serialize } from 'parse5'
import { execFileSync } from 'node:child_process'

const { JSDOM } = createRequire(import.meta.url)('jsdom') as {
  JSDOM: new (html: string, options?: { url: string }) => {
    window: { document: Document; close(): void }
  }
}

describe('maintained HTML parsing for editorial publication', () => {
  it('checks many editorial fields within a bounded heap without creating a Window for every field', () => {
    const output = execFileSync(process.execPath, ['--max-old-space-size=192', '--input-type=module', '-e', `
      import { expectedInline, expectedBody } from './scripts/content-parity-core.mjs';
      for (let index = 0; index < 500; index++) {
        const inline = expectedInline('[PNG guide](/png-compressor)');
        const body = expectedBody('<ol><li>Keep alpha</li></ol>', { html: true });
        if (inline.links[0]?.href !== '/png-compressor' || body.lists[0]?.items[0] !== 'Keep alpha') throw new Error('Editorial semantics changed');
      }
      console.log('bounded-parity-pass');
    `], { cwd: process.cwd(), encoding: 'utf8', timeout: 20_000 })
    expect(output.trim()).toBe('bounded-parity-pass')
  }, 25_000)

  it('handles adjacent isolated surrogate code units without crashing or dropping following content', () => {
    // Regression for GHSA-wp8c-jm64-5g84. This is local parser input only.
    const document = parse('\uDC00\uDC00<p id="after">PNG guide</p>')
    expect(serialize(document)).toContain('<p id="after">PNG guide</p>')
  })

  it('preserves the editorial links, lists, image text and table structure used by publication checks', () => {
    const dom = new JSDOM('<main><h1>PNG guide</h1><ol><li>Keep the source</li><li>Check the result</li></ol><p><a href="/png-compressor">PNG Compressor</a></p><img src="/uploads/example.webp" alt="Artwork on light and dark backgrounds"><table><caption>Output checks</caption><thead><tr><th>Format</th><th>Background</th></tr></thead><tbody><tr><td>PNG</td><td>Transparent</td></tr></tbody></table></main>', { url: 'https://filecompresser.com/' })
    try {
      const { document } = dom.window
      expect(document.querySelector('h1')?.textContent).toBe('PNG guide')
      expect([...document.querySelectorAll('ol li')].map(item => item.textContent)).toEqual(['Keep the source', 'Check the result'])
      expect(document.querySelector('a')?.href).toBe('https://filecompresser.com/png-compressor')
      expect(document.querySelector('img')?.alt).toBe('Artwork on light and dark backgrounds')
      const table = document.querySelector('table')!
      expect(table.caption?.textContent).toBe('Output checks')
      expect(table.rows.length).toBe(2)
      expect(table.rows[1].cells[1].textContent).toBe('Transparent')
    } finally {
      dom.window.close()
    }
  })
})
