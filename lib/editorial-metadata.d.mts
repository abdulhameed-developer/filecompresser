export const EDITORIAL_SEO_LIMITS: Readonly<Record<string, number>>
export function editorialSeoText(value: unknown, key: string, options?: { required?: boolean }): string
export function editorialDate(value: unknown, options?: { optional?: boolean; published?: boolean; now?: Date }): string | undefined
