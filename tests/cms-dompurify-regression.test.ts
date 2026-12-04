// @vitest-environment jsdom
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'

describe('the sanitizer resolved by Tina’s installed Mermaid consumer', () => {
  it('keeps template fragments inert after reparsing while preserving safe editorial markup', () => {
    const require = createRequire(import.meta.url)
    const tinaRequire = createRequire(require.resolve('tinacms'))
    const mermaidRequire = createRequire(tinaRequire.resolve('mermaid'))
    const purify = mermaidRequire('dompurify')(window)
    // Harmless structural reproduction of GHSA-hrxw-jjj6-2g2j. No template
    // engine or executable expression is used. The second HTML parse is the
    // relevant boundary: an old sanitizer reassembled {{OWNED_MARKER}} here.
    const reparsed = document.createElement('div')
    reparsed.innerHTML = purify.sanitize('<form><div>{</form><form>{OWNED_MARKER}</form>}', { SAFE_FOR_TEMPLATES: true })
    expect(reparsed.textContent).not.toContain('{{OWNED_MARKER}}')

    const safe = document.createElement('div')
    safe.innerHTML = purify.sanitize('<p><strong>Owned note</strong> <a href="/privacy">Privacy</a></p>')
    expect(safe.querySelector('strong')?.textContent).toBe('Owned note')
    expect(safe.querySelector('a')?.getAttribute('href')).toBe('/privacy')

    const unsafe = document.createElement('div')
    unsafe.innerHTML = purify.sanitize('<img src="x" onerror="OWNED_MARKER"><a href="javascript:OWNED_MARKER">link</a>')
    expect(unsafe.querySelector('[onerror]')).toBeNull()
    expect(unsafe.querySelector('a')?.getAttribute('href')).toBeNull()
  })
})
