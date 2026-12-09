"use client"

import { useI18n } from "@/lib/i18n/client"
import { useEffect, useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { api, message } from "@/lib/goapi"

export function useResource<T>(path: string | null, payload?: string) {
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<{
    path: string
    payload?: string
    revision: number
    value?: T
    error?: string
  }>()
  useEffect(() => {
    if (!path) return
    let active = true
    api<T>(
      path,
      payload === undefined ? "GET" : "POST",
      payload === undefined ? undefined : JSON.parse(payload)
    ).then(
      (value) => {
        if (active) setResult({ path, payload, revision, value })
      },
      (error) => {
        if (active)
          setResult({ path, payload, revision, error: message(error) })
      }
    )
    return () => {
      active = false
    }
  }, [path, payload, revision])
  const current =
    result?.path === path && result?.payload === payload ? result : undefined
  return {
    data: current?.value,
    error: current?.error,
    loading: Boolean(path && current?.revision !== revision),
    reload: () => setRevision((value) => value + 1),
  }
}

export function Panel({
  title,
  action,
  children,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <Card>
      <CardContent className="workspace-panel">
        <div className="panel-heading">
          <h2>{title}</h2>
          {action}
        </div>
        {children}
      </CardContent>
    </Card>
  )
}

export function Pagination({
  page,
  count,
  onChange,
  alwaysVisible = false,
}: {
  page: number
  count: number
  onChange: (page: number) => void
  alwaysVisible?: boolean
}) {
  const { t } = useI18n()
  const pages = Math.max(1, count)
  return (
    (alwaysVisible || pages > 1) && (
      <nav className="pager" aria-label={t("分页")}>
        <Button
          variant="outline"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          {t("上一页")}
        </Button>
        <span>{t("第 {0} / {1} 页", page, pages)}</span>
        <Button
          variant="outline"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
        >
          {t("下一页")}
        </Button>
      </nav>
    )
  )
}
