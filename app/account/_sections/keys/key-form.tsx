"use client"

import { useI18n } from "@/lib/i18n/client"
import { ProviderIcon } from "@/components/shared/provider-icon"
import { useRef, useState, type FormEvent, type ReactNode } from "react"
import { Check, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SelectField } from "@/components/ui/select"
import { money, type Group, type Key } from "@/lib/goapi"
import { keyAmount, keyIpList, keyText } from "./key-field-values"

const providers = [
  { id: "anthropic", label: "Anthropic", logos: ["anthropic"] },
  { id: "openai", label: "OpenAI", logos: ["openai"] },
  { id: "domestic", label: "国产模型", logos: ["deepseek", "kimi"] },
  { id: "other", label: "其他", logos: ["gemini", "grok"] },
] as const
const domestic = new Set(["kimi", "zhipu", "deepseek", "minimax"])
const windows = [
  { field: "rate_limit_5h", label: "5 小时" },
  { field: "rate_limit_1d", label: "1 天" },
  { field: "rate_limit_7d", label: "7 天" },
] as const

const usageFields = {
  rate_limit_5h: "usage_5h",
  rate_limit_1d: "usage_1d",
  rate_limit_7d: "usage_7d",
} as const

function groupProvider(platform: string) {
  if (platform === "anthropic" || platform === "openai") return platform
  return domestic.has(platform) ? "domestic" : "other"
}

function localExpiry(value?: string | null) {
  if (!value) return ""
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}

export function keyFormValues(data: FormData, editing: Key | null) {
  const text = (field: string) => keyText(data, field)
  const name = text("name")
  const group_id = Number(text("group"))
  if (!name || !Number.isSafeInteger(group_id) || group_id < 1)
    throw new Error("请输入名称并选择分组。")
  const limits = Object.fromEntries(
    windows.map(({ field }) => [field, keyAmount(data, field)])
  )
  const base = {
    name,
    group_id,
    quota: keyAmount(data, "quota"),
    ip_whitelist: keyIpList(data, "ip_whitelist"),
    ip_blacklist: keyIpList(data, "ip_blacklist"),
    ...limits,
  }
  const expiry = text("expiry")
  if (editing)
    return {
      ...base,
      ...(data.has("reset_quota") ? { reset_quota: true } : {}),
      ...(data.has("reset_rate_limit_usage")
        ? { reset_rate_limit_usage: true }
        : {}),
      ...(expiry === localExpiry(editing.expires_at)
        ? {}
        : { expires_at: expiry ? new Date(expiry).toISOString() : "" }),
    }

  const custom = data.has("custom_key") ? text("custom_key") : undefined
  if (custom !== undefined && !/^[a-zA-Z0-9_-]{16,}$/.test(custom)) {
    throw new Error(
      "自定义密钥至少 16 位，只能包含字母、数字、下划线和连字符。"
    )
  }
  const days = keyAmount(data, "expiry")
  if (expiry && (!Number.isSafeInteger(days) || days < 1))
    throw new Error("有效天数必须是正整数。")
  return {
    ...base,
    ...(custom ? { custom_key: custom } : {}),
    ...(expiry ? { expires_in_days: days } : {}),
  }
}

function OptionToggle({
  label,
  initial = false,
  children,
}: {
  label: string
  initial?: boolean
  children: ReactNode
}) {
  const [enabled, setEnabled] = useState(initial)
  return (
    <div className="key-option">
      <label className="key-toggle-row">
        {label}
        <input
          className="key-switch"
          type="checkbox"
          role="switch"
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
        />
      </label>
      {enabled && <div className="key-option-fields">{children}</div>}
    </div>
  )
}

