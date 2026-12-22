import { Camera } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useRef, useState } from 'react'
import { fileToDataURL } from '../lib/image'
import { notify } from '../lib/notify'
import { Button } from './ui/button'

/**
 * Drop-in image picker. Stores a downscaled JPEG data-URL via `onChange`.
 * Pass `value` (data-URL) to show the current image with Replace and Delete.
 *
 * Replace and Delete are 44px buttons UNDER the photo, always visible. They
 * were a 28px × and a pill floating over the image, shown on hover only, so a
 * phone (no hover) could not reach them by sight and the × deleted on one
 * tap. Delete now offers Undo for ten seconds (`notify.undo`), the rule for
 * every delete; the caller's `onChange` gets the old value back.
 */
export function ImageUpload({
  value,
  onChange,
  label = 'Add photo',
  className = '',
}: {
  value?: string
  onChange: (dataUrl: string | undefined) => void
  label?: string
  className?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      onChange(await fileToDataURL(file))
    } catch {
      // Next to the control, where the person is looking (brief: errors
      // beside the field), not only in a toast.
      setError('Could not read that image. Try a different or smaller file.')
      notify.error('Could not read that image', 'Try a different file, or a smaller one.')
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }

  const remove = () => {
    const old = value
    onChange(undefined)
    notify.undo('Photo deleted', () => onChange(old))
  }

  return (
    <div className={className}>
      {value ? (
        <div className="flex flex-col gap-2">
          <img src={value} alt="" className="max-h-64 w-full rounded-card object-cover" />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="lg" onClick={() => ref.current?.click()} disabled={busy}>
              <Icon as={Camera} size="sm" /> {busy ? 'Processing…' : 'Replace photo'}
            </Button>
            <Button variant="danger" size="lg" onClick={remove}>Delete photo</Button>
          </div>
        </div>
      ) : (
        <Button variant="secondary" size="lg" onClick={() => ref.current?.click()} disabled={busy} className="flex w-full items-center justify-center gap-2">
          <Icon as={Camera} size="sm" /> {busy ? 'Processing…' : label}
        </Button>
      )}
      {error && <p role="alert" className="mt-2 text-body text-danger-text">{error}</p>}
      <input ref={ref} type="file" accept="image/*" onChange={pick} className="hidden" />
    </div>
  )
}
