"use client"

import { useI18n } from "@/lib/i18n/client"
import Link from "next/link"
import { ArrowLeft, KeyRound } from "lucide-react"
import {
  declaredTextProtocols,
  defaultTextProtocol,
} from "@/lib/playground-protocol"
import { useSession } from "@/components/site/site-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CatalogState } from "../../_components/catalog-state"
import { ModelIcon } from "../../_components/model-icon"
import {
  effectiveMultiplier,
  Pricing,
  requestUnits,
} from "../../_components/model-price"
import { modelCategoryLabels } from "../../_lib/model-category"
import { entryKey, useCatalog, type Entry } from "../../_lib/use-catalog"
import { ModelDetailWorkspace } from "./model-detail-workspace"
import styles from "./model-detail.module.css"

export function ModelDetails({ id }: { id: string }) {
  const { t } = useI18n()
  const state = useCatalog()
  const entries = state?.entries.filter(({ model }) => model.name === id) || []
  const { settings } = useSession()
  const base = (
    process.env.NEXT_PUBLIC_GATEWAY_URL ||
    settings?.api_base_url ||
    "https://api.example.com"
  ).replace(/\/(v1)?\/?$/, "")
  return (
    <main className="model-detail-page">
      <header className="model-detail-intro">
        <Link className="back-link model-detail-back" href="/models">
          <ArrowLeft size={14} aria-hidden="true" /> {t("模型目录")}
        </Link>
        <div className="model-detail-heading">
          <div className="model-detail-identity">
            {entries[0] && <ModelIcon model={entries[0].model} />}
            <div>
              <h1>{id}</h1>
              {entries.length > 0 && (
                <div className="model-detail-facts">
                  <span>
                    {t("类型")}{" "}
                    <strong>
                      {t(modelCategoryLabels[entries[0].category])}
                    </strong>
                  </span>
                  <span>
                    {t("平台")}{" "}
                    <strong>
                      {[
                        ...new Set(entries.map(({ model }) => model.platform)),
                      ].join(" / ")}
                    </strong>
                  </span>
                </div>
              )}
            </div>
          </div>
          {entries.length > 0 && (
            <Button
              nativeButton={false}
              className={`brand-button ${styles.detailKeyButton}`}
              render={<Link href="/account/keys" />}
            >
              <KeyRound aria-hidden="true" /> {t("获取 API Key")}
            </Button>
          )}
        </div>
      </header>
      {entries[0]?.category === "text" ? (
        <ModelDetailWorkspace
          model={entries[0].model}
          groupIds={entries.map(({ group }) => group.id)}
          base={base}
          initialProtocol={
            declaredTextProtocols(entries[0].model.supported_endpoints)?.[0] ??
            defaultTextProtocol(entries[0].group.platform)
          }
          pricing={<ModelPricing entries={entries} />}
        />
      ) : entries.length ? (
        <ModelPricing entries={entries} />
      ) : (
        <CatalogState state={state} />
      )}
    </main>
  )
}

function ModelPricing({ entries }: { entries: Entry[] }) {
  const { t } = useI18n()
  return (
    <section id="pricing" aria-labelledby="model-pricing-title">
      <h2 id="model-pricing-title">{t("定价")}</h2>
      <p className="muted">
        {t("实际费用取决于 API Key 所属分组及请求用量。")}
      </p>
      <div className="detail-grid">
        {entries.map(({ model, group }) => {
          const multiplier = effectiveMultiplier({ model, group })
          return (
            <Card key={entryKey({ model, group })}>
              <CardContent className="detail-pricing">
                <div className="panel-heading">
                  <h3>{group.name}</h3>
                  <Badge variant="secondary">{multiplier}×</Badge>
                </div>
                <p className="muted">{group.description || model.platform}</p>
                <h4 className="font-semibold">
                  {t("基础计费")}
                  {!Object.hasOwn(
                    requestUnits,
                    model.pricing?.billing_mode ?? ""
                  ) && t(" · USD / 百万 tokens")}
                </h4>
                <Pricing rate={model.pricing} multiplier={multiplier} />
                {!!model.pricing?.intervals?.length && (
                  <details>
                    <summary>{t("阶梯价格")}</summary>
                    {model.pricing.intervals.map((tier) => (
                      <div
                        className="tier"
                        key={tier.tier_label || tier.min_tokens}
                      >
                        <strong>
                          {tier.tier_label ||
                            `${tier.min_tokens.toLocaleString()}–${tier.max_tokens?.toLocaleString() ?? t("以上")} tokens`}
                        </strong>
                        <Pricing
                          rate={{
                            ...tier,
                            billing_mode: model.pricing?.billing_mode,
                          }}
                          multiplier={multiplier}
                        />
                      </div>
                    ))}
                  </details>
                )}
                {(!!model.time_pricing?.periods.length ||
                  group.peak_rate_enabled) && (
                  <details>
                    <summary>{t("分时计费")}</summary>
                    {model.time_pricing ? (
                      <>
                        <p>
                          {model.time_pricing.timezone}
                          {model.time_pricing.weekdays_only && t(" · 工作日")}
                        </p>
                        {model.time_pricing.periods.map((period) => (
                          <p key={period.start_time}>
                            {period.start_time}–{period.end_time} ·{" "}
                            {period.multiplier}×
                          </p>
                        ))}
                      </>
                    ) : (
                      <p>
                        {group.peak_start}–{group.peak_end} ·{" "}
                        {group.peak_rate_multiplier}×
                      </p>
                    )}
                  </details>
                )}
                {model.official_pricing && (
                  <details>
                    <summary>{t("官方参考价 · USD / 百万 tokens")}</summary>
                    <Pricing rate={model.official_pricing} />
                  </details>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
