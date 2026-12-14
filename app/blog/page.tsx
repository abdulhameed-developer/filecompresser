import type { Metadata } from 'next'
import Link from 'next/link'
import { categorySlug, postCategories, postCategory, postImage, postsByDate } from '@/lib/blog'
import { postDateLabel, postUpdatedDate } from '@/lib/blog-dates'
import { absoluteUrl, breadcrumbJsonLd, jsonLdScript, webPageJsonLd, SITE_NAME } from '@/lib/seo'
import { BLOG_ART } from '@/lib/blog-art'
import ManagedPageSections from '@/components/ManagedPageSections'
import PostCover from '@/components/PostCover'
import BlogFilter from '@/components/BlogFilter'
import { getManagedPage, managedPageMetadata } from '@/lib/managed-pages'
import '../blog.css'

export function generateMetadata(): Metadata {
  const metadata = managedPageMetadata('blog')
  const image = { url: absoluteUrl('/blog/formattree.jpg'), width: 1200, height: 800, alt: BLOG_ART.formattree.alt }
  return { ...metadata, openGraph: { ...metadata.openGraph, images: [image] }, twitter: { ...metadata.twitter, images: [image] } }
}

export default function BlogIndexPage() {
  const page = getManagedPage('blog')
  const posts = postsByDate()
  const categories = postCategories(posts)
  const structuredData = [
    webPageJsonLd({ name: `${SITE_NAME} blog`, description: page.seoDescription, path: '/blog' }),
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Blog', path: '/blog' },
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'Blog',
      name: `${SITE_NAME} blog`,
      description: page.seoDescription,
      url: absoluteUrl('/blog'),
      inLanguage: 'en',
      blogPost: posts.map((post) => ({
        '@type': 'BlogPosting',
        headline: post.title,
        url: absoluteUrl(`/blog/${post.slug}`),
        datePublished: post.date,
        dateModified: post.updated ?? post.date,
        image: absoluteUrl(postImage(post).src),
        articleSection: postCategory(post),
      })),
    },
  ]

  return (
    <div className="blogPage blogIndex">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(structuredData) }}
      />

      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link prefetch={false} href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Blog</span>
      </nav>

      <div className="blogIndexHeader">
        <div className="sectionLabel">{page.label}</div>
        <h1>{page.title}</h1>
        <p className="toolIntro">{page.introduction}</p>
      </div>

      {posts.length === 0 ? (
        <p className="blogEmpty">No published guides yet. <Link prefetch={false} href="/#tools">Explore the file tools</Link>.</p>
      ) : (
        <BlogFilter categories={categories} total={posts.length}>
          <ul className="postList blogGrid">
            {posts.map((post, index) => (
              <li key={post.slug} className="postCard" data-topic={categorySlug(postCategory(post))}>
                <Link prefetch={false} className="postCardLink" href={`/blog/${post.slug}`}>
                  <div className="postCardArt">
                    <PostCover post={post} priority={index === 0} sizes={index === 0 ? '(max-width: 760px) calc(100vw - 40px), 600px' : '(max-width: 640px) calc(100vw - 40px), (max-width: 1040px) 45vw, 360px'} />
                  </div>
                  <div className="postCardBody">
                    <span className="articleCategory">{postCategory(post)}</span>
                    <h2>{post.title}</h2>
                    <p>{post.description}</p>
                    <div className="postMeta">
                      <time className="postMetaUnit postMetaDate" dateTime={postUpdatedDate(post)}>Updated {postDateLabel(postUpdatedDate(post))}</time>
                      <span className="postMetaUnit">{post.readingTime} read</span>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </BlogFilter>
      )}
      <ManagedPageSections sections={page.sections} />
    </div>
  )
}
