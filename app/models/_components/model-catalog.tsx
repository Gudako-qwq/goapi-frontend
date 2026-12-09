"use client"

import { useI18n } from "@/lib/i18n/client"
import Link from "next/link"
import { useState } from "react"
import {
  ArrowRight,
  ImageIcon,
  Layers3,
  MessageSquare,
  Search,
  Shapes,
  Video,
} from "lucide-react"
import { SelectField } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { modelCategoryLabels, type ModelCategory } from "../_lib/model-category"
import {
  entryKey,
  modelHref,
  useCatalog,
  type Entry,
} from "../_lib/use-catalog"
import { CatalogState } from "./catalog-state"
import { ModelIcon } from "./model-icon"
import { effectiveMultiplier, Pricing, requestUnits } from "./model-price"
import styles from "./model-catalog.module.css"

const categoryFilters = [
  { value: "all", label: "全部模型", Icon: Layers3 },
  { value: "text", label: modelCategoryLabels.text, Icon: MessageSquare },
  { value: "image", label: modelCategoryLabels.image, Icon: ImageIcon },
  { value: "video", label: modelCategoryLabels.video, Icon: Video },
  { value: "other", label: modelCategoryLabels.other, Icon: Shapes },
] as const

const pageSize = 24

export function ModelCatalog({ featured = false }: { featured?: boolean }) {
  const { t } = useI18n()
  const state = useCatalog()
  const [query, setQuery] = useState("")
  const [group, setGroup] = useState("")
  const [platform, setPlatform] = useState("")
  const [sort, setSort] = useState("name")
  const [category, setCategory] = useState<ModelCategory | "all">("all")
  const [page, setPage] = useState(1)
  const allEntries = state?.entries ?? []
  const platforms = [
    ...new Set(allEntries.map(({ model }) => model.platform)),
  ].sort()
  const groups = [
    ...new Map(allEntries.map(({ group }) => [group.id, group.name])).entries(),
  ]
  const needle = query.trim().toLowerCase()
  const matches = allEntries.filter(
    ({ model, group: entryGroup }) =>
      (!group || entryGroup.id === Number(group)) &&
      (!platform || model.platform === platform) &&
      `${model.name} ${model.platform} ${entryGroup.name}`
        .toLowerCase()
        .includes(needle)
  )
  const startPrice = (entry: Entry) =>
    entry.model.pricing?.input_price == null ||
    Object.hasOwn(requestUnits, entry.model.pricing.billing_mode ?? "")
      ? Infinity
      : entry.model.pricing.input_price * effectiveMultiplier(entry)
  const byName = new Map<string, Entry>()
  for (const entry of matches) {
    const current = byName.get(entry.model.name)
    if (!current || (!current.model.pricing && entry.model.pricing))
      byName.set(entry.model.name, entry)
  }
  const unique = [...byName.values()]
  const entries = unique.filter((entry) =>
    featured
      ? entry.category === "text"
      : category === "all" || entry.category === category
  )
  if (!featured)
    entries.sort(
      (a, b) =>
        (sort === "price" ? startPrice(a) - startPrice(b) : 0) ||
        a.model.name.localeCompare(b.model.name)
    )
  const pages = Math.max(1, Math.ceil(entries.length / pageSize))
  const current = Math.min(page, pages)
  const visible = featured
    ? entries.slice(0, 5)
    : entries.slice((current - 1) * pageSize, current * pageSize)
  return (
    <>
      {!featured && (
        <>
          <div
            className={styles.categories}
            role="group"
            aria-label={t("模型分类")}
          >
            {categoryFilters.map(({ value, label, Icon }) => {
              const count =
                value === "all"
                  ? unique.length
                  : unique.filter((entry) => entry.category === value).length
              if (value === "other" && count === 0 && category !== "other")
                return null
              return (
                <button
                  type="button"
                  key={value}
                  aria-pressed={category === value}
                  className={styles.filter}
                  onClick={() => {
                    setCategory(value)
                    setPage(1)
                  }}
                >
                  <Icon size={17} aria-hidden="true" /> {t(label)}{" "}
                  <span>{count}</span>
                </button>
              )
            })}
          </div>
          <div className="catalog-toolbar">
            <label className="search-field">
              <Search size={17} aria-hidden="true" />
              <Input
                aria-label={t("搜索模型")}
                placeholder={t("搜索模型、平台或分组")}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setPage(1)
                }}
              />
            </label>
            <SelectField
              label={t("按分组筛选")}
              value={group}
              onValueChange={(next) => {
                setGroup(next)
                setPage(1)
              }}
              options={[
                { value: "", label: t("所有分组") },
                ...groups.map(([id, label]) => ({ value: String(id), label })),
              ]}
            />
            <SelectField
              label={t("按平台筛选")}
              value={platform}
              onValueChange={(next) => {
                setPlatform(next)
                setPage(1)
              }}
              options={[
                { value: "", label: t("所有平台") },
                ...platforms.map((value) => ({ value, label: value })),
              ]}
            />
            <SelectField
              label={t("模型排序")}
              value={sort}
              onValueChange={(next) => {
                setSort(next)
                setPage(1)
              }}
              options={[
                { value: "name", label: t("按名称排序") },
                { value: "price", label: t("按输入单价升序") },
              ]}
            />
          </div>
          {state && !state.error && (
            <p className={styles.summary} aria-live="polite">
              {t("显示 {0} 个模型，共 {1} 个", visible.length, entries.length)}
            </p>
          )}
        </>
      )}
      {visible.length ? (
        <div className={featured ? "feature-list" : styles.grid}>
          {visible.map((entry) =>
            featured ? (
              <FeaturedModel key={entryKey(entry)} entry={entry} />
            ) : (
              <CatalogCard key={entry.model.name} entry={entry} />
            )
          )}
        </div>
      ) : (
        <CatalogState state={state} />
      )}
      {!featured && pages > 1 && (
        <div className="pager">
          <Button
            variant="outline"
            disabled={current <= 1}
            onClick={() => setPage(current - 1)}
          >
            {t("上一页")}
          </Button>
          <span>
            {t("第")} {current} / {pages} {t("页")}
          </span>
          <Button
            variant="outline"
            disabled={current >= pages}
            onClick={() => setPage(current + 1)}
          >
            {t("下一页")}
          </Button>
        </div>
      )}
    </>
  )
}

