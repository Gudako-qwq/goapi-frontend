"use client"

import { useRef, useState, type FormEvent, type ReactNode } from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SelectField } from "@/components/ui/select"
import { api, message, type Group, type Key } from "@/lib/goapi"
import { useI18n } from "@/lib/i18n/client"
import {
  bulkAmountFields,
  bulkIpFields,
  bulkKeyValues,
  type BulkKeyField,
} from "./bulk-key-values"
import styles from "./bulk-key-dialog.module.css"

export type BulkKeyTarget = Pick<Key, "id" | "name">
type Failure = BulkKeyTarget & { error: string }

export function BulkKeyDialog({
  targets,
  groups,
  onUpdated,
  onClose,
}: {
  targets: BulkKeyTarget[]
  groups: Group[]
  onUpdated: (ids: number[]) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const dialog = useRef<HTMLDialogElement>(null)
  const submitting = useRef(false)
  const [busy, setBusy] = useState(false)
  const [enabled, setEnabled] = useState<Set<BulkKeyField>>(new Set())
  const [neverExpires, setNeverExpires] = useState(false)
  const [pending, setPending] = useState(targets)
  const [failures, setFailures] = useState<Failure[]>([])
  const [error, setError] = useState("")

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current || !enabled.size || !pending.length) return

    setError("")
    let values: ReturnType<typeof bulkKeyValues>
    try {
      values = bulkKeyValues(new FormData(event.currentTarget), enabled, groups)
    } catch (error) {
      setError(message(error))
      return
    }

    submitting.current = true
    setBusy(true)
    const succeeded: number[] = []
    const failed: Failure[] = []
    try {
      for (let offset = 0; offset < pending.length; offset += 5) {
        const batch = pending.slice(offset, offset + 5)
        const results = await Promise.allSettled(
          batch.map(({ id }) => api(`keys/${id}`, "PUT", values))
        )
        results.forEach((result, index) => {
          const target = batch[index]
          if (result.status === "fulfilled") succeeded.push(target.id)
          else failed.push({ ...target, error: message(result.reason) })
        })
      }
      setFailures(failed)
      if (succeeded.length) onUpdated(succeeded)
      if (!failed.length) onClose()
      else setPending(failed)
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  function field(id: BulkKeyField, label: string, control: ReactNode) {
    const checked = enabled.has(id)
    return (
      <div key={id}>
        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={checked}
            disabled={busy}
            onChange={(event) => {
              const checked = event.currentTarget.checked
              setEnabled((previous) => {
                const next = new Set(previous)
                if (checked) next.add(id)
                else next.delete(id)
                return next
              })
            }}
          />
          {label}
        </label>
        <fieldset
          className={styles.control}
          hidden={!checked}
          disabled={busy || !checked}
        >
          {control}
        </fieldset>
      </div>
    )
  }

  return (
    <dialog
      className="key-dialog"
      aria-labelledby="bulk-key-title"
      aria-describedby="bulk-key-hint"
      ref={(element) => {
        dialog.current = element
        if (element && !element.open) element.showModal()
      }}
      onCancel={(event) => {
        event.preventDefault()
        if (!submitting.current) onClose()
      }}
    >
      <form onSubmit={submit} aria-busy={busy}>
        <header className="key-dialog-heading">
          <h2 id="bulk-key-title">{t("批量编辑")}</h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={busy}
            aria-label={t("关闭")}
            onClick={onClose}
          >
            <X />
          </Button>
        </header>
        <div className="key-dialog-fields form-stack">
          <div>
            <p className="font-semibold">
              {t("已选择 {0} 个密钥", pending.length)}
            </p>
            <p className="muted" id="bulk-key-hint">
              {t("勾选要修改的字段。")}
            </p>
          </div>
          {field(
            "group_id",
            t("分组"),
            <SelectField
              label={t("分组")}
              name="group_id"
              placeholder={t("选择分组")}
              portalContainer={dialog}
              disabled={busy || !enabled.has("group_id")}
              required
              options={groups.map(({ id, name }) => ({
                value: String(id),
                label: name,
              }))}
            />
          )}
          {field(
            "status",
            t("状态"),
            <SelectField
              label={t("状态")}
              name="status"
              placeholder={t("请选择密钥状态。")}
              portalContainer={dialog}
              disabled={busy || !enabled.has("status")}
              required
              options={[
                { value: "active", label: t("启用") },
                { value: "inactive", label: t("停用") },
              ]}
            />
          )}
          {bulkAmountFields.map(([id, label]) =>
            field(
              id,
              t(label),
              <>
                <Input
                  name={id}
                  aria-label={t(label)}
                  type="number"
                  min={0}
                  step="any"
                  required
                />
                <p className="muted">
                  {t(
                    id === "quota"
                      ? "此密钥可消费的总额，0 为不限。"
                      : "每个时间窗口的消费上限，0 为不限。"
                  )}
                </p>
              </>
            )
          )}
          {field(
            "expires_at",
            t("密钥有效期"),
            <>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  name="no_expiration"
                  checked={neverExpires}
                  onChange={(event) =>
                    setNeverExpires(event.currentTarget.checked)
                  }
                />
                {t("长期有效")}
              </label>
              {!neverExpires && (
                <Input
                  name="expires_at"
                  aria-label={t("过期时间")}
                  type="datetime-local"
                  required
                />
              )}
            </>
          )}
          {bulkIpFields.map(([id, label]) =>
            field(
              id,
              t(label),
              <>
                <textarea name={id} aria-label={t(label)} rows={3} />
                <p className="muted">
                  {t("支持 IP 地址和 CIDR，每行填写一项。")}{" "}
                  {t("留空将清除此列表。")}
                </p>
              </>
            )
          )}
          {error && (
            <p className="error-box" role="alert">
              {t(error)}
            </p>
          )}
          {!!failures.length && (
            <div className="error-box" role="alert">
              <p>
                {t("有 {0} 个密钥更新失败，可重试这些密钥。", failures.length)}
              </p>
              <ul className="list-disc pl-5">
                {failures.map(({ id, name, error }) => (
                  <li key={id}>
                    <strong>{name}</strong> · {t(error)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <footer className="key-dialog-actions flex-wrap">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onClose}
          >
            {t("取消")}
          </Button>
          <Button
            type="submit"
            className="brand-button"
            disabled={busy || !enabled.size || !pending.length}
          >
            {busy ? t("提交中…") : t("应用到 {0} 个密钥", pending.length)}
          </Button>
        </footer>
      </form>
    </dialog>
  )
}
