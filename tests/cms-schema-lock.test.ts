import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { collections } from '../tina/collections.mjs'

type SchemaField = { name: string; fields?: SchemaField[]; templates?: { name: string; fields: SchemaField[] }[]; [key: string]: unknown }
type Collection = SchemaField & { path: string; label: string; format: string; match: unknown }
function contract(schemas: Collection[]) {
  const entries: Record<string, unknown> = {}
  const fields = (items: SchemaField[], prefix: string) => {
    for (const item of items) {
      const key = `${prefix}.${item.name}`
      entries[key] = Object.fromEntries(['name', 'label', 'type', 'list', 'required', 'isTitle', 'description', 'options'].filter(name => item[name] !== undefined).map(name => [name, item[name]]))
      if (item.fields) fields(item.fields, key)
      for (const template of item.templates ?? []) fields(template.fields, `${key}<${template.name}>`)
    }
  }
  for (const schema of schemas) {
    entries[schema.name] = { name: schema.name, path: schema.path, label: schema.label, format: schema.format, match: schema.match }
    fields(schema.fields ?? [], schema.name)
  }
  return entries
}

describe('committed TinaCloud schema artifact', () => {
  it('matches every registered source field and publication-required flag', () => {
    const lock = JSON.parse(readFileSync('tina/tina-lock.json', 'utf8'))
    expect(contract(lock.schema.collections)).toEqual(contract(collections as unknown as Collection[]))
  })
  it('does not carry isolated-editor endpoints or credentials into the cloud schema', () => {
    const source = readFileSync('tina/tina-lock.json', 'utf8'), lock = JSON.parse(source)
    expect(source).not.toMatch(/localhost|127\.0\.0\.1|contentApiUrlOverride|TINA_TOKEN|gh[pousr]_|github_pat_/i)
    expect(Object.keys(lock).sort()).toEqual(['graphql', 'lookup', 'schema'])
  })
})
