"use client"

import { useI18n } from "@/lib/i18n/client"
import type { Locale, Translate } from "@/lib/i18n/locales"
import { useEffect, useState, type FormEvent } from "react"
import { Popover } from "@base-ui/react/popover"
import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  Columns3,
  Download,
  Inbox,
  MapPin,
  RefreshCw,
} from "lucide-react"
import { WorkspaceFilterForm } from "../../_components/workspace-filter-form"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SelectField } from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useSession } from "@/components/site/site-shell"
import {
  date,
  loadAllPages,
  message,
  money,
  type Group,
  type Key,
  type Page,
} from "@/lib/goapi"
import {
  makeUsageRange,
  UsageRangeField,
  usageRangeQuery,
} from "../../_components/usage-range"
import { Pagination, useResource } from "../../_components/workspace-parts"
import type { UsageSnapshot } from "../../_lib/usage-types"
import styles from "./usage-log-table.module.css"

type UsageRow = {
  id: number
  request_id?: string
  model?: string
  response_model?: string
  created_at: string
  api_key?: { name: string }
  key_name?: string
  reasoning_effort?: string
  inbound_endpoint?: string
  ip_address?: string
  client_ip?: string
  group?: { name: string }
  group_name?: string
  request_type?: string | number
  stream?: boolean
  billing_mode?: string
  image_count?: number
  input_tokens?: number
  output_tokens?: number
  cache_creation_tokens?: number
  cache_read_tokens?: number
  actual_cost?: number
  duration_ms?: number
  first_token_ms?: number
  status_code?: number
  message?: string
}

const initialFilters = {
  api_key_id: "",
  model: "",
  group_id: "",
  request_type: "",
  native_compaction_v2: "",
  billing_type: "",
  billing_mode: "",
}
const makeUsageQuery = () => ({
  filters: initialFilters,
  range: makeUsageRange("30"),
  showErrors: false,
})
const initialSort = { field: "created_at", order: "desc" } as const
const requestTypes = [
  { value: "ws_v2", label: "WebSocket" },
  { value: "live", label: "实时" },
  { value: "stream", label: "流式" },
  { value: "sync", label: "同步" },
]
const billingModes = [
  { value: "token", label: "按 Token" },
  { value: "per_request", label: "按次" },
  { value: "image", label: "按图片" },
  { value: "video", label: "按视频" },
]
const columns: {
  id: keyof ReturnType<typeof rowValues>
  label: string
  sort?: string
  errors?: boolean
}[] = [
  { id: "key", label: "API 密钥" },
  { id: "model", label: "模型", sort: "model" },
  { id: "effort", label: "推理强度" },
  { id: "endpoint", label: "端点" },
  { id: "ip", label: "IP" },
  { id: "group", label: "分组" },
  { id: "type", label: "类型" },
  { id: "mode", label: "计费模式" },
  { id: "tokens", label: "Token" },
  { id: "cost", label: "费用" },
  { id: "latency", label: "延迟" },
  { id: "status", label: "状态码", errors: true },
  { id: "message", label: "错误信息", errors: true },
  { id: "time", label: "时间", sort: "created_at" },
]
const successOnlyColumns = ["effort", "mode", "tokens", "cost", "latency"]
const columnPreferenceKey = "goapi:usage-hidden-columns"
type Filter = keyof typeof initialFilters
type Sort = { field: string; order: "asc" | "desc" }
type Option = { value: string; label: string }

function readHiddenColumns(): string[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(columnPreferenceKey) ?? "[]"
    )
    if (Array.isArray(value)) {
      return columns
        .filter(({ id }) => id !== "time" && value.includes(id))
        .map(({ id }) => id)
    }
  } catch {
    // Column settings still work for this visit if storage is unavailable.
  }
  return []
}