export function KeyForm({
  editing,
  groups,
  busy,
  error,
  onSubmit,
  onClose,
}: {
  editing: Key | null
  groups: Group[]
  busy: boolean
  error?: string
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onClose: () => void
}) {
  const { t, locale } = useI18n()
  const dialog = useRef<HTMLDialogElement>(null)
  const [provider, setProvider] = useState<(typeof providers)[number]["id"]>()
  const active =
    provider ??
    providers.find(({ id }) =>
      groups.some((group) => groupProvider(group.platform) === id)
    )?.id
  const visibleGroups = editing
    ? groups
    : groups.filter((group) => groupProvider(group.platform) === active)
  const hasIP = Boolean(
    editing?.ip_whitelist?.length || editing?.ip_blacklist?.length
  )

  return (
    <dialog
      className="key-dialog"
      aria-labelledby="key-dialog-title"
      ref={(element) => {
        dialog.current = element
        if (element && !element.open) element.showModal()
      }}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <form onSubmit={onSubmit}>
        <header className="key-dialog-heading">
          <h2 id="key-dialog-title">
            {editing ? t("编辑密钥") : t("创建密钥")}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={busy}
            onClick={onClose}
            aria-label={t("关闭")}
          >
            <X />
          </Button>
        </header>
        <div className="key-dialog-fields form-stack">
          <label>
            {t("名称")}
            <Input
              name="name"
              defaultValue={editing?.name}
              placeholder={t("我的 API 密钥")}
              required
            />
          </label>
          {!editing && (
            <fieldset>
              <legend>{t("厂商")}</legend>
              <div className="key-provider-grid">
                {providers.map(({ id, label, logos }) => (
                  <Button
                    key={id}
                    type="button"
                    variant="outline"
                    aria-pressed={active === id}
                    disabled={
                      !groups.some(
                        (group) => groupProvider(group.platform) === id
                      )
                    }
                    onClick={() => setProvider(id)}
                  >
                    <span className="key-provider-logos">
                      {logos.map((logo) => (
                        <ProviderIcon key={logo} platform={logo} />
                      ))}
                    </span>
                    {label}
                    {active === id && <Check className="key-provider-check" />}
                  </Button>
                ))}
              </div>
            </fieldset>
          )}
          <label>
            {t("分组")}
            <SelectField
              key={editing ? "edit" : active}
              label={t("分组")}
              name="group"
              placeholder={t("选择分组")}
              required
              portalContainer={dialog}
              defaultValue={
                editing?.group_id == null ? undefined : String(editing.group_id)
              }
              options={visibleGroups.map((group) => ({
                value: String(group.id),
                label: group.name,
              }))}
            />
          </label>
          {!visibleGroups.length && (
            <p className="muted">{t("当前没有可用分组。")}</p>
          )}
          {!editing && (
            <OptionToggle label={t("自定义密钥")}>
              <label>
                {t("密钥内容")}
                <Input
                  type="password"
                  name="custom_key"
                  autoComplete="off"
                  minLength={16}
                  required
                />
              </label>
              <p className="muted">
                {t("至少 16 位，可使用字母、数字、下划线和连字符。")}
              </p>
            </OptionToggle>
          )}
          <OptionToggle label={t("IP 限制")} initial={hasIP}>
            <label>
              {t("IP 白名单")}
              <textarea
                name="ip_whitelist"
                rows={2}
                defaultValue={editing?.ip_whitelist?.join("\n")}
              />
            </label>
            <label>
              {t("IP 黑名单")}
              <textarea
                name="ip_blacklist"
                rows={2}
                defaultValue={editing?.ip_blacklist?.join("\n")}
              />
            </label>
            <p className="muted">{t("支持 IP 地址和 CIDR，每行填写一项。")}</p>
          </OptionToggle>
          <label>
            {t("额度限制（USD）")}
            <Input
              name="quota"
              type="number"
              step="any"
              min="0"
              defaultValue={editing?.quota || undefined}
              placeholder="0"
            />
          </label>
          <p className="muted">{t("此密钥可消费的总额，0 为不限。")}</p>
          {editing && editing.quota_used > 0 && (
            <label className="key-inline-checkbox">
              <input type="checkbox" name="reset_quota" />{" "}
              {t("保存时重置已用额度（")}
              {money(editing.quota_used, locale)}）
            </label>
          )}
          <OptionToggle
            label={t("速率限制")}
            initial={windows.some(({ field }) => Boolean(editing?.[field]))}
          >
            <div className="key-rate-grid">
              {windows.map(({ field, label }) => (
                <label key={field}>
                  {t("{0}（USD）", t(label))}
                  <Input
                    name={field}
                    type="number"
                    step="any"
                    min="0"
                    defaultValue={editing?.[field] || undefined}
                    placeholder="0"
                  />
                  {editing && Boolean(editing[field]) && (
                    <small>
                      {t("已用")}{" "}
                      {money(editing[usageFields[field]] ?? 0, locale)}
                    </small>
                  )}
                </label>
              ))}
            </div>
            <p className="muted">{t("每个时间窗口的消费上限，0 为不限。")}</p>
          </OptionToggle>
          {editing && windows.some(({ field }) => Boolean(editing[field])) && (
            <label className="key-inline-checkbox">
              <input type="checkbox" name="reset_rate_limit_usage" />{" "}
              {t("保存时重置各窗口已用额度")}
            </label>
          )}
          <OptionToggle
            label={t("密钥有效期")}
            initial={Boolean(editing?.expires_at)}
          >
            <label>
              {editing ? t("过期时间") : t("有效天数")}
              <Input
                name="expiry"
                type={editing ? "datetime-local" : "number"}
                min={editing ? undefined : 1}
                defaultValue={localExpiry(editing?.expires_at)}
                required
              />
            </label>
          </OptionToggle>
          {error && (
            <p className="error-box" role="alert">
              {error}
            </p>
          )}
        </div>
        <footer className="key-dialog-actions">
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
            disabled={busy || !visibleGroups.length}
          >
            {busy ? t("提交中…") : editing ? t("保存") : t("创建")}
          </Button>
        </footer>
      </form>
    </dialog>
  )
}
