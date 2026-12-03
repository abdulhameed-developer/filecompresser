import { redirectCollection } from './redirects.mjs'
import { editorialCollections, relatedToolsField } from './editorial.mjs'
import { managedPageCollection } from './managed-pages.mjs'
import { siteSettingsCollection } from './site-settings.mjs'
import { editorialFieldValidator, editorialUrlFieldValidator } from '../lib/editorial-markup.mjs'
import { withEditorialPolicy, registerEditorialCollections } from './editorial-policy.mjs'
import { tinaEditorialImageFieldValidator } from './media-paths.mjs'
import { editorialDate } from '../lib/editorial-metadata.mjs'

const htmlValidation = editorialFieldValidator({ htmlOnly: true })
const paragraphValidation = editorialFieldValidator({ literalHtml: true })
const inlineItems = { field: { component: 'text', validate: paragraphValidation } }
const linkValidation = editorialUrlFieldValidator()
const authorLinkValidation = editorialUrlFieldValidator({ required: false })
const referenceValidation = editorialUrlFieldValidator({ reference: true })

const figureOptions = [
  { value: 'pipeline', label: 'Compression pipeline' },
  { value: 'sizebars', label: 'File size comparison' },
  { value: 'qualitycurve', label: 'Image quality' },
  { value: 'dataflow', label: 'File privacy' },
  { value: 'formattree', label: 'File format choices' },
]

