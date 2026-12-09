"use client"

import { useI18n } from "@/lib/i18n/client"
import { useSession } from "@/components/site/site-shell"
import { Button } from "@/components/ui/button"
import type { useCatalog } from "../_lib/use-catalog"

export function CatalogState({
  state,
}: {
  state: ReturnType<typeof useCatalog>
}) {
  const { t } = useI18n()
  const { openAuth } = useSession()
  return (
    <div className="empty-state">
      {state?.status === 401 ? (
        <>
          <p>{t("登录后可查看账户可用的模型与价格。")}</p>
          <Button onClick={() => openAuth()}>{t("登录")}</Button>
        </>
      ) : state?.status === 404 ? (
        <p>{t("模型广场尚未开启。")}</p>
      ) : (
        <p role={state?.error ? "alert" : "status"}>
          {t(state?.error ?? "") ||
            (state ? t("暂无符合条件的模型。") : t("正在读取模型与价格…"))}
        </p>
      )}
    </div>
  )
}