function CatalogCard({ entry }: { entry: Entry }) {
  const { t } = useI18n()
  const { model, group, category } = entry
  return (
    <article className={styles.card}>
      <div className={styles.cardTop}>
        <ModelIcon model={model} />
        <Badge variant="secondary">{t(modelCategoryLabels[category])}</Badge>
      </div>
      <div className={styles.identity}>
        <h2>
          <Link href={modelHref(entry)} className={styles.cardLink}>
            {model.name}
          </Link>
        </h2>
        <p>
          {model.platform} · {group.name}
        </p>
      </div>
      <div className={styles.rates}>
        <Pricing
          rate={model.pricing}
          multiplier={effectiveMultiplier(entry)}
          showUnit
        />
      </div>
      <span className={styles.detail} aria-hidden="true">
        {t("查看详情")} <ArrowRight size={15} />
      </span>
    </article>
  )
}

function FeaturedModel({ entry }: { entry: Entry }) {
  const { t } = useI18n()
  const { model, group } = entry
  return (
    <Card className="featured-model">
      <CardContent className="model-content">
        <div className="model-name">
          <ModelIcon model={model} />
          <div>
            <Link href={modelHref(entry)}>
              <h3>{model.name}</h3>
            </Link>
            <p>
              {model.platform} · {group.name}
            </p>
          </div>
        </div>
        <div className="model-rates">
          <Pricing
            rate={model.pricing}
            multiplier={effectiveMultiplier(entry)}
          />
          {model.pricing &&
            !Object.hasOwn(requestUnits, model.pricing.billing_mode ?? "") && (
              <small>{t("USD / 百万 tokens")}</small>
            )}
        </div>
        <Button
          nativeButton={false}
          variant="secondary"
          className="model-detail-link"
          aria-label={t("查看 {0} 详情", model.name)}
          render={<Link href={modelHref(entry)} />}
        >
          {t("查看详情")}
        </Button>
      </CardContent>
    </Card>
  )
}
