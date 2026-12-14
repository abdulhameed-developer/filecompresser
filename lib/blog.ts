/** Production editorial data is read at build time; development helpers reread JSON. */
import { readPublishedPosts } from './content'
import { BLOG_ART, articleImage } from './blog-art'
import { ORGANIZATION_NAME } from './seo'
import { resolvePostRelatedToolSlugs } from './blog-related-tools.mjs'

export interface EditorialImage { src: string; alt: string; caption?: string }
export interface PostAuthor { name: string; url?: string; kind?: 'Person' | 'Organization' }

export type Block =
  | { type: 'html'; html: string }
  | { type: 'p'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'link'; href: string; text: string }
  | ({ type: 'image' } & EditorialImage)
  | { type: 'table'; columns: string[]; rows: { cells: string[] }[]; caption?: string }
  | { type: 'callout'; title: string; text: string }
  | { type: 'figure'; figure: FigureId; caption: string }

export type FigureId =
  | 'pipeline'
  | 'sizebars'
  | 'qualitycurve'
  | 'dataflow'
  | 'formattree'

export interface BlogPost {
  slug: string
  title: string
  description: string
  /** Original publication date, retained for truthful structured metadata. */
  date: string
  updated?: string
  readingTime: string
  figure: FigureId
  body: Block[]
  seoTitle?: string
  seoDescription?: string
  references?: { title: string; url: string }[]
  featuredImage?: EditorialImage
  author?: PostAuthor
  category?: string
  tags?: string[]
  relatedTools?: string[]
}

export const BLOG_POSTS: BlogPost[] = readPublishedPosts()

const bySlug = new Map(BLOG_POSTS.map((post) => [post.slug, post]))

function currentPosts(): BlogPost[] {
  return process.env.NODE_ENV === 'development' ? readPublishedPosts() : BLOG_POSTS
}

export function getPost(slug: string): BlogPost | undefined {
  if (process.env.NODE_ENV === 'development') return readPublishedPosts().find((post) => post.slug === slug)
  return bySlug.get(slug)
}

export function allPostSlugs(): string[] {
  return currentPosts().map((post) => post.slug)
}

/** Newest first; only published documents enter discovery or sitemaps. */
export function postsByDate(): BlogPost[] {
  return [...currentPosts()].sort((a, b) => b.date.localeCompare(a.date))
}

/** A custom image is optional; the five existing illustrations stay intact. */
export function postImage(post: BlogPost): EditorialImage {
  return post.featuredImage ?? { src: articleImage(post.figure, true), alt: BLOG_ART[post.figure].alt }
}

/** Never invent a named author for an article without supplied attribution. */
export function postAuthor(post: BlogPost): PostAuthor {
  return post.author ?? { name: ORGANIZATION_NAME, url: '/', kind: 'Organization' }
}

/** Editors can match the article's topic without changing its illustration. */
export function postRelatedTools(post: Pick<BlogPost, 'figure' | 'relatedTools'>): string[] {
  return resolvePostRelatedToolSlugs(post)
}

/** The visible topic label: the editor's category, else the illustration's default. */
export function postCategory(post: Pick<BlogPost, 'category' | 'figure'>): string {
  return post.category?.trim() || BLOG_ART[post.figure].category
}

export function categorySlug(name: string): string {
  return name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'general'
}

/** Topics in first-seen order of the newest articles, with counts. */
export function postCategories(posts: BlogPost[]): { name: string; slug: string; count: number }[] {
  const map = new Map<string, { name: string; slug: string; count: number }>()
  for (const post of posts) {
    const name = postCategory(post)
    const slug = categorySlug(name)
    const entry = map.get(slug) ?? { name, slug, count: 0 }
    entry.count++
    map.set(slug, entry)
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

/** Same-topic articles first, then the newest others. */
export function relatedPosts(post: BlogPost, limit = 3): BlogPost[] {
  const topic = categorySlug(postCategory(post))
  const score = (other: BlogPost) => (categorySlug(postCategory(other)) === topic ? 1 : 0)
  return postsByDate()
    .filter(other => other.slug !== post.slug)
    .map((other, order) => ({ other, order, score: score(other) }))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map(entry => entry.other)
}
