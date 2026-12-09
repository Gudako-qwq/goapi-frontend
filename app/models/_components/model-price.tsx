import { useI18n } from "@/lib/i18n/client"
import { money, type Model } from "@/lib/goapi"
import type { Entry } from "../_lib/use-catalog"

function price(
  value: number | null | undefined,
  scale: number,
  locale: string
) {
  return value == null ? "—" : money(value * scale, locale)
}

export const requestUnits: Record<string, string> = {
  image: "每张图片",
  video: "每次视频生成",
  per_request: "每次请求",
}

export function effectiveMultiplier({
  model,
  group,
}: Pick<Entry, "model" | "group">) {
  const standard = group.user_rate_multiplier ?? group.rate_multiplier
  if (model.pricing?.billing_mode === "image" && group.image_rate_independent)
    return group.image_rate_multiplier ?? standard
  if (model.pricing?.billing_mode === "video" && group.video_rate_independent)
    return group.video_rate_multiplier ?? standard
  return standard
}

export function Pricing({
  rate,
  multiplier = 1,
  showUnit = false,
}: {
  rate?: Model["pricing"]
  multiplier?: number
  showUnit?: boolean
}) {
  const { t, locale } = useI18n()
  if (!rate) return <span className="muted">{t("暂无价格")}</span>
  const mode = rate.billing_mode ?? ""
  const unit = Object.hasOwn(requestUnits, mode)
    ? requestUnits[mode]
    : undefined
  if (unit) {
    const pricedTiers = (rate.intervals ?? []).flatMap((tier) =>
      tier.per_request_price == null ? [] : [tier.per_request_price]
    )
    const amount =
      rate.per_request_price ??
      (pricedTiers.length ? Math.min(...pricedTiers) : undefined)
    return amount == null ? (
      <span className="muted">{t("暂无价格")}</span>
    ) : (
      <div className="rate-line">
        <span>{t(unit)}</span>
        <strong>
          {price(amount, multiplier, locale)}
          {rate.per_request_price == null && t(" 起")}
        </strong>
      </div>
    )
  }
  const fields = [
    [t("输入"), rate.input_price],
    [t("输出"), rate.output_price],
    [t("缓存读取"), rate.cache_read_price],
    [t("缓存写入"), rate.cache_write_price],
  ] as const
  return (
    <div className="rate-grid">
      {fields
        .filter(([, value], index) => index < 2 || value != null)
        .map(([label, value]) => (
          <div className="rate-line" key={label}>
            <span>{label}</span>
            <div>
              <strong>{price(value, multiplier * 1_000_000, locale)}</strong>
              {showUnit && value != null && (
                <small> {t("/ 百万 tokens")}</small>
              )}
            </div>
          </div>
        ))}
    </div>
  )
}
