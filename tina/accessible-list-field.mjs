import { createElement as h, useEffect, useRef } from 'react'
import { wrapFieldsWithMeta } from 'tinacms'

const buttonStyle = { minHeight: 36, minWidth: 36, padding: '6px 8px', border: '1px solid #cbd5e1', borderRadius: 6, background: '#fff', color: '#334155', cursor: 'pointer' }
const controlStyle = disabled => ({ ...buttonStyle, opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' })
const icon = direction => h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: direction === 'up' ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6' }))
const scalarList = field => field.type === 'string' && !field.options && !field.field?.options && [undefined, 'text', 'textarea'].includes(field.field?.component)

/** Supported scalar-list field replacement. Invalid native list rows trigger a
 * metadata/validation render loop in the installed editor. Keep ordinary array
 * updates and existing validators without registering generated child fields.
 */
export function accessibleListPlugin(plugin) {
  const emptyList = []
  const EditableList = wrapFieldsWithMeta(function EditableStringList({ input, field, form, meta }) {
    const controls = useRef(new Map()), pendingFocus = useRef(null)
    const validArray = input.value === undefined || input.value === null || Array.isArray(input.value)
    const items = Array.isArray(input.value) ? input.value : []
    const label = typeof field.label === 'string' ? field.label : 'List'
    const disabled = field.disabled === true || field.readOnly === true || meta?.submitting === true
    const maximum = Number.isFinite(field.max) ? field.max : Infinity
    const minimum = Number.isFinite(field.min) ? field.min : 0
    const fixedLength = Number.isFinite(field.min) && field.min === field.max
    const change = (next, focus = null) => { pendingFocus.current = focus; input.onChange(next) }
    useEffect(() => {
      if (pendingFocus.current === null) return
      const target = controls.current.get(pendingFocus.current)
      pendingFocus.current = null
      ;(target?.disabled ? controls.current.get('list') : target)?.focus()
    })
    const validate = value => {
      if (typeof value !== 'string') return 'Enter text or remove this item.'
      return field.field?.validate?.(value, form.getState().values)
    }
    const move = (index, offset) => {
      const next = [...items], target = index + offset
      if (target < 0 || target >= next.length) return
      ;[next[index], next[target]] = [next[target], next[index]]
      change(next, target)
    }
    const add = () => {
      const value = typeof field.defaultItem === 'function' ? field.defaultItem() : field.defaultItem ?? ''
      if (field.addItemBehavior === 'prepend') change([value, ...items], 0)
      else change([...items, value], items.length)
    }
    return h('div', { ref: node => { if (node) controls.current.set('list', node); else controls.current.delete('list') }, role: 'group', 'aria-label': label, tabIndex: -1, 'aria-disabled': disabled || undefined, style: { minWidth: 0 } },
      !validArray && h('p', { role: 'alert', style: { color: '#a33322' } }, 'This list could not be read. Reopen the record or ask the owner to restore its list; no content was changed.'),
      items.length === 0 && validArray && h('p', { style: { color: '#64748b', fontSize: 14, marginBottom: 8 } }, 'No items yet. Add one item per row.'),
      items.map((value, index) => {
        const id = index === 0 ? input.name : `${input.name}.${index}`, error = validate(value)
        const errorId = `${id}-error`
        const tag = field.field?.component === 'textarea' ? 'textarea' : 'input'
        const { label: itemLabel, ...itemProps } = field.itemProps?.(value) || {}
        return h('div', { ...itemProps, key: index, style: { marginBottom: 12, ...itemProps.style } },
          h('label', { htmlFor: id, style: { display: 'block', marginBottom: 4, color: '#475569', fontSize: 13 } }, typeof itemLabel === 'string' && itemLabel ? itemLabel : `Item ${index + 1}`),
          h('div', { style: { display: 'flex', alignItems: 'start', gap: 8, minWidth: 0 } },
            h(tag, { id, ref: node => { if (node) controls.current.set(index, node); else controls.current.delete(index) }, type: tag === 'input' ? 'text' : undefined,
              value: typeof value === 'string' ? value : String(value ?? ''), disabled, rows: tag === 'textarea' ? 3 : undefined,
              'aria-label': `${label}, item ${index + 1}`, 'aria-invalid': Boolean(error), 'aria-describedby': error ? errorId : undefined,
              onFocus: input.onFocus, onBlur: input.onBlur, onChange: event => change(items.map((item, at) => at === index ? event.target.value : item)),
              style: { boxSizing: 'border-box', minWidth: 0, width: '100%', minHeight: 40, flex: '1 1 0', padding: '8px 10px', border: `1px solid ${error ? '#be4b3a' : '#cbd5e1'}`, borderRadius: 6, background: disabled ? '#f8fafc' : '#fff', color: '#334155', font: 'inherit', resize: tag === 'textarea' ? 'vertical' : undefined } }),
            h('div', { style: { display: 'flex', gap: 4, flexWrap: 'wrap', maxWidth: 76, flex: '0 0 76px' } },
              h('button', { type: 'button', style: controlStyle(disabled || index === 0), disabled: disabled || index === 0, 'aria-label': `Move ${label} item ${index + 1} up`, onClick: () => move(index, -1) }, icon('up')),
              h('button', { type: 'button', style: controlStyle(disabled || index === items.length - 1), disabled: disabled || index === items.length - 1, 'aria-label': `Move ${label} item ${index + 1} down`, onClick: () => move(index, 1) }, icon('down')),
              (!fixedLength || items.length > minimum) && h('button', { type: 'button', style: { ...controlStyle(disabled || items.length <= minimum), width: '100%', fontSize: 12 }, disabled: disabled || items.length <= minimum, 'aria-label': `Remove ${label} item ${index + 1}`, onClick: () => change(items.filter((_, at) => at !== index), items.length === 1 ? 'add' : Math.min(index, items.length - 2)) }, 'Remove'))),
          error && h('p', { id: errorId, role: 'alert', style: { marginTop: 4, marginBottom: 0, color: '#a33322', fontSize: 13, whiteSpace: 'normal' } }, error))
      }),
      h('button', { id: items.length === 0 ? input.name : undefined, ref: node => { if (node) controls.current.set('add', node); else controls.current.delete('add') }, type: 'button', style: { ...controlStyle(disabled || !validArray || items.length >= maximum), minHeight: 40 }, disabled: disabled || !validArray || items.length >= maximum, 'aria-label': `Add item to ${label}`, onClick: add }, 'Add item'))
  })
  function Component(props) {
    return h(scalarList(props.field) ? EditableList : plugin.Component, props)
  }
  function format(value, name, field) {
    // Final Form otherwise presents absent arrays as empty text, and even an
    // identity formatter presents null as text. Keep legal absence distinct
    // from malformed stored strings without changing the form's source value.
    if (scalarList(field)) return value ?? emptyList
    return plugin.format ? plugin.format(value, name, field) : value === undefined ? '' : value
  }
  return { ...plugin, Component, format }
}
