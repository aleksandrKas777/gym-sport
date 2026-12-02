import { useState } from 'react'
import type { ReactNode } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/button'
import { useOverlayContainer } from '@/lib/overlay-container'

export type ConfirmDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'default' | 'danger'
  onConfirm: () => void | Promise<void>
}

export const ConfirmDialog = ({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Подтвердить',
  cancelLabel = 'Отмена',
  tone = 'default',
  onConfirm,
}: ConfirmDialogProps) => {
  const container = useOverlayContainer()
  const [busy, setBusy] = useState(false)

  const handleConfirm = async () => {
    if (busy) return
    setBusy(true)
    try {
      await onConfirm()
    } catch {
      // Ошибку показывает вызывающий код, диалог просто закрывается.
    } finally {
      setBusy(false)
      onOpenChange(false)
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next)
      }}
    >
      <Dialog.Portal container={container ?? undefined}>
        <Dialog.Backdrop className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-[3px] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-[61] flex w-[min(340px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col gap-1.5 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-[0_24px_64px_rgba(0,0,0,0.55)] outline-none transition duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
          <Dialog.Title className="text-[16.5px] font-semibold">
            {title}
          </Dialog.Title>
          {description ? (
            <Dialog.Description className="text-[13px] leading-relaxed text-subtle">
              {description}
            </Dialog.Description>
          ) : (
            <Dialog.Description className="sr-only">
              {title}
            </Dialog.Description>
          )}

          <div className="mt-3 flex gap-2">
            <Dialog.Close
              render={
                <Button
                  variant="secondary"
                  className="flex-1"
                  disabled={busy}
                />
              }
            >
              {cancelLabel}
            </Dialog.Close>
            <Button
              variant={tone === 'danger' ? 'destructive' : 'default'}
              className="flex-1"
              disabled={busy}
              onClick={() => void handleConfirm()}
            >
              {busy ? <LoaderCircle className="animate-spin" /> : null}
              {confirmLabel}
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
