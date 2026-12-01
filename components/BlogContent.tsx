import Image from 'next/image'
import Link from 'next/link'
import BlogFigure from './BlogFigure'
import type { Block } from '@/lib/blog'
import { EditorialHtml, InlineEditorialText } from './EditorialText'

/** Structured editorial blocks render as escaped React text, never raw HTML. */
export default function BlogContent({ blocks }: { blocks: Block[] }) {
  return <>{blocks.map((block, index) => {
    switch (block.type) {
      case 'html': return <div className="postHtml" key={index}><EditorialHtml value={block.html} /></div>
      case 'h2': return <h2 id={`section-${index}`} key={index}>{block.text}</h2>
      case 'h3': return <h3 id={`section-${index}`} key={index}>{block.text}</h3>
      case 'p': return <p key={index}><InlineEditorialText value={block.text} /></p>
      case 'ul': return <ul key={index}>{block.items.map((item, i) => <li key={i}><InlineEditorialText value={item} /></li>)}</ul>
      case 'ol': return <ol key={index}>{block.items.map((item, i) => <li key={i}><InlineEditorialText value={item} /></li>)}</ol>
      case 'link': return <p className="postLink" key={index}><Link prefetch={false} href={block.href}>{block.text}</Link></p>
      case 'image': return <figure className="postFigure postUploadedImage" key={index}>
        <Image src={block.src} alt={block.alt} width={1200} height={800} sizes="(max-width: 860px) 100vw, 860px" style={{ width: '100%', height: 'auto' }} />
        {block.caption && <figcaption>{block.caption}</figcaption>}
      </figure>
      case 'table': {
        const captionId = block.caption ? `article-table-${index}-caption` : undefined
        const fallbackName = block.caption ? undefined : 'Article data table'
        return <figure className="postTableWrap" key={index}>
          {block.caption && <figcaption id={captionId}>{block.caption}</figcaption>}
          <div className="postTableScroll" tabIndex={0} role="region" aria-labelledby={captionId} aria-label={fallbackName}>
            <table aria-labelledby={captionId} aria-label={fallbackName}>
              <thead><tr>{block.columns.map((column, i) => <th scope="col" key={i}>{column}</th>)}</tr></thead>
              <tbody>{block.rows.map((row, i) => <tr key={i}>{row.cells.map((cell, j) => <td key={j}><InlineEditorialText value={cell} /></td>)}</tr>)}</tbody>
            </table>
          </div>
        </figure>
      }
      case 'callout': return <aside className="postCallout" key={index}><strong>{block.title}</strong><p><InlineEditorialText value={block.text} /></p></aside>
      case 'figure': return <figure className="postFigure" key={index}><BlogFigure figure={block.figure} /><figcaption>{block.caption}</figcaption></figure>
      default: return null
    }
  })}</>
}
