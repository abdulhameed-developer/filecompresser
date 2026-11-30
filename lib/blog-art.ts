import type { FigureId } from './blog'
import { BLOG_TOOL_FALLBACKS } from './blog-related-tools.mjs'
export const BLOG_ART: Record<FigureId, { alt: string; category: string; tools: string[] }> = {
  pipeline: { alt: 'Paper files passing through a small processing machine inside a sculpted browser window.', category: 'Behind the tools', tools: [...BLOG_TOOL_FALLBACKS.pipeline] },
  sizebars: { alt: 'A brass scale comparing a paper stack with a compact folded file.', category: 'File size explained', tools: [...BLOG_TOOL_FALLBACKS.sizebars] },
  qualitycurve: { alt: 'Three botanical image tiles with different levels of detail beside a quality dial.', category: 'Practical guide', tools: [...BLOG_TOOL_FALLBACKS.qualitycurve] },
  dataflow: { alt: 'A file protected by a glass screen inside a laptop-shaped courtyard.', category: 'Privacy', tools: [...BLOG_TOOL_FALLBACKS.dataflow] },
  formattree: { alt: 'Photographic, transparent and compact file sculptures beside a browser doorway.', category: 'Format guide', tools: [...BLOG_TOOL_FALLBACKS.formattree] },
}
export const articleImage = (id: FigureId, social = false) => `/blog/${id}.${social ? 'jpg' : 'webp'}`
