'use client'

import { useEffect, useId, useMemo, useState } from 'react'
import { createCancelSignal } from '@/lib/types'
import type { ImageSourceProbe } from '@/lib/engines/image'

interface OutputFormatPickerProps {
  file: File
  /** Stable list lets transparency be checked across the entire batch. */
  files?: File[]
  value: string
  outputPolicy?: string
  /** Expensive alpha decoding is needed only while configuring a conversion. */
  enabled?: boolean
  onChange: (value: string) => void
  onCheckingChange?: (checking: boolean) => void
  onProbesChange?: (probes: ImageSourceProbe[]) => void
}
export default function OutputFormatPicker({
  file,
  files,
  value,
  outputPolicy,
  enabled = true,
  onChange,
  onCheckingChange,
  onProbesChange,
}: OutputFormatPickerProps) {
  const id = useId()
  const inputs = useMemo(() => files?.length ? files : [file], [file, files])
  const [checked, setChecked] = useState<{ inputs: File[]; formats: string[] } | null>(null)
  const selectionChecked = checked?.inputs === inputs
  const available = useMemo(() => checked?.inputs === inputs ? checked.formats : [], [checked, inputs])
  const checking = enabled && !selectionChecked
  const [message, setMessage] = useState('')
  useEffect(() => { onCheckingChange?.(checking) }, [checking, onCheckingChange])

  useEffect(() => {
    if (!enabled || selectionChecked) return
    let current = true
    const signal = createCancelSignal()
    void (async () => {
      try {
        const { availableOutputFormats } = await import('@/lib/engines/image')
        let formats = ['jpeg', 'png', 'webp']
        const probes: ImageSourceProbe[] = []
        for (const input of inputs) {
          if (signal.cancelled) return
          const allowed = await availableOutputFormats(input, signal, probe => probes.push(probe))
          formats = formats.filter(format => allowed.includes(format as 'jpeg' | 'png' | 'webp'))
          // A JPG choice must be safe across every selected source.
        }
        if (current) { setChecked({ inputs, formats }); onProbesChange?.(probes) }
      } catch {
        if (current) setChecked({ inputs, formats: ['png', 'webp'] })
      }
    })()
    return () => { current = false; signal.cancel('selection changed') }
  }, [enabled, inputs, selectionChecked, onProbesChange])

  useEffect(() => {
    if (enabled && selectionChecked && value && !available.includes(value)) {
      setMessage('JPG was cleared because a selected image has transparency or its opacity could not be safely verified. Original formats are kept; choose WEBP to preserve transparency.')
      onChange('')
    }
  }, [available, enabled, selectionChecked, value, onChange])

  return (
    <div className="settingField outputFormatField">
      <label htmlFor={id}>Save as</label>
      <select
        id={id}
        value={value || (outputPolicy === 'recommended' ? 'recommended' : '')}
        disabled={checking}
        aria-describedby={`${id}-hint`}
        onChange={(event) => { setMessage(''); onChange(event.target.value) }}
      >
        <option value="recommended">Recommended · may use WebP or JPG</option>
        <option value="">Keep each original format</option>
        {available.includes('jpeg') && <option value="jpeg">JPG</option>}
        {available.includes('png') && <option value="png">PNG</option>}
        {available.includes('webp') && <option value="webp">WEBP</option>}
      </select>
      <p className="settingHelp" id={`${id}-hint`}>
        {checking ? 'Checking transparency…' : value ? `Convert selected images to ${value === 'jpeg' ? 'JPG' : value.toUpperCase()}. Conversion can increase file size.` : outputPolicy === 'recommended' ? 'May select WebP or JPG for a smaller result after image checks. JPG is used only for opaque images. Dimensions and transparency are protected. Fixed quality modes and Target Size keep the selected format.' : 'Keep the source format. Transparency is protected.'}
      </p>
      {message && <p className="formatNotice" role="status">{message}</p>}
    </div>
  )
}
