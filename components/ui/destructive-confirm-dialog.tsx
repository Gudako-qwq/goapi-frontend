"use client"

import { useI18n } from "@/lib/i18n/client"
import { AlertDialog } from "@base-ui/react/alert-dialog"
import { useRef, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import styles from "./destructive-confirm-dialog.module.css"

export function DestructiveConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  pendingLabel,
  busy,
  error,
  onClose,
  onConfirm,
  finalFocus,
}: {
  open: boolean
  title: string
  description: ReactNode
  confirmLabel: string
  pendingLabel: string
  busy: boolean
  error?: string
  onClose: () => void
  onConfirm: () => void
  finalFocus: () => HTMLElement | null
}) {
  const { t } = useI18n()
  const cancel = useRef<HTMLButtonElement>(null)

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next, event) => {
        if (next) return
        if (busy) event.cancel()
        else onClose()
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={styles.backdrop} />
        <AlertDialog.Viewport className={styles.viewport}>
          <AlertDialog.Popup
            className={styles.popup}
            initialFocus={cancel}
            finalFocus={finalFocus}
          >
            <AlertDialog.Title className={styles.title}>
              {title}
            </AlertDialog.Title>
            <AlertDialog.Description className={styles.description}>
              {description}
            </AlertDialog.Description>
            {error && (
              <p className="error-box" role="alert">
                {error}
              </p>
            )}
            <div className={styles.actions}>
              <AlertDialog.Close
                disabled={busy}
                render={<Button ref={cancel} variant="outline" />}
              >
                {t("取消")}
              </AlertDialog.Close>
              <Button
                type="button"
                variant="destructive"
                disabled={busy}
                onClick={onConfirm}
              >
                {busy ? pendingLabel : confirmLabel}
              </Button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Viewport>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
