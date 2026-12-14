import type { BlogPost } from '@/lib/blog'
import { postImage } from '@/lib/blog'
import { coverSrcSet } from '@/lib/blog-covers'
import { stockBlogFigure } from '@/lib/stock-blog-art'
import BlogImage from './BlogImage'

/**
 * One cover renderer for cards, the article hero and related links. Stock
 * illustrations keep their reviewed responsive set; uploaded covers use their
 * hash-bound derivatives when present and otherwise the authored file.
 */
export default function PostCover({ post, sizes, priority = false, decorative = false }: {
  post: Pick<BlogPost, 'featuredImage' | 'figure'>
  sizes: string
  priority?: boolean
  decorative?: boolean
}) {
  const image = postImage(post as BlogPost)
  const alt = decorative ? '' : image.alt
  const stock = post.featuredImage ? stockBlogFigure(image.src) : post.figure
  if (stock) return <BlogImage figure={stock} sizes={sizes} priority={priority} alt={alt} fallbackSrc={post.featuredImage ? image.src : undefined} />
  const srcSet = coverSrcSet(image.src)
  return (
    // Static export serves pre-encoded files; next/image optimization is disabled site-wide.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image.src}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      width={1200}
      height={675}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding={priority ? 'sync' : 'async'}
    />
  )
}
