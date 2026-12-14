import { TOOLS } from '@/lib/tools'
import { postsByDate, postCategory } from '@/lib/blog'
import { DEFAULT_DESCRIPTION, SITE_NAME, SITE_URL } from '@/lib/seo'

export const dynamic = 'force-static'

/**
 * A plain-text map of the site for language-model tools (llmstxt.org format).
 * Everything here is generated from the same tool definitions and published
 * articles as the pages themselves, so it cannot drift from what visitors see.
 */
export function GET() {
  const line = (title: string, path: string, note?: string) => `- [${title}](${SITE_URL}${path})${note ? `: ${note}` : ''}`
  const posts = postsByDate()
  const body = [
    `# ${SITE_NAME}`,
    '',
    `> ${DEFAULT_DESCRIPTION}`,
    '',
    'Files are processed in the visitor\'s browser by the public tools; they are not uploaded to the site\'s servers for compression. See the privacy policy for what the site itself does record.',
    '',
    '## Tools',
    '',
    ...TOOLS.map(tool => line(tool.title, `/${tool.slug}`, tool.description)),
    '',
    '## Guides',
    '',
    ...posts.map(post => line(post.title, `/blog/${post.slug}`, `${postCategory(post)}. ${post.description}`)),
    '',
    '## About',
    '',
    line('About', '/about'),
    line('Privacy policy', '/privacy'),
    line('Terms of use', '/terms'),
    line('Contact', '/contact'),
    '',
  ].join('\n')

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    },
  })
}
