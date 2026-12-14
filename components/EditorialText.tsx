import { createElement, Fragment } from 'react'
import Link from 'next/link'
import { parseEditorialHtml, safeEditorialHref, splitEditorialLinks, type EditorialNode } from '@/lib/editorial-markup'

const BOLD = /\*\*([^*\n]+?)\*\*/g

/** `**text**` inside plain editorial text becomes <strong>; unmatched markers stay literal. */
function InlineBold({ value }: { value: string }) {
  const nodes: React.ReactNode[] = []
  let start = 0
  for (const match of value.matchAll(BOLD)) {
    if (match.index > start) nodes.push(value.slice(start, match.index))
    nodes.push(<strong key={match.index}>{match[1]}</strong>)
    start = match.index + match[0].length
  }
  if (start < value.length) nodes.push(value.slice(start))
  return <>{nodes}</>
}

/** Inline Markdown links and bold remain useful inside paragraphs, lists and tables. */
export function InlineEditorialText({ value }: { value: string }) {
  const parts = splitEditorialLinks(value)
  return <>{parts.map((part, i) => {
    if (typeof part === 'string') return <InlineBold key={i} value={part} />
    try { return <Link prefetch={false} className="editorialLink" key={i} href={safeEditorialHref(part.href)}>{part.label}</Link> }
    catch { return <Fragment key={i}>{part.source}</Fragment> }
  })}</>
}

export function EditorialHtml({ value }: { value: string }) {
  const render = (nodes: EditorialNode[], prefix: string, literalLinks = false): React.ReactNode[] => nodes.map((node, i) => {
    const key = `${prefix}-${i}`
    if (typeof node === 'string') return literalLinks ? <Fragment key={key}>{node}</Fragment> : <InlineEditorialText key={key} value={node} />
    if (node.tag === 'a') return <Link prefetch={false} className="editorialLink" key={key} href={node.href!}>{render(node.children, key, true)}</Link>
    return createElement(node.tag, { key }, node.tag === 'br' ? undefined : render(node.children, key, literalLinks || node.tag === 'code'))
  })
  return <>{render(parseEditorialHtml(value), 'html')}</>
}
