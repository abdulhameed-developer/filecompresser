import { createElement as h, useRef, useState } from 'react'
import { useCMS, wrapFieldsWithMeta } from 'tinacms'
import { EDITORIAL_IMAGE_ACCEPT, validateEditorialUpload } from '../lib/editorial-upload.mjs'
import { tinaEditorialImagePath } from './media-paths.mjs'

/** Supported field-plugin replacement. Media selection/upload still uses
 * Tina's normal media manager/store; no package patch or DOM mutation.
 */
export function accessibleImagePlugin(plugin) {
  const Component = wrapFieldsWithMeta(function AccessibleImageField({ input, field, form }) {
    const cms = useCMS(), picker = useRef(null)
    const [uploading, setUploading] = useState(false), [error, setError] = useState('')
    const label = typeof field.label === 'string' ? field.label : 'Image'
    const select = media => {
      const item = Array.isArray(media) ? media[0] : media
      const value = typeof cms.media.store?.parse === 'function' ? cms.media.store.parse(item) : item?.src
      try {
        tinaEditorialImagePath(value)
        input.onChange(value); setError('')
      } catch (failure) { setError(failure.message) }
    }
    const open = () => cms.media.open({ allowDelete: true, directory: field.uploadDir?.(form.getState().values) || '', accept: field.accept, onSelect: select })
    const upload = async files => {
      if (uploading) return
      if (files.length !== 1) { setError('Choose one image at a time.'); return }
      setUploading(true); setError('')
      let file
      try { file = await validateEditorialUpload(files[0]) }
      catch (failure) { setError(failure.message); setUploading(false); if (picker.current) picker.current.value = ''; return }
      try {
        const [media] = await cms.media.persist([{ directory: field.uploadDir?.(form.getState().values) || '', file }])
        if (!media) throw new Error('The upload did not return an image. Try again; your existing image is unchanged.')
        select(media)
      } catch { setError('The image could not be uploaded. Check its format, 10 MiB limit and the selected review branch, then try again. Your existing image is unchanged.') }
      finally { setUploading(false); if (picker.current) picker.current.value = '' }
    }
    const buttonStyle = { minHeight: 36, padding: '6px 12px', border: '1px solid #cbd5e1', borderRadius: 6, background: '#fff', color: '#1e293b', cursor: 'pointer' }
    const errorId = `${input.name}-upload-error`
    return h('div', { onDragOver: event => { if (event.dataTransfer?.types?.includes('Files')) event.preventDefault() }, onDrop: event => { event.preventDefault(); void upload([...event.dataTransfer.files]) }, style: { maxWidth: '100%' }, 'aria-busy': uploading },
      h('input', { ref: picker, id: input.name, type: 'file', tabIndex: -1, accept: EDITORIAL_IMAGE_ACCEPT, disabled: uploading, 'aria-label': `Upload ${label}`, 'aria-describedby': error ? errorId : undefined, style: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }, onChange: event => { if (event.target.files?.length) void upload([...event.target.files]) } }),
      h('button', { type: 'button', disabled: uploading, onClick: open, onFocus: input.onFocus, onBlur: input.onBlur, 'aria-label': `Choose ${label}`, 'aria-describedby': error ? errorId : undefined, style: { ...buttonStyle, display: 'block', maxWidth: '100%', padding: 8 } }, input.value ? h('img', { src: input.value, alt: '', style: { display: 'block', maxWidth: '100%', maxHeight: 256, borderRadius: 4, objectFit: 'contain' } }) : 'Choose an image from the library'),
      h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 } },
        h('button', { type: 'button', disabled: uploading, style: buttonStyle, onClick: () => picker.current?.click() }, uploading ? 'Uploading image…' : 'Upload new image'),
        field.clearable && input.value && h('button', { type: 'button', disabled: uploading, style: buttonStyle, 'aria-label': `Remove ${label}`, onClick: () => { input.onChange(''); setError('') } }, 'Remove image')),
      error && h('p', { id: errorId, role: 'alert', style: { marginTop: 8, color: '#a33322', fontSize: 14 } }, error),
      h('p', { style: { marginTop: 8, color: '#475569', fontSize: 13 } }, 'JPG, PNG, WebP, GIF or AVIF · up to 10 MiB. Choose a new file instead of replacing a shared image in place.'))
  })
  return { ...plugin, Component }
}
