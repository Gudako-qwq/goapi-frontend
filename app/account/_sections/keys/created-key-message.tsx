"use client"

import { useI18n } from "@/lib/i18n/client"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Message } from "@/components/ui/message"

export function CreatedKeyMessage({
  apiKey,
  onClose,
}: {
  apiKey?: string
  onClose: () => void
}) {
  const { t } = useI18n()
  const [feedback, setFeedback] = useState<"copied" | "failed" | null>(null)

  async function copy() {
    if (!apiKey) return
    try {
      await navigator.clipboard.writeText(apiKey)
      setFeedback("copied")
    } catch {
      setFeedback("failed")
    }
  }

  return (
    <Message
      text={t("API Key 创建成功")}
      tone="info"
      placement="top-center"
      duration={null}
      onClose={onClose}
    >
      {apiKey ? (
        <>
          <Input aria-label={t("完整 API Key")} value={apiKey} readOnly />
          <Button type="button" variant="outline" size="sm" onClick={copy}>
            {feedback === "copied" ? t("已复制") : t("复制")}
          </Button>
          {feedback === "copied" && (
            <span className="sr-only" role="status">
              {t("API Key 已复制。")}
            </span>
          )}
          {feedback === "failed" && (
            <p role="alert">{t("无法访问剪贴板，请手动复制。")}</p>
          )}
        </>
      ) : (
        <p>{t("请在密钥列表中查看新建的密钥。")}</p>
      )}
    </Message>
  )
}
