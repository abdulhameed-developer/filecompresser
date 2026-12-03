import { createElement as h, useRef, useState } from 'react'
import { useCMS, wrapFieldsWithMeta } from 'tinacms'
import { EDITORIAL_IMAGE_ACCEPT, validateEditorialUpload } from '../lib/editorial-upload.mjs'
import { tinaEditorialImagePath } from './media-paths.mjs'
import { editorialMediaMessage } from './media-policy.mjs'

/** Supported field-plugin replacement. Media selection/upload still uses
 * Tina's normal media manager/store; no package patch or DOM mutation.
 */
export function accessibleImagePlugin(plugin) {
  const Component = wrapFieldsWithMeta(function AccessibleImageField({ input, field, form }) {
    const cms = useCMS(), picker = useRef(null), busy = useRef(false)
    const [uploading, setUploading] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('')
    const label = typeof field.label === 'string' ? field.label : 'Image'
    const select = media => {
      const item = Array.isArray(media) ? media[0] : media
      let value
      try { value = typeof cms.media.store?.parse === 'function' ? cms.media.store.parse(item) : item?.src }
      catch { setError('The image library returned an incomplete selection. Refresh it and choose an existing image; your current selection is unchanged.'); return }
      try {
        tinaEditorialImagePath(value)
        input.onChange(value); setError(''); setNotice('Image selected. Save this record to keep its image reference.')
      } catch (failure) { setError(failure.message) }
    }
    const open = () => {
      try { cms.media.open({ allowDelete: true, directory: field.uploadDir?.(form.getState().values) || '', accept: field.accept, onSelect: select }) }
      catch { setError('The image library could not be opened. Reload the editor and sign in again if asked; your current selection is unchanged.') }
    }
    const upload = async files => {
      if (busy.current) return
      if (files.length !== 1) { setError('Choose one image at a time.'); return }
      busy.current = true; setUploading(true); setError(''); setNotice('')
      let file
      try { file = await validateEditorialUpload(files[0]) }
      catch (failure) { setError(failure.message); busy.current = false; setUploading(false); if (picker.current) picker.current.value = ''; return }
      try {
        const [media] = await cms.media.persist([{ directory: field.uploadDir?.(form.getState().values) || '', file }])
        if (!media) throw new Error('The upload result is unknown.')
        select(media)
      } catch (failure) { setError(editorialMediaMessage(failure)) }
      finally { busy.current = false; setUploading(false); if (picker.current) picker.current.value = '' }
    }
    const buttonStyle = { minHeight: 36, padding: '6px 12px', border: '1px solid #cbd5e1', borderRadius: 6, background: '#fff', color: '#1e293b', cursor: 'pointer' }
    const errorId = `${input.name}-upload-error`
    return h('div', { onDragOver: event => { if (Array.from(event.dataTransfer?.types || []).includes('Files')) event.preventDefault() }, onDrop: event => { const files = Array.from(event.dataTransfer?.files || []); if (files.length) { event.preventDefault(); void upload(files) } }, style: { maxWidth: '100%' }, 'aria-busy': uploading },
      h('input', { ref: picker, id: input.name, type: 'file', tabIndex: -1, accept: EDITORIAL_IMAGE_ACCEPT, disabled: uploading, 'aria-label': `Upload ${label}`, 'aria-describedby': error ? errorId : undefined, style: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }, onChange: event => { if (event.target.files?.length) void upload([...event.target.files]) } }),
      h('button', { type: 'button', disabled: uploading, onClick: open, onFocus: input.onFocus, onBlur: input.onBlur, 'aria-label': `Choose ${label}`, 'aria-describedby': error ? errorId : undefined, style: { ...buttonStyle, display: 'block', maxWidth: '100%', padding: 8 } }, input.value ? h('img', { src: input.value, alt: '', style: { display: 'block', maxWidth: '100%', maxHeight: 256, borderRadius: 4, objectFit: 'contain' } }) : 'Choose an image from the library'),
      h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 } },
        h('button', { type: 'button', disabled: uploading, style: buttonStyle, onClick: () => picker.current?.click() }, uploading ? 'Uploading image…' : 'Upload new image'),
        field.clearable && input.value && h('button', { type: 'button', disabled: uploading, style: buttonStyle, 'aria-label': `Remove ${label}`, onClick: () => { input.onChange(''); setError('') } }, 'Remove image')),
      error && h('p', { id: errorId, role: 'alert', style: { marginTop: 8, color: '#a33322', fontSize: 14 } }, error),
      h('p', { role: 'status', 'aria-live': 'polite', style: { marginTop: 8, color: '#475569', fontSize: 13 } }, uploading ? 'Uploading and checking the image. Wait before saving this record.' : notice),
      h('p', { style: { marginTop: 8, color: '#475569', fontSize: 13 } }, 'JPG, PNG, WebP, GIF or AVIF · up to 10 MiB. Choose a new file instead of replacing a shared image in place.'))
  })
  return { ...plugin, Component }
}
