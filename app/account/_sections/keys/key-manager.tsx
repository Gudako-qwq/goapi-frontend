"use client"

import { useI18n } from "@/lib/i18n/client"
import { Popover } from "@base-ui/react/popover"
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import {
  ArrowDownUp,
  Columns3,
  RefreshCw,
  Search,
  Ban,
  Pencil,
  Play,
  Trash2,
  Copy,
  Upload,
  KeyRound,
} from "lucide-react"
import { WorkspaceFilterForm } from "../../_components/workspace-filter-form"
import { SelectField } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { DestructiveConfirmDialog } from "@/components/ui/destructive-confirm-dialog"
import { Message } from "@/components/ui/message"
import { CreatedKeyMessage } from "./created-key-message"
import { Input } from "@/components/ui/input"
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
  api,
  date,
  message,
  money,
  type Group,
  type Key,
  type Page,
} from "@/lib/goapi"
import { KeyGroupPicker } from "./key-group-picker"
import { ccSwitchLink } from "@/lib/ccswitch"
import { KeyForm, keyFormValues } from "./key-form"
import { BulkKeyDialog, type BulkKeyTarget } from "./bulk-key-dialog"
import { useResource, Pagination } from "../../_components/workspace-parts"

const keyColumns = [
  { id: "name", label: "名称", sort: "name", fixed: true },
  { id: "key", label: "API 密钥" },
  { id: "group", label: "分组", sort: "group" },
  { id: "concurrency", label: "当前并发" },
  { id: "usage", label: "用量" },
  { id: "budget", label: "剩余预算" },
  { id: "expiry", label: "过期时间", sort: "expires_at" },
  { id: "status", label: "状态", sort: "status" },
  { id: "created", label: "创建时间", sort: "created_at" },
  { id: "actions", label: "操作", fixed: true },
]
const emptyKeyFilters = { search: "", group_id: "", status: "" }
export function KeyManager() {
  const { t, locale } = useI18n()
  const { settings, profile } = useSession()
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState({ field: "created_at", order: "desc" })
  const [draft, setDraft] = useState(emptyKeyFilters)
  const [filters, setFilters] = useState(emptyKeyFilters)
  const [hiddenColumns, setHiddenColumns] = useState<string[]>([])
  const [usageRevision, setUsageRevision] = useState(0)
  const keys = useResource<Page<Key>>(
    "keys/search",
    JSON.stringify({
      page,
      page_size: 12,
      sort_by: sort.field,
      sort_order: sort.order,
      ...filters,
    })
  )
  const groups = useResource<Group[]>("groups/available")
  const rates = useResource<Record<number, number> | null>("groups/rates")
  const ids = keys.data?.items.map(({ id }) => id).join(",") || ""
  const [keyUsage, setKeyUsage] = useState<{
    ids: string
    stats: Record<
      string,
      { today_actual_cost: number; total_actual_cost: number }
    >
  }>()
  useEffect(() => {
    if (!ids) return
    let active = true
    api<{ stats: NonNullable<typeof keyUsage>["stats"] }>(
      "usage/dashboard/api-keys-usage",
      "POST",
      { api_key_ids: ids.split(",").map(Number) }
    ).then(
      ({ stats }) => {
        if (active) setKeyUsage({ ids, stats })
      },
      () => {
        if (active) setKeyUsage({ ids, stats: {} })
      }
    )
    return () => {
      active = false
    }
  }, [ids, usageRevision])
  const gatewayBase =
    process.env.NEXT_PUBLIC_GATEWAY_URL || settings?.api_base_url || ""
  const [editing, setEditing] = useState<Key | null>(null)
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<Key | null>(null)
  const [deleteError, setDeleteError] = useState("")
  const deleteTrigger = useRef<HTMLButtonElement>(null)
  const createTrigger = useRef<HTMLButtonElement>(null)
  const [createdKey, setCreatedKey] = useState<Key | null>(null)
  const [notice, setNotice] = useState("")
  const closeNotice = useCallback(() => setNotice(""), [])
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [bulkTargets, setBulkTargets] = useState<BulkKeyTarget[] | null>(null)
  const selectPage = useRef<HTMLInputElement>(null)
  const pageKeys = keys.data?.items ?? []
  const selectedKeys = pageKeys.filter(({ id }) => selectedIds.has(id))
  const allSelected =
    pageKeys.length > 0 && selectedKeys.length === pageKeys.length

  function toggleKey(id: number, checked: boolean) {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setNotice("")
    const data = new FormData(event.currentTarget)
    setBusy(true)
    try {
      const values = keyFormValues(data, editing)
      if (editing) {
        await api(`keys/${editing.id}`, "PUT", values)
        setNotice(t("API Key 已更新。"))
      } else {
        setCreatedKey(await api<Key>("keys", "POST", values))
      }
      setCreating(false)
      setEditing(null)
      if (page !== 1) setPage(1)
      keys.reload()
    } catch (err) {
      setError(t(message(err)))
    } finally {
      setBusy(false)
    }
  }

  async function changeKey(key: Key, remove = false) {
    setBusy(true)
    setError("")
    if (remove) setDeleteError("")
    setNotice("")
    try {
      await api(
        `keys/${key.id}`,
        remove ? "DELETE" : "PUT",
        remove
          ? undefined
          : { status: key.status === "active" ? "inactive" : "active" }
      )
      setNotice(remove ? t("API Key 已删除。") : t("状态已更新。"))
      if (remove) {
        deleteTrigger.current = null
        setDeleting(null)
        if (createdKey?.id === key.id) setCreatedKey(null)
        if (page > 1 && keys.data?.items.length === 1) setPage(page - 1)
      }
      keys.reload()
    } catch (err) {
      if (remove) setDeleteError(t(message(err)))
      else setError(t(message(err)))
    } finally {
      setBusy(false)
    }
  }

  async function runKeyAction(
    key: Key,
    action: "copy" | "import",
    group?: Group
  ) {
    setBusy(true)
    setError("")
    try {
      const detail = key.key ? key : await api<Key>(`keys/${key.id}`)
      if (!detail.key) throw new Error(t("网关未返回 API Key。"))
      if (action === "copy") {
        await navigator.clipboard.writeText(detail.key)
        setNotice(t("API Key 已复制。"))
      } else {
        window.location.assign(
          ccSwitchLink(gatewayBase, group?.platform, key.name, detail.key)
        )
      }
    } catch (err) {
      setError(t(message(err)))
    } finally {
      setBusy(false)
    }
  }

  async function setGroup(key: Key, groupId: number) {
    setBusy(true)
    setError("")
    try {
      await api(`keys/${key.id}`, "PUT", { group_id: groupId })
      keys.reload()
      setNotice(t("分组已更新。"))
      return true
    } catch (err) {
      setError(t(message(err)))
      return false
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="workspace-list" aria-labelledby="keys-title">
      <header className="workspace-list-header">
        <div>
          <h1 id="keys-title">API Key</h1>
          <p>{profile?.email}</p>
        </div>
        <div className="quick-actions workspace-list-actions">
          <Button
            variant="outline"
            className="header-outline"
            disabled={keys.loading}
            onClick={() => {
              keys.reload()
              groups.reload()
              rates.reload()
              setUsageRevision((value) => value + 1)
            }}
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
                className="key-column-positioner"
                align="end"
                sideOffset={6}
              >
                <Popover.Popup
                  aria-label={t("列设置")}
                  className="key-column-popup"
                >
                  {keyColumns
                    .filter(({ fixed }) => !fixed)
                    .map(({ id, label }) => (
                      <label key={id}>
                        <input
                          type="checkbox"
                          checked={!hiddenColumns.includes(id)}
                          onChange={(event) => {
                            const checked = event.target.checked
                            setHiddenColumns((current) =>
                              checked
                                ? current.filter((value) => value !== id)
                                : [...current, id]
                            )
                          }}
                        />
                        {t(label)}
                      </label>
                    ))}
                  <Button variant="ghost" onClick={() => setHiddenColumns([])}>
                    {t("恢复默认")}
                  </Button>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
          <Button
            ref={createTrigger}
            className="brand-button header-key-button"
            onClick={() => {
              setCreating(true)
              setEditing(null)
              setDeleting(null)
              setError("")
            }}
          >
            <KeyRound />
            {t("创建 Key")}
          </Button>
        </div>
      </header>
      <WorkspaceFilterForm
        label={t("筛选 API Key")}
        submitLabel={t("搜索")}
        onSubmit={(event) => {
          event.preventDefault()
          setSelectedIds(new Set())
          setPage(1)
          setFilters({ ...draft, search: draft.search.trim() })
        }}
        onReset={() => {
          setSelectedIds(new Set())
          setDraft(emptyKeyFilters)
          setFilters(emptyKeyFilters)
          setPage(1)
        }}
        accessory={
          gatewayBase && (
            <div className="key-endpoint">
              <span>{t("API 端点")}</span>
              <code>{gatewayBase}</code>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={t("复制 API 端点")}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(gatewayBase)
                    setError("")
                    setNotice(t("API 端点已复制。"))
                  } catch (err) {
                    setError(t(message(err)))
                  }
                }}
              >
                <Copy />
              </Button>
            </div>
          )
        }
      >
        <div className="key-filter-fields">
          <label className="search-field">
            <Search size={16} />
            <Input
              type="search"
              autoComplete="off"
              maxLength={100}
              aria-label={t("搜索名称或 Key")}
              placeholder={t("搜索名称或 Key…")}
              value={draft.search}
              onChange={(event) =>
                setDraft({ ...draft, search: event.target.value })
              }
            />
          </label>
          <SelectField
            label={t("按分组筛选")}
            value={draft.group_id}
            onValueChange={(group_id) => setDraft({ ...draft, group_id })}
            options={[
              { value: "", label: t("全部分组") },
              ...(groups.data ?? []).map(({ id, name }) => ({
                value: String(id),
                label: name,
              })),
            ]}
          />
          <SelectField
            label={t("按状态筛选")}
            value={draft.status}
            onValueChange={(status) => setDraft({ ...draft, status })}
            options={[
              { value: "", label: t("全部状态") },
              { value: "active", label: t("活跃") },
              { value: "inactive", label: t("停用") },
              { value: "expired", label: t("已过期") },
              { value: "quota_exhausted", label: t("预算耗尽") },
            ]}
          />
        </div>
      </WorkspaceFilterForm>
      {(error || keys.error || groups.error) && (
        <p className="error-box" role="alert">
          {t(error || keys.error || groups.error || "")}
        </p>
      )}
      {(creating || editing) && (
        <KeyForm
          key={editing?.id ?? "new"}
          editing={editing}
          groups={groups.data ?? []}
          busy={busy}
          error={t(error || groups.error || "")}
          onSubmit={submit}
          onClose={() => {
            setCreating(false)
            setEditing(null)
            setError("")
          }}
        />
      )}
      <DestructiveConfirmDialog
        open={!!deleting}
        title={t("删除 API Key")}
        description={t(
          "删除 {0} 后，使用这把密钥的请求将被拒绝。",
          deleting?.name
        )}
        confirmLabel={t("确认删除")}
        pendingLabel={t("正在删除…")}
        busy={busy}
        error={deleteError}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting && !busy) void changeKey(deleting, true)
        }}
        finalFocus={() =>
          deleteTrigger.current?.isConnected
            ? deleteTrigger.current
            : createTrigger.current
        }
      />
      {bulkTargets && (
        <BulkKeyDialog
          targets={bulkTargets}
          groups={groups.data ?? []}
          onUpdated={(ids) => {
            setSelectedIds((current) => {
              const next = new Set(current)
              for (const id of ids) next.delete(id)
              return next
            })
            setNotice(t("已更新 {0} 个密钥。", ids.length))
            keys.reload()
          }}
          onClose={() => {
            setBulkTargets(null)
            requestAnimationFrame(() => {
              const checkbox = selectPage.current
              if (checkbox && !checkbox.disabled) checkbox.focus()
              else createTrigger.current?.focus()
            })
          }}
        />
      )}
      {!!selectedKeys.length && (
        <div className="key-bulk-actions">
          <span role="status">
            {t("已选择 {0} 个密钥", selectedKeys.length)}
          </span>
          <Button
            type="button"
            size="sm"
            className="brand-button"
            disabled={busy || keys.loading}
            onClick={() => {
              setNotice("")
              setBulkTargets(selectedKeys.map(({ id, name }) => ({ id, name })))
            }}
          >
            {t("批量编辑")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setSelectedIds(new Set())}
          >
            {t("取消选择")}
          </Button>
        </div>
      )}
      <section
        className="workspace-list-table key-table-panel"
        aria-label={t("密钥列表")}
      >
        <Table
          className="key-table"
          scrollLabel={t("API Key 表格，可横向滚动")}
          aria-busy={keys.loading}
        >
          <TableHeader>
            <TableRow>
              {keyColumns
                .filter(({ id }) => !hiddenColumns.includes(id))
                .map(({ id, label, sort: field }) => (
                  <TableHead
                    key={id}
                    data-pinned={
                      id === "name"
                        ? "start"
                        : id === "actions"
                          ? "end"
                          : undefined
                    }
                    aria-sort={
                      field && sort.field === field
                        ? sort.order === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                  >
                    <div
                      className={id === "name" ? "key-select-cell" : undefined}
                    >
                      {id === "name" && (
                        <input
                          type="checkbox"
                          aria-label={t("选择本页所有密钥")}
                          checked={allSelected}
                          disabled={busy || keys.loading || !pageKeys.length}
                          ref={(input) => {
                            selectPage.current = input
                            if (input)
                              input.indeterminate =
                                !allSelected && selectedKeys.length > 0
                          }}
                          onChange={(event) =>
                            setSelectedIds(
                              new Set(
                                event.currentTarget.checked
                                  ? pageKeys.map(({ id }) => id)
                                  : []
                              )
                            )
                          }
                        />
                      )}
                      {field ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setSelectedIds(new Set())
                            setSort({
                              field,
                              order:
                                sort.field === field && sort.order === "asc"
                                  ? "desc"
                                  : "asc",
                            })
                            setPage(1)
                          }}
                        >
                          {t(label)}
                          <ArrowDownUp />
                        </Button>
                      ) : (
                        t(label)
                      )}
                    </div>
                  </TableHead>
                ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageKeys.map((key) => {
              const group =
                key.group ?? groups.data?.find(({ id }) => id === key.group_id)
              const usage =
                keyUsage?.ids === ids ? keyUsage.stats[key.id] : undefined
              const canImport =
                !settings?.hide_ccs_import_button &&
                Boolean(
                  gatewayBase &&
                  group &&
                  ["openai", "anthropic", "gemini", "grok"].includes(
                    group.platform
                  )
                )
              return (
                <TableRow
                  key={key.id}
                  data-state={selectedIds.has(key.id) ? "selected" : undefined}
                >
                  <TableCell data-pinned="start">
                    <div className="key-select-cell">
                      <input
                        type="checkbox"
                        aria-label={t("选择密钥 {0}", key.name)}
                        checked={selectedIds.has(key.id)}
                        disabled={busy || keys.loading}
                        onChange={(event) =>
                          toggleKey(key.id, event.currentTarget.checked)
                        }
                      />
                      <strong className="key-table-name" title={key.name}>
                        {key.name}
                      </strong>
                    </div>
                  </TableCell>
                  <TableCell hidden={hiddenColumns.includes("key")}>
                    <div className="table-actions">
                      <code className="masked-key">
                        {key.masked_key || "••••••"}
                      </code>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        disabled={busy}
                        aria-label={t("复制 {0} 的密钥", key.name)}
                        onClick={() => runKeyAction(key, "copy")}
                      >
                        <Copy />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell hidden={hiddenColumns.includes("group")}>
                    <KeyGroupPicker
                      group={group}
                      groups={groups.data ?? []}
                      rates={rates.data}
                      disabled={busy}
                      label={t("更改 {0} 的分组", key.name)}
                      onChange={(id) => setGroup(key, id)}
                    />
                  </TableCell>
                  <TableCell hidden={hiddenColumns.includes("concurrency")}>
                    <Badge variant="secondary">
                      {key.current_concurrency ?? "—"}
                    </Badge>
                  </TableCell>
                  <TableCell hidden={hiddenColumns.includes("usage")}>
                    <div>
                      {t("今日")}{" "}
                      {usage ? money(usage.today_actual_cost, locale) : "—"}
                    </div>
                    <div>
                      {t("近 30 天")}{" "}
                      {usage ? money(usage.total_actual_cost, locale) : "—"}
                    </div>
                  </TableCell>
                  <TableCell hidden={hiddenColumns.includes("budget")}>
                    {key.quota
                      ? money(Math.max(0, key.quota - key.quota_used), locale)
                      : t("不限")}
                  </TableCell>
                  <TableCell hidden={hiddenColumns.includes("expiry")}>
                    {key.expires_at
                      ? date(key.expires_at, locale)
                      : t("长期有效")}
                  </TableCell>
                  <TableCell hidden={hiddenColumns.includes("status")}>
                    <Badge
                      variant="secondary"
                      className={
                        key.status === "active"
                          ? "key-status-active"
                          : undefined
                      }
                    >
                      {{
                        active: t("活跃"),
                        inactive: t("停用"),
                        expired: t("已过期"),
                        quota_exhausted: t("预算耗尽"),
                      }[key.status] || key.status}
                    </Badge>
                  </TableCell>
                  <TableCell hidden={hiddenColumns.includes("created")}>
                    {key.created_at ? (
                      <time dateTime={key.created_at}>
                        {date(key.created_at, locale)}
                      </time>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell data-pinned="end">
                    <div className="table-actions key-row-actions">
                      {canImport && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          title={t("导入到 CCS")}
                          onClick={() => runKeyAction(key, "import", group)}
                        >
                          <Upload />
                          <span>{t("导入到 CCS")}</span>
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        title={key.status === "active" ? t("停用") : t("启用")}
                        onClick={() => changeKey(key)}
                      >
                        {key.status === "active" ? <Ban /> : <Play />}
                        <span>
                          {key.status === "active" ? t("停用") : t("启用")}
                        </span>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        title={t("编辑")}
                        onClick={() => {
                          setError("")
                          setEditing(key)
                          setCreating(false)
                          setDeleting(null)
                        }}
                      >
                        <Pencil />
                        <span>{t("编辑")}</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        title={t("删除")}
                        disabled={busy}
                        onClick={(event) => {
                          deleteTrigger.current = event.currentTarget
                          setDeleteError("")
                          setDeleting(key)
                          setCreating(false)
                          setEditing(null)
                        }}
                      >
                        <Trash2 />
                        <span>{t("删除")}</span>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
            {!keys.data?.items.length && (
              <TableRow>
                <TableCell
                  colSpan={keyColumns.length - hiddenColumns.length}
                  className="table-empty"
                >
                  {keys.loading
                    ? t("正在加载…")
                    : Object.values(filters).some(Boolean)
                      ? t("没有符合筛选条件的 API Key")
                      : t("暂无 API Key")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <footer className="workspace-list-footer">
          {keys.data && <span>{t("共 {0} 条密钥", keys.data.total)}</span>}
          <Pagination
            page={page}
            count={keys.data?.pages ?? page}
            onChange={(page) => {
              setSelectedIds(new Set())
              setPage(page)
            }}
            alwaysVisible
          />
        </footer>
      </section>
      {notice && <Message text={notice} onClose={closeNotice} />}
      {createdKey && (
        <CreatedKeyMessage
          key={createdKey.id}
          apiKey={createdKey.key}
          onClose={() => setCreatedKey(null)}
        />
      )}
    </section>
  )
}
