"use client"

import { useI18n } from "@/lib/i18n/client"
import type { Translate } from "@/lib/i18n/locales"
import { useState, type FormEvent } from "react"
import { CircleCheck, CreditCard, Gift, Info, Ticket } from "lucide-react"
import { useSession } from "@/components/site/site-shell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { api, date, message, money, type Page } from "@/lib/goapi"
import { Pagination, useResource } from "../../_components/workspace-parts"
import styles from "./workspace-redeem.module.css"

type Redemption = {
  id: number
  type: string
  value: number
  used_at?: string | null
  validity_days?: number
}

const typeLabels: Record<string, string> = {
  balance: "余额充值",
  concurrency: "并发额度",
  subscription: "订阅",
  invitation: "邀请码",
  admin_balance: "余额调整",
  admin_concurrency: "并发额度调整",
}

function redemptionValue(item: Redemption, t: Translate, locale: string) {
  switch (item.type) {
    case "balance":
    case "admin_balance":
      return money(item.value, locale)
    case "concurrency":
    case "admin_concurrency":
      return item.value.toLocaleString(locale)
    case "subscription":
      return item.validity_days ? t("{0} 天", item.validity_days) : "—"
    default:
      return "—"
  }
}

export function Redeem() {
  const { t, locale } = useI18n()
  const { profile, refresh } = useSession()
  const [code, setCode] = useState("")
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{
    text: string
    error?: boolean
  } | null>(null)
  const history = useResource<Page<Redemption>>(
    `redeem/history?page=${page}&page_size=15`
  )

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedCode = code.trim()
    if (busy || !trimmedCode) return
    setBusy(true)
    setFeedback(null)
    try {
      const result = await api<Redemption>("redeem", "POST", {
        code: trimmedCode,
      })
      setCode("")
      const value = redemptionValue(result, t, locale)
      const type = t(typeLabels[result.type] ?? result.type)
      setFeedback({
        text:
          value === "—"
            ? t("兑换成功。")
            : t("兑换成功，{0} {1}。", type, value),
      })
      setPage(1)
      history.reload()
      await refresh()
    } catch (err) {
      setFeedback({ text: t(message(err)), error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={styles.page} aria-labelledby="redeem-title">
      <div className={styles.stack}>
        <Card className={styles.balanceCard}>
          <CardContent className={styles.balance} aria-live="polite">
            <span className={styles.balanceIcon}>
              <CreditCard aria-hidden="true" />
            </span>
            <h2>{t("当前余额")}</h2>
            <strong>{profile ? money(profile.balance, locale) : "—"}</strong>
            <p>
              {t("并发额度")}{" "}
              {profile?.concurrency?.toLocaleString(locale) ?? "—"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <form className={styles.form} onSubmit={submit}>
              <div>
                <label htmlFor="redeem-code">{t("兑换码")}</label>
                <div className={styles.input}>
                  <Gift aria-hidden="true" />
                  <Input
                    id="redeem-code"
                    name="code"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    placeholder={t("请输入兑换码")}
                    aria-describedby="redeem-code-hint"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    disabled={busy}
                    required
                  />
                </div>
                <p id="redeem-code-hint" className={styles.hint}>
                  {t("兑换码区分大小写。")}
                </p>
              </div>
              {feedback && (
                <p
                  className={feedback.error ? "error-box" : styles.notice}
                  role={feedback.error ? "alert" : "status"}
                >
                  {feedback.text}
                </p>
              )}
              <Button
                type="submit"
                className="brand-button"
                disabled={busy || !code.trim()}
              >
                <CircleCheck aria-hidden="true" />
                {busy ? t("正在兑换…") : t("兑换")}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className={styles.infoCard}>
          <CardContent className={styles.info}>
            <span className={styles.infoIcon}>
              <Info aria-hidden="true" />
            </span>
            <div>
              <h2>{t("关于兑换码")}</h2>
              <ul>
                <li>{t("每个兑换码只能使用一次。")}</li>
                <li>
                  {t("兑换内容取决于兑换码类型，包括余额、并发额度和订阅。")}
                </li>
                <li>{t("兑换成功后，余额和并发额度会自动更新。")}</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className={styles.activityHeading}>
            <h2>{t("最近活动")}</h2>
          </CardHeader>
          <CardContent className={styles.activity} aria-busy={history.loading}>
            {history.error ? (
              <p className="error-box" role="alert">
                {t(history.error)}
              </p>
            ) : history.data?.items.length ? (
              <>
                <ul className={styles.activities}>
                  {history.data.items.map((item) => (
                    <li key={item.id}>
                      <span className={styles.activityIcon}>
                        <Ticket aria-hidden="true" />
                      </span>
                      <div>
                        <strong>{t(typeLabels[item.type] ?? item.type)}</strong>
                        {item.used_at && (
                          <time dateTime={item.used_at}>
                            {date(item.used_at, locale)}
                          </time>
                        )}
                      </div>
                      <strong>{redemptionValue(item, t, locale)}</strong>
                    </li>
                  ))}
                </ul>
                <Pagination
                  page={page}
                  count={history.data.pages}
                  onChange={setPage}
                />
              </>
            ) : (
              <p className={styles.empty} role="status">
                {history.loading ? t("正在加载…") : t("暂无兑换记录")}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
