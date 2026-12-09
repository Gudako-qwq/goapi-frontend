import type { Group } from "@/lib/goapi"
import { keyAmount, keyIpList, keyText } from "./key-field-values"

export const bulkAmountFields = [
  ["quota", "额度限制（USD）"],
  ["rate_limit_5h", "5 小时限额（USD）"],
  ["rate_limit_1d", "日限额（USD）"],
  ["rate_limit_7d", "7 天限额（USD）"],
] as const

export const bulkIpFields = [
  ["ip_whitelist", "IP 白名单"],
  ["ip_blacklist", "IP 黑名单"],
] as const

export type BulkKeyField =
  | (typeof bulkAmountFields)[number][0]
  | (typeof bulkIpFields)[number][0]
  | "group_id"
  | "status"
  | "expires_at"

type BulkKeyValues = Partial<{
  group_id: number
  status: "active" | "inactive"
  quota: number
  rate_limit_5h: number
  rate_limit_1d: number
  rate_limit_7d: number
  expires_at: string
  ip_whitelist: string[]
  ip_blacklist: string[]
}>

export function bulkKeyValues(
  data: FormData,
  enabled: ReadonlySet<BulkKeyField>,
  groups: Pick<Group, "id">[]
) {
  const updates: BulkKeyValues = {}
  if (enabled.has("group_id")) {
    const id = Number(keyText(data, "group_id"))
    if (!groups.some((group) => group.id === id))
      throw new Error("请选择可用分组。")
    updates.group_id = id
  }
  if (enabled.has("status")) {
    const status = keyText(data, "status")
    if (status !== "active" && status !== "inactive")
      throw new Error("请选择密钥状态。")
    updates.status = status
  }
  for (const [field] of bulkAmountFields) {
    if (enabled.has(field)) updates[field] = keyAmount(data, field, true)
  }
  if (enabled.has("expires_at")) {
    if (data.has("no_expiration")) {
      updates.expires_at = ""
    } else {
      const date = new Date(keyText(data, "expires_at"))
      if (!Number.isFinite(date.getTime()))
        throw new Error("请输入有效的过期时间。")
      updates.expires_at = date.toISOString()
    }
  }
  for (const [field] of bulkIpFields) {
    if (enabled.has(field)) updates[field] = keyIpList(data, field)
  }
  return updates
}
