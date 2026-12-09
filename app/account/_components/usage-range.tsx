"use client"

import { useI18n } from "@/lib/i18n/client"
import { Input } from "@/components/ui/input"
import { SelectField } from "@/components/ui/select"

const localDate = (value: Date) => value.toLocaleDateString("sv-SE")

export function makeUsageRange(preset = "2") {
  const end = new Date()
  const start = new Date(end)
  start.setDate(end.getDate() - Number(preset) + 1)
  return { preset, start: localDate(start), end: localDate(end) }
}

export type UsageRange = ReturnType<typeof makeUsageRange>

export function usageRangeQuery({ start, end }: UsageRange) {
  if (!start || !end || start > end) return null
  return new URLSearchParams({
    start_date: start,
    end_date: end,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
}

export function UsageRangeField({
  range,
  onChange,
}: {
  range: UsageRange
  onChange: (range: UsageRange) => void
}) {
  const { t } = useI18n()
  return (
    <div className="usage-range">
      <div className="usage-field">
        <span>{t("时间范围")}</span>
        <SelectField
          label={t("时间范围")}
          value={range.preset}
          onValueChange={(preset) =>
            onChange(
              preset === "custom"
                ? { ...range, preset }
                : makeUsageRange(preset)
            )
          }
          options={[
            { value: "1", label: t("今天") },
            { value: "2", label: t("今天及昨天") },
            { value: "7", label: t("最近 7 天") },
            { value: "30", label: t("最近 30 天") },
            { value: "90", label: t("最近 90 天") },
            { value: "custom", label: t("自定义日期") },
          ]}
        />
      </div>
      {range.preset === "custom" && (
        <>
          <Input
            type="date"
            aria-label={t("开始日期")}
            value={range.start}
            max={range.end || undefined}
            onChange={(event) =>
              onChange({ ...range, start: event.target.value })
            }
          />
          <Input
            type="date"
            aria-label={t("结束日期")}
            value={range.end}
            min={range.start || undefined}
            onChange={(event) =>
              onChange({ ...range, end: event.target.value })
            }
          />
        </>
      )}
    </div>
  )
}
