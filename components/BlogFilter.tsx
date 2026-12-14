'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'

/**
 * Category chips for the article grid. Every card is in the server HTML, so
 * crawlers and visitors without JavaScript see the full library; filtering only
 * hides cards that do not match. The choice is mirrored in ?topic= for sharing.
 */
export default function BlogFilter({ categories, total, children }: { categories: { name: string; slug: string; count: number }[]; total: number; children: ReactNode }) {
  const [topic, setTopic] = useState('all')
  const [ready, setReady] = useState(false)
  const grid = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('topic')
    if (requested && categories.some(category => category.slug === requested)) setTopic(requested)
    setReady(true)
  }, [categories])

  useEffect(() => {
    const cards = grid.current?.querySelectorAll<HTMLElement>('[data-topic]') ?? []
    cards.forEach(card => { card.hidden = topic !== 'all' && card.dataset.topic !== topic })
    if (!ready) return
    const url = new URL(window.location.href)
    if (topic === 'all') url.searchParams.delete('topic')
    else url.searchParams.set('topic', topic)
    window.history.replaceState(window.history.state, '', url)
  }, [topic, ready])

  const selected = categories.find(category => category.slug === topic)
  const visible = selected ? selected.count : total

  return (
    <div className="blogBrowse">
      <div className="topicBar" role="group" aria-label="Filter guides by topic">
        <button type="button" aria-pressed={topic === 'all'} onClick={() => setTopic('all')}>All guides <span>{total}</span></button>
        {categories.map(category => (
          <button key={category.slug} type="button" aria-pressed={topic === category.slug} onClick={() => setTopic(category.slug)}>
            {category.name} <span>{category.count}</span>
          </button>
        ))}
      </div>
      <p className="topicStatus" role="status" aria-live="polite">
        {ready && (selected ? `Showing ${visible} ${visible === 1 ? 'guide' : 'guides'} in ${selected.name}.` : `Showing all ${total} guides.`)}
      </p>
      <div ref={grid} data-filter={topic}>{children}</div>
    </div>
  )
}
