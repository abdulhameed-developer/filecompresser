import Icon from '@/components/Icon'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { allPostSlugs, categorySlug, getPost, postAuthor, postCategory, postImage, postRelatedTools, relatedPosts } from '@/lib/blog'
import { articleFaq, articleToc, articleWordCount } from '@/lib/blog-toc'
import ArticleToc from '@/components/ArticleToc'
import PostCover from '@/components/PostCover'
import { postDateLabel, postUpdatedDate } from '@/lib/blog-dates'
import { ORGANIZATION_NAME, SITE_NAME, SITE_WORDMARK, SITE_INDEXABLE, absoluteUrl, breadcrumbJsonLd, faqJsonLd, jsonLdScript } from '@/lib/seo'
import BlogContent from '@/components/BlogContent'
import { getTool } from '@/lib/tools'
import ArticleAdvertisingBoundary from '@/components/advertising/ArticleAdvertisingBoundary'
import '../../blog.css'

export function generateStaticParams() {
  return allPostSlugs().map((slug) => ({ slug }))
}

export const dynamicParams = false

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const post = getPost(slug)

  if (!post) {
    return { title: 'Post not found', robots: { index: false, follow: true } }
  }

  const title = post.seoTitle ?? post.title
  const description = post.seoDescription ?? post.description
  const canonical = absoluteUrl(`/blog/${post.slug}`)
  const image = postImage(post)
  const author = postAuthor(post)

  return {
    title,
    description,
    alternates: { canonical },
    authors: [{ name: author.name, ...(author.url ? { url: absoluteUrl(author.url) } : {}) }],
    ...(post.tags?.length ? { keywords: post.tags } : {}),
    openGraph: {
      type: 'article',
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      publishedTime: post.date,
      modifiedTime: post.updated ?? post.date,
      images: [{ url: absoluteUrl(image.src), alt: image.alt, ...(!post.featuredImage ? { width: 1200, height: 800 } : {}) }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [absoluteUrl(image.src)] },
    robots: { index: SITE_INDEXABLE, follow: true },
  }
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const post = getPost(slug)
  if (!post) notFound()
  const image = postImage(post)
  const author = postAuthor(post)
  const category = postCategory(post)
  const others = relatedPosts(post, 3)
  const toc = articleToc(post.body)
  const tools = postRelatedTools(post)

  // Truthful only: headline, dates, author and description. No ratings, review
  // counts, awards or user numbers, because none of those exist here.
  const structuredData: object[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.description,
      datePublished: post.date,
      dateModified: post.updated ?? post.date,
      inLanguage: 'en',
      mainEntityOfPage: absoluteUrl(`/blog/${post.slug}`),
      author: {
        '@type': author.kind ?? 'Person',
        name: author.name,
        ...(author.url ? { url: absoluteUrl(author.url) } : {}),
      },
      publisher: {
        '@type': 'Organization',
        name: ORGANIZATION_NAME,
        url: absoluteUrl('/'),
      },
      articleSection: postCategory(post),
      wordCount: articleWordCount(post.body),
      image: absoluteUrl(image.src),
      ...(post.tags?.length ? { keywords: post.tags.join(', ') } : {}),
      isPartOf: {
        '@type': 'Blog',
        name: `${SITE_WORDMARK} blog`,
        url: absoluteUrl('/blog'),
      },
    },
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Blog', path: '/blog' },
      { name: post.title, path: `/blog/${post.slug}` },
    ]),
  ]
  const faq = articleFaq(post.body)
  if (faq.length) structuredData.push(faqJsonLd(faq))

  return (
    <div className="blogPage postPage">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(structuredData) }}
      />

      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link prefetch={false} href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link prefetch={false} href="/blog">Blog</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{post.title}</span>
      </nav>

      <div className="articleLayout">
        <article className="articleMain" aria-labelledby="article-title">
          <div className="articleHeader">
            <Link prefetch={false} className="articleCategory" href={`/blog?topic=${categorySlug(category)}`}>{category}</Link>
            <h1 id="article-title">{post.title}</h1>
            <p className="toolIntro articleDek">{post.description}</p>
            <div className="sectionLabel postHeaderMeta">
              <span className="postMetaAuthor">By {author.url ? <Link prefetch={false} href={author.url}>{author.name}</Link> : author.name}</span>
              <time className="postMetaUnit postMetaDate" dateTime={postUpdatedDate(post)}>Updated {postDateLabel(postUpdatedDate(post))}</time>
              <span className="postMetaUnit">{post.readingTime} read</span>
            </div>
          </div>

          <figure className="articleHero">
            <PostCover post={post} priority sizes="(max-width: 1040px) calc(100vw - 40px), 760px" />
            {image.caption && <figcaption>{image.caption}</figcaption>}
          </figure>

          {toc.length > 0 && <ArticleToc entries={toc} variant="mobile" />}

          <div className="articleBody">
            <BlogContent blocks={post.body} />
          </div>

          {post.tags?.length ? <ul className="postTags" aria-label="Article topics">{post.tags.map(tag => <li key={tag}>{tag}</li>)}</ul> : null}

          {post.references && post.references.length > 0 && <section className="articleReferences" aria-labelledby="references-heading"><h2 id="references-heading">Sources and further reading</h2><ul>{post.references.map(reference => <li key={reference.url}><a href={reference.url} rel="noopener">{reference.title}</a></li>)}</ul></section>}
          <ArticleAdvertisingBoundary pathname={`/blog/${post.slug}`} contentState="published" />
          <aside className="articleToolCta" aria-label="Try these tools">
            <h2>Put this guide into practice</h2>
            <p>Choose a tool and process your files on your own device.</p>
            <div>{tools.map(slug => <Link prefetch={false} key={slug} href={`/${slug}`}>{getTool(slug)?.title}<Icon name="arrow" /></Link>)}</div>
          </aside>
        </article>

        <aside className="articleSidebar" aria-label="Article navigation">
          <div className="articleSidebarInner">
            {toc.length > 0 && <ArticleToc entries={toc} variant="sidebar" />}
            <nav className="sidebarCard sidebarTools" aria-labelledby="sidebar-tools-heading">
              <p id="sidebar-tools-heading" className="sidebarHeading">Tools for this guide</p>
              <ul>{tools.map(slug => <li key={slug}><Link prefetch={false} href={`/${slug}`}>{getTool(slug)?.title}<Icon name="arrow" /></Link></li>)}</ul>
            </nav>
          </div>
        </aside>
      </div>

      <nav className="postRelatedGrid" aria-labelledby="more-posts">
        <div className="sectionHeading">
          <h2 id="more-posts">Related guides</h2>
          <Link prefetch={false} className="textLink" href="/blog">All guides<Icon name="arrow" /></Link>
        </div>
        <ul>
          {others.map((other) => (
            <li key={other.slug}>
              <Link prefetch={false} href={`/blog/${other.slug}`}>
                <div className="postCardArt"><PostCover post={other} decorative sizes="(max-width: 640px) calc(100vw - 40px), 360px" /></div>
                <span className="articleCategory">{postCategory(other)}</span>
                <strong>{other.title}</strong>
                <small><time dateTime={postUpdatedDate(other)}>Updated {postDateLabel(postUpdatedDate(other))}</time> · {other.readingTime} read</small>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <p className="postFooter">
        <Link prefetch={false} className="textLink" href="/blog">
          <Icon name="arrow-left" />All posts
        </Link>
      </p>
    </div>
  )
}
