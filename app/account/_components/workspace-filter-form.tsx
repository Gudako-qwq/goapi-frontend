import { useI18n } from "@/lib/i18n/client"
import type { FormEventHandler, ReactNode } from "react"
import { RotateCcw, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import styles from "./workspace-filter-form.module.css"

export function WorkspaceFilterForm({
  label,
  primary,
  children,
  accessory,
  onSubmit,
  onReset,
  submitLabel = "查询",
}: {
  label: string
  primary?: ReactNode
  children: ReactNode
  accessory?: ReactNode
  onSubmit: FormEventHandler<HTMLFormElement>
  onReset: () => void
  submitLabel?: string
}) {
  const { t } = useI18n()
  return (
    <form
      className={styles.panel}
      data-grouped={primary ? "" : undefined}
      aria-label={label}
      onSubmit={onSubmit}
    >
      {primary && <div className={styles.row}>{primary}</div>}
      <div className={styles.row}>
        {children}
        <div className={styles.actions}>
          <Button type="button" variant="outline" onClick={onReset}>
            <RotateCcw />
            {t("重置")}
          </Button>
          <Button type="submit" className="brand-button">
            <Search />
            {submitLabel}
          </Button>
        </div>
      </div>
      {accessory}
    </form>
  )
}
