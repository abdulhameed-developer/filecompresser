'use client'
import { useEffect, useRef, useState } from 'react'
import type { TocEntry } from '@/lib/blog-toc'

/**
 * Sidebar (desktop) or collapsible (mobile) contents for one article.
 * Links are ordinary in-page anchors, so the list works without JavaScript;
 * the script only marks the section currently being read.
 */
export default function ArticleToc({ entries, variant }: { entries: TocEntry[]; variant: 'sidebar' | 'mobile' }) {
  const [active, setActive] = useState<string | undefined>(entries[0]?.id)
  const details = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    const ids = entries.flatMap(entry => [entry.id, ...entry.children.map(child => child.id)])
    const headings = ids.map(id => document.getElementById(id)).filter((element): element is HTMLElement => Boolean(element))
    if (!headings.length) return
    let frame = 0
    const update = () => {
      frame = 0
      // The last heading whose top has passed the reading line is "current".
      const line = Math.min(160, window.innerHeight * 0.3)
      let current = headings[0].id
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top - line <= 0) current = heading.id
        else break
      }
      setActive(previous => previous === current ? previous : current)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [entries])

  if (!entries.length) return null

  const isActive = (entry: TocEntry) => entry.id === active || entry.children.some(child => child.id === active)
  const list = (
    <ol className="tocList">
      {entries.map(entry => (
        <li key={entry.id} className={isActive(entry) ? 'isActive' : undefined}>
          <a href={`#${entry.id}`} aria-current={entry.id === active ? 'location' : undefined} onClick={() => { if (details.current) details.current.open = false }}>{entry.text}</a>
          {entry.children.length > 0 && (
            <ol>
              {entry.children.map(child => (
                <li key={child.id}>
                  <a href={`#${child.id}`} aria-current={child.id === active ? 'location' : undefined} onClick={() => { if (details.current) details.current.open = false }}>{child.text}</a>
                </li>
              ))}
            </ol>
          )}
        </li>
      ))}
    </ol>
  )

  if (variant === 'mobile') {
    return (
      <details className="tocMobile" ref={details}>
        <summary><span>On this page</span><small>{entries.length} sections</small></summary>
        <nav aria-label="On this page">{list}</nav>
      </details>
    )
  }
  return (
    <nav className="tocSidebar" aria-labelledby="toc-heading">
      <p id="toc-heading" className="sidebarHeading">On this page</p>
      {list}
    </nav>
  )
}
