import { createElement as h, useEffect, useRef, useState } from 'react'
import { useCMS, wrapFieldsWithMeta } from 'tinacms'
import { getIn } from 'final-form'
import { EDITORIAL_IMAGE_ACCEPT, validateEditorialUpload } from '../lib/editorial-upload.mjs'
import { tinaEditorialImagePath } from './media-paths.mjs'
import { editorialMediaMessage } from './media-policy.mjs'

/** Supported field-plugin replacement. Media selection/upload still uses
 * Tina's normal media manager/store; no package patch or DOM mutation.
 */
export function accessibleImagePlugin(plugin) {
  const Component = wrapFieldsWithMeta(function AccessibleImageField({ input, field, form }) {
    const cms = useCMS(), picker = useRef(null), busy = useRef(false), mounted = useRef(true), current = useRef({ input, form })
    current.current = { input, form }
    useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
    const [uploading, setUploading] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('')
    const label = typeof field.label === 'string' ? field.label : 'Image'
    const selection = () => ({ form: current.current.form, name: current.current.input.name, value: getIn(current.current.form.getState().values, current.current.input.name) })
    const select = (media, expected) => {
      if (!mounted.current) return
      const item = Array.isArray(media) ? media[0] : media
      let value
      try { value = typeof cms.media.store?.parse === 'function' ? cms.media.store.parse(item) : item?.src }
      catch { setError('The image library returned an incomplete selection. Refresh it and choose an existing image; your current selection is unchanged.'); return }
      try {
        tinaEditorialImagePath(value)
        if (expected) {
          const actual = selection()
          if (actual.form !== expected.form || actual.name !== expected.name || !Object.is(actual.value, expected.value)) {
            setError(''); setNotice('Uploaded to the image library. Your current image selection was kept. Choose the uploaded image from the library if needed.'); return
          }
        }
        current.current.input.onChange(value); setError(''); setNotice('Image selected. Save this record to keep its image reference.')
      } catch (failure) { setError(failure.message) }
    }
    const open = () => {
      try { const expected = selection(); cms.media.open({ allowDelete: true, directory: field.uploadDir?.(form.getState().values) || '', accept: field.accept, onSelect: media => select(media, expected) }) }
      catch { setError('The image library could not be opened. Reload the editor and sign in again if asked; your current selection is unchanged.') }
    }
    const upload = async files => {
      if (busy.current) return
      if (files.length !== 1) { setError('Choose one image at a time.'); return }
      busy.current = true; setUploading(true); setError(''); setNotice('')
      let file, expected
      try { expected = selection(); file = await validateEditorialUpload(files[0]) }
      catch (failure) { if (mounted.current) { setError(failure.message); setUploading(false) }; busy.current = false; if (picker.current) picker.current.value = ''; return }
      if (!mounted.current) { busy.current = false; return }
      try {
        const [media] = await cms.media.persist([{ directory: field.uploadDir?.(form.getState().values) || '', file }])
        if (!media) throw new Error('The upload result is unknown.')
        select(media, expected)
      } catch (failure) { if (mounted.current) setError(editorialMediaMessage(failure)) }
      finally { busy.current = false; if (mounted.current) setUploading(false); if (picker.current) picker.current.value = '' }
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
