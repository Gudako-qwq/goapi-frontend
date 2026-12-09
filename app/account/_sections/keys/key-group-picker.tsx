"use client"

import { useI18n } from "@/lib/i18n/client"
import { Popover } from "@base-ui/react/popover"
import { Check, ChevronsUpDown, Search } from "lucide-react"
import { useRef, useState } from "react"
import { Input } from "@/components/ui/input"
import type { Group } from "@/lib/goapi"
import { ProviderIcon } from "@/components/shared/provider-icon"

function GroupBadge({ group, rate }: { group: Group; rate?: number }) {
  return (
    <span className="key-group-label" data-platform={group.platform}>
      <ProviderIcon platform={group.platform} />
      <span className="key-group-name" title={group.name}>
        {group.name}
      </span>
      {rate != null && <span className="key-group-rate">{rate}×</span>}
    </span>
  )
}

export function KeyGroupPicker({
  group,
  groups,
  rates,
  disabled,
  label,
  onChange,
}: {
  group?: Group
  groups: Group[]
  rates?: Record<number, number> | null
  disabled: boolean
  label: string
  onChange: (id: number) => Promise<boolean>
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const input = useRef<HTMLInputElement>(null)
  const query = search.trim().toLowerCase()
  const matches = groups.filter((candidate) =>
    [candidate.name, candidate.description, candidate.platform].some((value) =>
      value?.toLowerCase().includes(query)
    )
  )
  const rateFor = (candidate: Group) =>
    rates?.[candidate.id] ?? candidate.rate_multiplier
  const current = group ? (
    <GroupBadge group={group} rate={rateFor(group)} />
  ) : (
    <span>{t("未分组")}</span>
  )

  if (!groups.length) return current
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) setSearch("")
      }}
    >
      <Popover.Trigger
        className="key-group-trigger"
        aria-label={label}
        disabled={disabled}
      >
        {current}
        <span className="key-group-trigger-label">{t("选择分组")}</span>
        <ChevronsUpDown size={14} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          className="key-group-positioner"
          align="start"
          sideOffset={6}
          collisionPadding={12}
        >
          <Popover.Popup
            className="key-group-popup"
            initialFocus={input}
            aria-label={t("选择分组")}
          >
            <div className="key-group-search">
              <Search size={16} />
              <Input
                ref={input}
                aria-label={t("搜索分组")}
                placeholder={t("搜索分组…")}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className="key-group-options">
              {matches.map((candidate) => {
                const selected = candidate.id === group?.id
                const rate = rateFor(candidate)
                return (
                  <button
                    key={candidate.id}
                    type="button"
                    className="key-group-option"
                    aria-pressed={selected}
                    disabled={disabled}
                    onClick={async () => {
                      if (selected || (await onChange(candidate.id)))
                        setOpen(false)
                    }}
                  >
                    <span className="key-group-option-main">
                      <GroupBadge group={candidate} />
                      {rate != null && (
                        <span className="key-group-rate">
                          {rate}
                          {t("× 倍率")}
                        </span>
                      )}
                      {selected && <Check size={16} />}
                    </span>
                    {candidate.subscription_type === "subscription" && (
                      <small>{t("订阅分组")}</small>
                    )}
                    {candidate.peak_rate_enabled && (
                      <small>
                        {t("高峰时段")} {candidate.peak_start}–
                        {candidate.peak_end} · {candidate.peak_rate_multiplier}×
                      </small>
                    )}
                  </button>
                )
              })}
              {!matches.length && (
                <p className="muted" role="status">
                  {t("没有匹配的分组")}
                </p>
              )}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