function csvCell(value: unknown) {
  const raw = String(value ?? "")
  const safe =
    typeof value === "string" && /^\s*[=+\-@]|^[\t\r\n]/.test(raw)
      ? "'" + raw
      : raw
  return '"' + safe.replaceAll('"', '""') + '"'
}

const rowIp = (row: UsageRow) => row.ip_address || row.client_ip || ""
function rowType(row: UsageRow) {
  const type =
    typeof row.request_type === "number"
      ? ["", "sync", "stream", "ws_v2", "cyber_blocked", "live"][
          row.request_type
        ]
      : row.request_type
  return (
    requestTypes.find((option) => option.value === type)?.label ||
    (type === "cyber_blocked"
      ? "已拦截"
      : row.stream == null
        ? ""
        : row.stream
          ? "流式"
          : "同步")
  )
}

function rowValues(row: UsageRow, t: Translate, locale: Locale) {
  const {
    input_tokens: input,
    output_tokens: output,
    duration_ms: duration,
  } = row
  return {
    key: row.api_key?.name || row.key_name,
    model: row.response_model
      ? `${row.model} → ${row.response_model}`
      : row.model,
    effort: row.reasoning_effort,
    endpoint: row.inbound_endpoint,
    ip: rowIp(row),
    group: row.group?.name || row.group_name,
    type: t(rowType(row)),
    mode: t(
      billingModes.find((option) => option.value === row.billing_mode)?.label ??
        row.billing_mode ??
        (row.image_count ? "按图片" : "按 Token")
    ),
    tokens:
      input == null || output == null
        ? undefined
        : t(
            "入 {0} / 出 {1}",
            input.toLocaleString(locale),
            output.toLocaleString(locale)
          ),
    cost: row.actual_cost == null ? undefined : money(row.actual_cost, locale),
    latency:
      duration == null ? undefined : `${duration.toLocaleString(locale)} ms`,
    status: row.status_code,
    message: row.message,
    time: row.created_at ? date(row.created_at, locale) : undefined,
  }
}

function renderUsageCell(
  id: (typeof columns)[number]["id"],
  values: ReturnType<typeof rowValues>,
  row: UsageRow,
  regions: ReadonlyMap<string, string>,
  t: Translate,
  locale: Locale
) {
  const value = values[id]
  switch (id) {
    case "group":
    case "type":
    case "mode":
      return value ? (
        <span className={styles.tag} data-kind={id}>
          {value}
        </span>
      ) : (
        "—"
      )
    case "endpoint":
      return value ? <code className={styles.mono}>{value}</code> : "—"
    case "ip":
      return values.ip ? (
        <>
          <code className={styles.mono}>{values.ip}</code>
          {regions.has(values.ip) && <small>{regions.get(values.ip)}</small>}
        </>
      ) : (
        "—"
      )
    case "tokens": {
      const cache =
        (row.cache_creation_tokens ?? 0) + (row.cache_read_tokens ?? 0)
      if (row.input_tokens == null && row.output_tokens == null && !cache)
        return "—"
      return (
        <>
          <div className={styles.tokens}>
            {row.input_tokens != null && (
              <span className={styles.token}>
                <ArrowDown className={styles.input} aria-hidden="true" />
                <span className="sr-only">{t("输入")} </span>
                {row.input_tokens.toLocaleString(locale)}
              </span>
            )}
            {row.output_tokens != null && (
              <span className={styles.token}>
                <ArrowUp className={styles.output} aria-hidden="true" />
                <span className="sr-only">{t("输出")} </span>
                {row.output_tokens.toLocaleString(locale)}
              </span>
            )}
          </div>
          {!!cache && (
            <small>
              {t("缓存")} {cache.toLocaleString(locale)}
            </small>
          )}
        </>
      )
    }
    case "cost":
      return value == null ? (
        "—"
      ) : (
        <strong className={styles.cost}>{value}</strong>
      )
    case "latency":
      if (value == null && row.first_token_ms == null) return "—"
      return (
        <dl className={styles.latency}>
          {row.first_token_ms != null && (
            <>
              <dt>{t("首 Token")}</dt>
              <dd>{row.first_token_ms.toLocaleString(locale)} ms</dd>
            </>
          )}
          {value != null && (
            <>
              <dt>{t("总耗时")}</dt>
              <dd>{value}</dd>
            </>
          )}
        </dl>
      )
    case "status":
      return row.status_code == null ? (
        "—"
      ) : (
        <span
          className={styles.tag}
          data-kind={
            row.status_code >= 500
              ? "server-error"
              : row.status_code >= 400
                ? "client-error"
                : undefined
          }
        >
          {row.status_code}
        </span>
      )
    default:
      return value ?? "—"
  }
}

