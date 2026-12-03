import { defineConfig, TextFieldPlugin, TextareaFieldPlugin, ImageFieldPlugin, ListFieldPlugin } from 'tinacms'
import { collections } from './collections.mjs'
import { accessibleImagePlugin } from './accessible-image-field.mjs'
import { accessibleListPlugin } from './accessible-list-field.mjs'
import { editorialMediaManager } from './media-policy.mjs'
import { accessibleTextPlugin } from './accessible-fields.mjs'
import { installAuthoringSession } from './authoring-session.mjs'
import { authoringSessionFieldPlugin } from './authoring-session-ui.mjs'

// Content is built from Git. Visitors never need a Tina account or API request.
export default defineConfig({
  branch: process.env.NEXT_PUBLIC_TINA_BRANCH || 'main',
  clientId: process.env.NEXT_PUBLIC_TINA_CLIENT_ID,
  token: process.env.TINA_TOKEN,
  build: { publicFolder: 'public', outputFolder: 'admin' },
  telemetry: 'disabled',
  cmsCallback: cms => {
    cms.flags.set('branch-switcher', true)
    installAuthoringSession(cms)
    cms.media = editorialMediaManager(cms)
    cms.fields.add(authoringSessionFieldPlugin(accessibleTextPlugin(TextFieldPlugin)))
    cms.fields.add(authoringSessionFieldPlugin(accessibleTextPlugin(TextareaFieldPlugin)))
    cms.fields.add(authoringSessionFieldPlugin(accessibleImagePlugin(ImageFieldPlugin)))
    cms.fields.add(authoringSessionFieldPlugin(accessibleListPlugin(ListFieldPlugin)))
    return cms
  },
  media: {
    accept: 'image/jpeg,image/png,image/webp,image/gif,image/avif',
    tina: { publicFolder: 'public', mediaRoot: 'uploads', static: false },
  },
  schema: { collections },
})