const textarea = (name, label, required = true) => ({
  type: 'string', name, label, required, ui: { component: 'textarea' },
})
const isIsoDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}
const publicationDateOrderError = values => {
  if (values?.published !== true || values?.archived === true) return
  if (isIsoDate(values.date) && isIsoDate(values.updated) && values.updated < values.date) return 'Last updated cannot be earlier than publication date.'
  for (const key of ['date', 'updated']) if (isIsoDate(values[key])) {
    try { editorialDate(values[key], { published: true }) } catch (error) { return `${key}: ${error.message}` }
  }
}
const date = (name, label, required = false) => ({
  type: 'string', name, label, required,
  description: 'Use YYYY-MM-DD, for example 2026-11-21.',
  ui: {
    validate(value, values = {}) {
      if (!value && !required) return
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return 'Use YYYY-MM-DD.'
      if (!isIsoDate(value)) return 'Enter a real calendar date.'
      return publicationDateOrderError({ ...values, [name]: value })
    },
  },
})
const seoFields = () => [
  { type: 'string', name: 'seoTitle', label: 'SEO title', description: 'Optional. Aim for a clear, specific title of around 50–60 characters. Empty uses the existing page title.' },
  { ...textarea('seoDescription', 'SEO description', false), description: 'Optional. Write a useful search summary, usually around 140–160 characters. Empty uses the existing description.' },
]
const postImageFields = (required = true) => [
  { type: 'image', name: 'src', label: 'Image', required, accept: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'], ui: { validate: tinaEditorialImageFieldValidator({ required }) }, description: 'Choose a shared-library image or upload a new raster file up to 10 MiB. Describe it in alternative text. A caption is optional. Check the review branch before uploading; do not delete images used by other pages.' },
  { type: 'string', name: 'alt', label: 'Alternative text', required, description: 'Describe the information a reader would miss without the image. Use a concise sentence, not a filename or a list of search terms.' },
  { type: 'string', name: 'caption', label: 'Caption', description: 'Optional visible explanation or source credit below the image. Use plain text; this does not replace alternative text.' },
]
const hasOptionalValues = value => value && Object.values(value).some(item => item !== undefined && item !== null && String(item).trim() !== '')
const nonBlank = value => typeof value === 'string' && value.trim() !== ''
const requiredForPublication = label => (value, values = {}) => {
  if (values.published === true && values.archived !== true && !nonBlank(value)) return `Complete ${label} before publishing; an unfinished draft can leave it empty.`
}
// Tina resolves the create form's path while the filename is still absent.
// Keep unusable input undefined; an empty string becomes the unmatched ".json".
// Manual parsing runs on each key: retain one trailing separator until the next
// word is typed. Title-generated slugs stay canonical; Save preflight rejects
// an unfinished manual filename ending with a separator.
const postFilename = value => typeof value === 'string' ? value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || undefined : undefined
const editingPostFilename = value => typeof value === 'string' && /[a-z0-9]/i.test(value) ? value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-/, '') : undefined
export const collections = [
  {
    name: 'post', label: 'Blog posts', path: 'content/posts', format: 'json', match: { include: '*' },
    ui: {
      filename: {
        showFirst: true,
        description: 'The article address. Use lowercase words separated by hyphens; keep it stable after publication. Saving a draft does not publish it.',
        parse: editingPostFilename,
        slugify: values => postFilename(values.title),
      },
      allowedActions: { create: true, delete: false, createNestedFolder: false },
    },
    defaultItem: () => ({ published: false, archived: false, date: '', readingTime: '', figure: 'pipeline', body: [] }),
    fields: [
      { type: 'boolean', name: 'published', label: 'Include in approved publication', description: 'Off keeps this article as a draft, out of public pages and sitemaps. On makes a completed article eligible for the next validated content batch. Save on content-review stores edits immediately; publication runs separately on the two-hour schedule.', ui: { validate(value, values = {}) { return publicationDateOrderError({ ...values, published: value }) } } },
      { type: 'boolean', name: 'archived', label: 'Archive on approved publication', description: 'Keeps the content file and removes the article from public pages after the next successful content batch. Update links to it and add an appropriate redirect for an old indexed address before saving.', ui: { validate(value, values = {}) { return publicationDateOrderError({ ...values, archived: value }) } } },
      { type: 'string', name: 'title', label: 'Post title', isTitle: true, required: true },
      { ...textarea('description', 'Short introduction', false), description: 'A concise explanation for readers. You can finish this in a draft; it is required before publication.', ui: { component: 'textarea', validate(value, values = {}) { if (values.published === true && values.archived !== true && (typeof value !== 'string' || !value.trim())) return 'Add the article introduction before publishing.' } } },
      { ...date('date', 'Original publication date'), description: 'Real first-publication date for search metadata, no later than today (UTC). It can stay empty in an unfinished draft. It is kept internally, not shown as a separate public date.', ui: { validate(value, values = {}) { const required = requiredForPublication('the original publication date')(value, values); if (required) return required; return date('date', 'Original publication date').ui.validate(value, values) } } },
      { ...date('updated', 'Last updated'), description: 'Use a real YYYY-MM-DD date, no later than today (UTC), after a substantive change or meaningful editorial review. Visitors see only this Updated date. If empty, the original date is the truthful fallback.' },
      { type: 'string', name: 'readingTime', label: 'Estimated reading time', ui: { validate: requiredForPublication('the reading-time estimate') }, description: 'A realistic estimate such as 5 min. Review it when the article changes; the CMS does not measure it automatically.' },
      { type: 'string', name: 'figure', label: 'Fallback illustration', options: figureOptions, ui: { validate: requiredForPublication('the fallback illustration') }, description: 'Used when there is no uploaded cover image. Choose it before publication; it can stay empty in an unfinished draft.' },
      {
        type: 'object', name: 'featuredImage', label: 'Featured image (optional)',
        description: 'Clear the image, alternative text and caption to use the fallback illustration.',
        ui: { validate(value) {
          if (!hasOptionalValues(value)) return
          if (!nonBlank(value.src) || !nonBlank(value.alt)) return 'Choose an image and add alternative text, or clear all fields to use the fallback.'
        } },
        fields: postImageFields(false),
      },
      { type: 'object', name: 'author', label: 'Author attribution', description: 'Leave all fields empty to use the configured site publisher.',
        ui: { validate(value) {
          if (!hasOptionalValues(value)) return
          if (!nonBlank(value.name)) return 'Add an author name, or clear every attribution field to use the site publisher.'
        } },
        fields: [
        { type: 'string', name: 'name', label: 'Author name' },
        { type: 'string', name: 'kind', label: 'Author type', options: ['Person', 'Organization'] },
        { type: 'string', name: 'url', label: 'Author page', ui: { validate: authorLinkValidation }, description: 'Optional site path, #section anchor or HTTPS address.' },
      ] },
      { type: 'string', name: 'category', label: 'Category', description: 'Optional topic label for this article. Keep labels consistent with the editorial plan; this field does not create a new page.' },
      { type: 'string', name: 'tags', label: 'Supporting topics', list: true, description: 'Optional short topic labels, one per row. Use natural terms that match the article; these are not keyword meta tags or a ranking promise.' },
      relatedToolsField('Choose the tools this article actually covers. These links appear below the article and are independent of its illustration. Leave the selection empty to keep the existing tool suggestions. Save on content-review; the links go live after the next successful content batch.'),
      ...seoFields(),
      {
        type: 'object', name: 'body', label: 'Article content', list: true,
        ui: { validate(value, values = {}) {
          if (values.published === true && values.archived !== true && (!Array.isArray(value) || value.length === 0)) return 'Add at least one content block before publishing this post.'
        } },
        templates: [
          { name: 'p', label: 'Paragraph', fields: [{ ...textarea('text', 'Paragraph text'), ui: { component: 'textarea', validate: paragraphValidation }, description: 'Add inline links as [link text](/page) or [link text](https://example.com). For HTML, choose the Safe HTML block.' }] },
          { name: 'html', label: 'Safe HTML', fields: [{ ...textarea('html', 'HTML content'), ui: { component: 'textarea', validate: htmlValidation }, description: 'Examples: &lt;p&gt;Text&lt;/p&gt;, &lt;ul&gt;&lt;li&gt;Item&lt;/li&gt;&lt;/ul&gt; and &lt;a href=&quot;/privacy&quot;&gt;Privacy&lt;/a&gt;. Also supports ol/li, br, strong/em, b/i, code and blockquote. The only attribute is a quoted href on a. Close tags in order. Scripts, styles and embeds are rejected.' }] },
          { name: 'h2', label: 'Section heading (H2)', fields: [{ type: 'string', name: 'text', label: 'Heading text', required: true }] },
          { name: 'h3', label: 'Subheading (H3)', fields: [{ type: 'string', name: 'text', label: 'Heading text', required: true }] },
          { name: 'ul', label: 'Bullet list', fields: [{ type: 'string', name: 'items', label: 'List items', list: true, required: true, ui: inlineItems, description: 'One item per row. Links use [link text](/page) or a complete HTTPS address.' }] },
          { name: 'ol', label: 'Numbered list', fields: [{ type: 'string', name: 'items', label: 'List items', list: true, required: true, ui: inlineItems, description: 'One item per row. Links use [link text](/page) or a complete HTTPS address.' }] },
          { name: 'link', label: 'Link', fields: [{ type: 'string', name: 'text', label: 'Link text', required: true }, { type: 'string', name: 'href', label: 'Destination', required: true, ui: { validate: linkValidation }, description: 'A site path such as /image-compressor, a #section anchor, or a complete HTTPS address.' }] },
          { name: 'image', label: 'Uploaded image', fields: postImageFields() },
          { name: 'table', label: 'Data table', fields: [
            { type: 'string', name: 'caption', label: 'Table caption' },
            { type: 'string', name: 'columns', label: 'Column headings', list: true, required: true },
            { type: 'object', name: 'rows', label: 'Rows', list: true, required: true, fields: [{ type: 'string', name: 'cells', label: 'Cells (one for each column)', list: true, required: true, ui: inlineItems }] },
          ] },
          { name: 'callout', label: 'Highlighted note', fields: [{ type: 'string', name: 'title', label: 'Note title', required: true }, { ...textarea('text', 'Note text'), ui: { component: 'textarea', validate: paragraphValidation }, description: 'Inline links are supported. HTML is displayed as text.' }] },
          { name: 'figure', label: 'Illustration', fields: [
            { type: 'string', name: 'figure', label: 'Illustration', options: figureOptions, required: true },
            {
              type: 'string', name: 'caption', label: 'Caption',
              // Tina selects identically named scalar fields together across
              // body templates. Keep GraphQL nullability aligned with image
              // and table captions, while requiring illustration captions in
              // the editor and the published-content reader.
              ui: { validate(value) {
                if (!nonBlank(value)) return 'Add a caption for this illustration.'
              } },
            },
          ] },
        ],
      },
      {
        type: 'object', name: 'references', label: 'Further reading', list: true,
        fields: [{ type: 'string', name: 'title', label: 'Link title', required: true }, { type: 'string', name: 'url', label: 'HTTP(S) address', required: true, ui: { validate: referenceValidation } }],
      },
    ],
  },
  ...editorialCollections,
  managedPageCollection,
  siteSettingsCollection,
  redirectCollection,
].map(withEditorialPolicy)
registerEditorialCollections(collections)
