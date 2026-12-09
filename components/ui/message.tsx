"use client"

import { useI18n } from "@/lib/i18n/client"
import { useEffect, type ReactNode } from "react"
import { CheckCircle2, X } from "lucide-react"
import { Button } from "@/components/ui/button"

export function Message({
  text,
  onClose,
  children,
  duration = 4000,
  tone = "success",
  placement = "top-end",
}: {
  text: string
  onClose: () => void
  children?: ReactNode
  duration?: number | null
  tone?: "success" | "info"
  placement?: "top-end" | "top-center"
}) {
  const { t } = useI18n()
  useEffect(() => {
    if (duration === null) return
    const timer = window.setTimeout(onClose, duration)
    return () => window.clearTimeout(timer)
  }, [text, onClose, duration])

  return (
    <div
      className="floating-message"
      data-tone={tone}
      data-placement={placement}
      data-with-content={children ? "" : undefined}
    >
      <div className="floating-message-text" role="status">
        <CheckCircle2 size={18} aria-hidden="true" />
        <span>{text}</span>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("关闭提示")}
        onClick={onClose}
      >
        <X aria-hidden="true" />
      </Button>
      {children && <div className="floating-message-content">{children}</div>}
    </div>
  )
}
