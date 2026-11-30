export const EDITORIAL_TOOL_OPTIONS: { value: string; label: string }[]
export const BLOG_TOOL_FALLBACKS: Readonly<Record<'pipeline' | 'sizebars' | 'qualitycurve' | 'dataflow' | 'formattree', readonly string[]>>
export function editorialRelatedToolSlugs(value: unknown): string[]
export function resolvePostRelatedToolSlugs(post: { figure: string; relatedTools?: unknown }): string[]