function publicLookupIp(ip: string) {
  if (/^[2-3][\da-f]{3}:[\da-f:]+$/i.test(ip)) {
    try {
      return !!new URL(`http://[${ip}]`)
    } catch {
      return false
    }
  }
  if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) return false
  const octets = ip.split(".").map(Number)
  const [a, b, c] = octets
  return (
    octets.every((n) => n <= 255) &&
    a > 0 &&
    a < 224 &&
    ![10, 127].includes(a) &&
    !(a === 100 && b >= 64 && b <= 127) &&
    !(a === 169 && b === 254) &&
    !(a === 172 && b >= 16 && b <= 31) &&
    !(a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) &&
    !(a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) &&
    !(a === 203 && b === 0 && c === 113)
  )
}

export function Usage() {
  const { t, locale } = useI18n()
  const { settings } = useSession()
  const [draft, setDraft] = useState(makeUsageQuery)
  const [query, setQuery] = useState(draft)
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState<Sort>(initialSort)
  const [hidden, setHidden] = useState(readHiddenColumns)
  const [exporting, setExporting] = useState(false)
  const [geoLoading, setGeoLoading] = useState(false)
  const [regions, setRegions] = useState<Map<string, string>>(new Map())
  const [actionError, setActionError] = useState("")
  const [keyOptions, setKeyOptions] = useState<Key[]>([])
  const [keyOptionsError, setKeyOptionsError] = useState("")
  const [keyRevision, setKeyRevision] = useState(0)
  const draftErrors =
    draft.showErrors && !!settings?.allow_user_view_error_requests
  const errors = query.showErrors && !!settings?.allow_user_view_error_requests
  const rangeParams = usageRangeQuery(query.range)
  const availableGroups = useResource<Group[]>("groups/available")
  const optionStats = useResource<UsageSnapshot>(
    rangeParams && !errors
      ? `usage/dashboard/snapshot-v2?${rangeParams}&include_trend=false&include_group_stats=true`
      : null
  )

  useEffect(() => {
    try {
      localStorage.setItem(columnPreferenceKey, JSON.stringify(hidden))
    } catch {
      // Keep using the current selection if storage is unavailable.
    }
  }, [hidden])

  useEffect(() => {
    let active = true
    loadAllPages<Key>("keys?sort_by=name").then(
      (keys) => {
        if (active) {
          setKeyOptions(keys)
          setKeyOptionsError("")
        }
      },
      (error) => {
        if (active) setKeyOptionsError(message(error))
      }
    )
    return () => {
      active = false
    }
  }, [keyRevision])

  const groupOptions = new Map(
    availableGroups.data?.map(({ id, name }) => [String(id), name])
  )
  for (const group of optionStats.data?.groups ?? []) {
    if (group.group_id > 0 && group.group_name)
      groupOptions.set(String(group.group_id), group.group_name)
  }
  if (draft.filters.group_id && !groupOptions.has(draft.filters.group_id)) {
    groupOptions.set(
      draft.filters.group_id,
      t("分组 #{0}", draft.filters.group_id)
    )
  }
  const models = new Set(
    optionStats.data?.models?.map(({ model }) => model).filter(Boolean)
  )
  if (draft.filters.model) models.add(draft.filters.model)
  const params = rangeParams && new URLSearchParams(rangeParams)
  if (params) {
    for (const [name, value] of Object.entries(query.filters)) {
      if (value && (!errors || name === "model" || name === "api_key_id"))
        params.set(name, value)
    }
    params.set("sort_by", sort.field)
    params.set("sort_order", sort.order)
  }
  const endpoint = params && `usage${errors ? "/errors" : ""}?${params}`
  const rows = useResource<Page<UsageRow>>(
    endpoint && `${endpoint}&page=${page}&page_size=20`
  )
  const modeColumns = columns.filter((column) =>
    errors ? !successOnlyColumns.includes(column.id) : !column.errors
  )
  const visible = modeColumns.filter(
    ({ id }) => id === "time" || !hidden.includes(id)
  )
  const pendingIps = hidden.includes("ip")
    ? []
    : [...new Set(rows.data?.items.map(rowIp))].filter(
        (ip) => !regions.has(ip) && publicLookupIp(ip)
      )

  async function fetchRegions() {
    setGeoLoading(true)
    setActionError("")
    try {
      const url = new URL("https://get.geojs.io/v1/ip/geo.json")
      url.searchParams.set("ip", pendingIps.join(","))
      const response = await fetch(url, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(10000),
      })
      if (!response.ok) throw new Error(t("地区查询失败，请稍后重试。"))
      const results = (await response.json()) as {
        ip: string
        country?: string
        region?: string
        city?: string
      }[]
      const labels = new Map(
        results.map((result) => [
          result.ip,
          [
            ...new Set(
              [result.country, result.region, result.city].filter(Boolean)
            ),
          ].join(" · "),
        ])
      )
      setRegions(
        (previous) =>
          new Map([
            ...previous,
            ...pendingIps.map(
              (ip) => [ip, labels.get(ip) || t("地区未知")] as const
            ),
          ])
      )
    } catch {
      setActionError(t("地区查询失败，请稍后重试。"))
    } finally {
      setGeoLoading(false)
    }
  }

  function updateFilter(name: Filter, value: string) {
    setDraft((previous) => ({
      ...previous,
      filters: { ...previous.filters, [name]: value },
    }))
  }

  function submitQuery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!usageRangeQuery(draft.range)) {
      setActionError(t("请选择有效的开始和结束日期。"))
      return
    }
    setActionError("")
    if (errors !== draftErrors) setSort(initialSort)
    setQuery(draft)
    setPage(1)
    rows.reload()
  }

  function refresh() {
    setActionError("")
    setKeyRevision((value) => value + 1)
    availableGroups.reload()
    optionStats.reload()
    rows.reload()
  }

  async function exportCsv() {
    if (!endpoint) return
    setExporting(true)
    setActionError("")
    try {
      const records = await loadAllPages<UsageRow>(endpoint)
      const csv = [
        [...modeColumns.map(({ label }) => t(label)), t("请求 ID")],
        ...records.map((row) => {
          const values = rowValues(row, t, locale)
          const exportValues = {
            ...values,
            time: row.created_at,
            cost: row.actual_cost,
            latency: row.duration_ms,
          }
          return [
            ...modeColumns.map(({ id }) => exportValues[id]),
            row.request_id,
          ]
        }),
      ]
        .map((row) => row.map(csvCell).join(","))
        .join("\r\n")
      const url = URL.createObjectURL(
        new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" })
      )
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = errors ? "goapi-errors.csv" : "goapi-usage.csv"
      anchor.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setActionError(t(message(error)))
    } finally {
      setExporting(false)
    }
  }

  function filter(name: Filter, label: string, all: string, options: Option[]) {
    return (
      <div className="usage-field">
        <span>{t(label)}</span>
        <SelectField
          label={t(label)}
          value={draft.filters[name]}
          onValueChange={(value) => updateFilter(name, value)}
          options={[{ value: "", label: all }, ...options]}
        />
      </div>
    )
  }

  const error =
    actionError ||
    rows.error ||
    availableGroups.error ||
    optionStats.error ||
    t(keyOptionsError)
  return (
    <section className="workspace-list" aria-labelledby="usage-title">
      <header className="workspace-list-header">
        <div>
          <h1 id="usage-title">{t("用量记录")}</h1>
          <p>{t("查看 API 请求明细、Token 用量和费用。")}</p>
        </div>
        <div className="quick-actions workspace-list-actions">
          <Button
            variant="outline"
            className="header-outline"
            onClick={refresh}
            disabled={rows.loading}
          >
            <RefreshCw />
            {t("刷新")}
          </Button>
          <Popover.Root>
            <Popover.Trigger
              render={<Button variant="outline" className="header-outline" />}
            >
              <Columns3 />
              {t("列设置")}
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner
                side="bottom"
                align="end"
                sideOffset={6}
                className="key-column-positioner"
              >
                <Popover.Popup className="key-column-popup">
                  {modeColumns
                    .filter(({ id }) => id !== "time")
                    .map(({ id, label }) => (
                      <label key={id}>
                        <input
                          type="checkbox"
                          checked={!hidden.includes(id)}
                          onChange={(event) => {
                            const checked = event.target.checked
                            setHidden((previous) =>
                              checked
                                ? previous.filter((column) => column !== id)
                                : [...previous, id]
                            )
                          }}
                        />
                        {t(label)}
                      </label>
                    ))}
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
          {!hidden.includes("ip") && (
            <Popover.Root>
              <Popover.Trigger
                render={<Button variant="outline" className="header-outline" />}
                disabled={!pendingIps.length || geoLoading}
              >
                <MapPin />
                {geoLoading ? t("正在获取地区…") : t("批量获取地区")}
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner
                  side="bottom"
                  align="end"
                  sideOffset={6}
                  className="key-column-positioner"
                >
                  <Popover.Popup className="key-column-popup usage-geo-popup">
                    <p>
                      {t(
                        "将本页 {0} 个公网 IP 发送给 GeoJS 查询地区。",
                        pendingIps.length
                      )}
                    </p>
                    <Popover.Close
                      render={<Button className="brand-button" size="sm" />}
                      onClick={fetchRegions}
                    >
                      {t("查询地区")}
                    </Popover.Close>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          )}
          <Button
            className="brand-button header-key-button"
            onClick={exportCsv}
            disabled={!rows.data?.items.length || rows.loading || exporting}
          >
            <Download />
            {exporting ? t("导出中…") : t("导出 CSV")}
          </Button>
        </div>
      </header>
      <WorkspaceFilterForm
        label={t("筛选用量记录")}
        onSubmit={submitQuery}
        onReset={() => {
          setDraft(makeUsageQuery())
          setActionError("")
        }}
        primary={
          <div className="usage-filter-fields">
            {settings?.allow_user_view_error_requests && (
              <div
                className="usage-metric-toggle"
                role="group"
                aria-label={t("记录类型")}
              >
                {(
                  [
                    [t("消费记录"), false],
                    [t("错误记录"), true],
                  ] as const
                ).map(([label, value]) => (
                  <Button
                    key={t(label)}
                    size="sm"
                    variant="ghost"
                    type="button"
                    aria-pressed={draftErrors === value}
                    onClick={() => {
                      if (draftErrors !== value) {
                        setDraft({
                          ...draft,
                          showErrors: value,
                          filters: initialFilters,
                        })
                      }
                    }}
                  >
                    {t(label)}
                  </Button>
                ))}
              </div>
            )}
            {filter(
              "api_key_id",
              t("API 密钥"),
              t("全部密钥"),
              keyOptions.map(({ id, name }) => ({
                value: String(id),
                label: name,
              }))
            )}
            {draftErrors ? (
              <div className="usage-field">
                <span>{t("模型")}</span>
                <Input
                  type="search"
                  aria-label={t("模型")}
                  placeholder={t("按模型筛选")}
                  value={draft.filters.model}
                  onChange={(event) =>
                    updateFilter("model", event.target.value)
                  }
                />
              </div>
            ) : (
              <>
                {filter(
                  "model",
                  t("模型"),
                  t("全部模型"),
                  [...models]
                    .sort()
                    .map((model) => ({ value: model, label: model }))
                )}
                {filter(
                  "group_id",
                  t("分组"),
                  t("全部分组"),
                  [...groupOptions].map(([value, label]) => ({ value, label }))
                )}
                {filter(
                  "request_type",
                  t("类型"),
                  t("全部类型"),
                  requestTypes.map((item) => ({
                    ...item,
                    label: t(item.label),
                  }))
                )}
              </>
            )}
            <UsageRangeField
              range={draft.range}
              onChange={(range) =>
                setDraft((previous) => ({ ...previous, range }))
              }
            />
          </div>
        }
      >
        {!draftErrors && (
          <div className="usage-filter-fields">
            {filter("native_compaction_v2", t("请求类别"), t("全部请求"), [
              { value: "true", label: t("仅上下文压缩请求") },
            ])}
            {filter("billing_type", t("计费类型"), t("全部计费类型"), [
              { value: "0", label: t("余额") },
              { value: "1", label: t("订阅") },
            ])}
            {filter(
              "billing_mode",
              t("计费模式"),
              t("全部计费模式"),
              billingModes.map((item) => ({ ...item, label: t(item.label) }))
            )}
          </div>
        )}
      </WorkspaceFilterForm>
      {(!rangeParams || error) && (
        <p role="alert" className="error-box">
          {error || t("请选择有效的开始和结束日期。")}
        </p>
      )}
      <section
        className="workspace-list-table"
        aria-label={t("用量明细与分页")}
      >
        <Table
          aria-label={t("用量明细")}
          aria-busy={rows.loading}
          className="usage-log-table"
        >
          <TableHeader>
            <TableRow>
              {visible.map(({ id, label, sort: field }) => {
                const active = field === sort.field
                const canSort = field && (!errors || field === "created_at")
                const SortIcon = active
                  ? sort.order === "desc"
                    ? ArrowDown
                    : ArrowUp
                  : ArrowDownUp
                return (
                  <TableHead
                    key={id}
                    scope="col"
                    aria-sort={
                      active
                        ? sort.order === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                  >
                    {canSort ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setSort({
                            field,
                            order:
                              active && sort.order === "asc" ? "desc" : "asc",
                          })
                          setPage(1)
                        }}
                      >
                        {t(label)}
                        <SortIcon />
                      </Button>
                    ) : (
                      t(label)
                    )}
                  </TableHead>
                )
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.data?.items.map((row) => {
              const values = rowValues(row, t, locale)
              return (
                <TableRow key={row.id}>
                  {visible.map(({ id }) => (
                    <TableCell key={id}>
                      {renderUsageCell(id, values, row, regions, t, locale)}
                    </TableCell>
                  ))}
                </TableRow>
              )
            })}
            {!rows.data?.items.length && (
              <TableRow>
                <TableCell colSpan={visible.length}>
                  <div className="usage-log-empty">
                    <span>
                      <Inbox aria-hidden="true" />
                    </span>
                    <strong>
                      {rows.loading
                        ? t("正在加载…")
                        : rows.error
                          ? t("加载失败")
                          : t("暂无数据")}
                    </strong>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <footer className="workspace-list-footer">
          {rows.data && <span>{t("共 {0} 条记录", rows.data.total)}</span>}
          <Pagination
            page={page}
            count={rows.data?.pages ?? page}
            onChange={setPage}
            alwaysVisible
          />
        </footer>
      </section>
    </section>
  )
}
