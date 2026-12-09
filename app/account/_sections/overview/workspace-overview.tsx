"use client"

import { money } from "@/lib/goapi"
import { useI18n } from "@/lib/i18n/client"
import { useState } from "react"
import { Box, CircleDollarSign, Clock3, FileText } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { SelectField } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { useResource } from "../../_components/workspace-parts"
import {
  makeUsageRange,
  UsageRangeField,
  usageRangeQuery,
} from "../../_components/usage-range"
import type {
  TrendPoint,
  UsageAmount,
  UsageSnapshot,
} from "../../_lib/usage-types"

type EndpointAmount = UsageAmount & { endpoint: string }
type LabeledAmount = UsageAmount & { label: string; id: string }

type UsageStats = {
  total_requests: number
  total_tokens: number
  total_input_tokens: number
  total_output_tokens: number
  total_cache_tokens: number
  total_actual_cost: number
  total_cost: number
  average_duration_ms: number
  endpoints?: EndpointAmount[]
}

export function Overview() {
  const { t, locale } = useI18n()
  const numbers = new Intl.NumberFormat(locale)
  const [range, setRange] = useState(makeUsageRange)
  const [granularity, setGranularity] = useState("hour")
  const params = usageRangeQuery(range)
  const stats = useResource<UsageStats>(params && `usage/stats?${params}`)
  const charts = useResource<UsageSnapshot>(
    params &&
      `usage/dashboard/snapshot-v2?${params}&granularity=${granularity}&include_group_stats=true`
  )
  const totals = stats.data
  const cards = [
    {
      label: t("总请求数"),
      icon: FileText,
      tone: "blue",
      value: totals && numbers.format(totals.total_requests),
      detail: t("所选范围内"),
    },
    {
      label: t("总 Token"),
      icon: Box,
      tone: "amber",
      value: totals && numbers.format(totals.total_tokens),
      detail:
        totals &&
        t(
          "输入 {0} / 输出 {1} / 缓存 {2}",
          numbers.format(totals.total_input_tokens),
          numbers.format(totals.total_output_tokens),
          numbers.format(totals.total_cache_tokens)
        ),
    },
    {
      label: t("总消费"),
      icon: CircleDollarSign,
      tone: "green",
      value: totals && money(totals.total_actual_cost, locale),
      detail: totals && t("标准费用 {0}", money(totals.total_cost, locale)),
    },
    {
      label: t("平均耗时"),
      icon: Clock3,
      tone: "violet",
      value:
        totals &&
        `${numbers.format(Math.round(totals.average_duration_ms))} ms`,
    },
  ]

  return (
    <>
      <h1 className="usage-page-title">{t("总览")}</h1>
      <div className="usage-metrics">
        {cards.map(({ label, icon: Icon, tone, value, detail }) => (
          <Card key={label}>
            <CardContent className="usage-metric">
              <span className="usage-metric-icon" data-tone={tone}>
                <Icon aria-hidden="true" />
              </span>
              <div>
                <p>{label}</p>
                <strong>{value ?? "—"}</strong>
                {detail && <small>{detail}</small>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="usage-overview-controls">
          <UsageRangeField
            range={range}
            onChange={(next) => {
              setRange(next)
              if (next.preset !== range.preset) {
                setGranularity(
                  ["1", "2"].includes(next.preset) ? "hour" : "day"
                )
              }
            }}
          />
          <div className="usage-field">
            <span>{t("粒度")}</span>
            <SelectField
              label={t("粒度")}
              value={granularity}
              onValueChange={setGranularity}
              options={[
                { value: "hour", label: t("按小时") },
                { value: "day", label: t("按天") },
              ]}
            />
          </div>
        </CardContent>
      </Card>
      {!params && (
        <p role="alert" className="error-box">
          {t("请选择有效的开始和结束日期。")}
        </p>
      )}
      {(stats.error || charts.error) && (
        <p role="alert" className="error-box">
          {t(stats.error || charts.error || "")}
        </p>
      )}
      <div className="usage-chart-grid">
        <Distribution
          title={t("模型分布")}
          items={charts.data?.models?.map((item) => ({
            ...item,
            id: item.model,
            label: item.model,
          }))}
          loading={charts.loading}
          unavailable={!!charts.error || !params}
        />
        <Distribution
          title={t("分组使用分布")}
          items={charts.data?.groups?.map((item) => ({
            ...item,
            id: String(item.group_id),
            label: item.group_name || t("未分组"),
          }))}
          loading={charts.loading}
          unavailable={!!charts.error || !params}
        />
        <Distribution
          title={t("端点分布")}
          items={totals?.endpoints?.map((item) => ({
            ...item,
            id: item.endpoint,
            label: item.endpoint,
          }))}
          loading={stats.loading}
          unavailable={!!stats.error || !params}
        />
        <Card>
          <CardContent className="usage-chart">
            <div className="usage-chart-heading">
              <h2>{t("Token 使用趋势")}</h2>
            </div>
            <TokenTrend
              points={charts.data?.trend ?? []}
              loading={charts.loading}
              unavailable={!!charts.error || !params}
            />
          </CardContent>
        </Card>
      </div>
    </>
  )
}

function ChartStatus({
  loading,
  unavailable,
}: {
  loading: boolean
  unavailable: boolean
}) {
  const { t } = useI18n()
  return (
    <p className="usage-chart-empty">
      {loading
        ? t("正在加载…")
        : unavailable
          ? t("统计暂不可用")
          : t("暂无数据")}
    </p>
  )
}

function Distribution({
  title,
  items,
  loading,
  unavailable,
}: {
  title: string
  items?: LabeledAmount[]
  loading: boolean
  unavailable: boolean
}) {
  const { t, locale } = useI18n()
  const [metric, setMetric] = useState<keyof UsageAmount>("total_tokens")
  const ordered = [...(items ?? [])].sort((a, b) => b[metric] - a[metric])
  const maximum = ordered[0]?.[metric] || 1
  return (
    <Card>
      <CardContent className="usage-chart">
        <div className="usage-chart-heading">
          <h2>{title}</h2>
          <div
            className="usage-metric-toggle"
            role="group"
            aria-label={t("{0}统计口径", title)}
          >
            <Button
              size="sm"
              variant="ghost"
              aria-pressed={metric === "total_tokens"}
              onClick={() => setMetric("total_tokens")}
            >
              {t("按 Token")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-pressed={metric === "actual_cost"}
              onClick={() => setMetric("actual_cost")}
            >
              {t("按实际消费")}
            </Button>
          </div>
        </div>
        {ordered.length ? (
          <ol className="usage-distribution">
            {ordered.map((item) => (
              <li key={item.id}>
                <span title={item.label}>{item.label}</span>
                <strong>
                  {metric === "total_tokens"
                    ? item[metric].toLocaleString(locale)
                    : money(item[metric], locale)}
                </strong>
                <div className="usage-distribution-track" aria-hidden="true">
                  <div
                    style={{ width: `${(100 * item[metric]) / maximum}%` }}
                  />
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <ChartStatus loading={loading} unavailable={unavailable} />
        )}
      </CardContent>
    </Card>
  )
}

function TokenTrend({
  points,
  loading,
  unavailable,
}: {
  points: TrendPoint[]
  loading: boolean
  unavailable: boolean
}) {
  const { t, locale } = useI18n()
  const numbers = new Intl.NumberFormat(locale)
  if (!points.some((point) => point.total_tokens > 0)) {
    return <ChartStatus loading={loading} unavailable={unavailable} />
  }
  const peak = points.reduce(
    (max, point) => Math.max(max, point.total_tokens),
    0
  )
  const width = 480
  const height = 130
  const positions = points.map(({ total_tokens }, index) => ({
    x: points.length === 1 ? width / 2 : (width * index) / (points.length - 1),
    y: height * (1 - total_tokens / peak),
  }))
  return (
    <div className="usage-trend">
      <span className="usage-trend-peak">
        {t("峰值")} {numbers.format(peak)} Token
      </span>
      <svg
        viewBox={`-4 -4 ${width + 8} ${height + 8}`}
        role="img"
        aria-label={t("所选时间范围内的 Token 使用趋势")}
      >
        <path d={`M 0 ${height} H ${width}`} className="usage-trend-baseline" />
        <polyline
          points={positions.map(({ x, y }) => `${x},${y}`).join(" ")}
          className="usage-trend-line"
        />
        {positions.length === 1 && (
          <circle
            cx={positions[0].x}
            cy={positions[0].y}
            r="4"
            fill="currentColor"
          />
        )}
      </svg>
      <div className="usage-trend-dates">
        <span>{points[0].date}</span>
        {points.length > 1 && <span>{points.at(-1)?.date}</span>}
      </div>
      <details>
        <summary>{t("查看趋势数据")}</summary>
        <ul>
          {points.map((point) => (
            <li key={point.date}>
              {point.date} · {numbers.format(point.total_tokens)} Token
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}
