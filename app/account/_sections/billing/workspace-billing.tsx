"use client"

import { useI18n } from "@/lib/i18n/client"
import Image from "next/image"
import { useState, type FormEvent } from "react"
import { ArrowRight, CreditCard, RefreshCw, Wallet } from "lucide-react"
import QRCode from "qrcode"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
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
  type Checkout,
  type NewOrder,
  type Order,
  type Page,
} from "@/lib/goapi"
import {
  Panel,
  Pagination,
  useResource,
} from "../../_components/workspace-parts"
import styles from "./workspace-billing.module.css"

const paymentLabels: Record<string, string> = {
  stripe: "卡片 · Stripe",
  alipay: "支付宝",
  wxpay: "微信支付",
  airwallex: "Airwallex",
  easypay: "易支付",
}
const sdkMethods = new Set(["stripe", "airwallex"])
const orderStatus: Record<string, string> = {
  PENDING: "待支付",
  PAID: "已支付",
  FULFILLING: "入账中",
  COMPLETED: "已到账",
  EXPIRED: "已过期",
  CANCELLED: "已取消",
  FAILED: "失败",
  REFUNDED: "已退款",
}

function paymentLink(value?: string) {
  if (!value) return
  try {
    const url = new URL(value)
    if (
      ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    )
      return url.href
  } catch {}
}

function paymentCurrency(value?: string) {
  return value && /^[A-Z]{3}$/.test(value) ? value : "CNY"
}

export function Billing() {
  const { t, locale } = useI18n()
  const { profile, settings, refresh } = useSession()
  const [page, setPage] = useState(1)
  const checkout = useResource<Checkout>(
    settings?.payment_enabled ? "payment/checkout-info" : null
  )
  const usage = useResource<{ total_actual_cost: number }>(
    "usage/dashboard/stats"
  )
  const orders = useResource<Page<Order>>(
    `payment/orders/my?order_type=balance&page=${page}&page_size=15`
  )
  const [method, setMethod] = useState("")
  const [order, setOrder] = useState<NewOrder | null>(null)
  const [qr, setQR] = useState("")
  const [creating, setCreating] = useState(false)
  const [checking, setChecking] = useState<number | null>(null)
  const [createError, setCreateError] = useState("")
  const [orderFeedback, setOrderFeedback] = useState<{
    text: string
    error?: boolean
    source: "checkout" | "list"
  } | null>(null)

  const methods = Object.entries(checkout.data?.methods ?? {})
  const available = methods.filter(([id]) => !sdkMethods.has(id))
  const selected = available.some(([id]) => id === method)
    ? method
    : available[0]?.[0]
  const currency = paymentCurrency(
    checkout.data?.methods[selected ?? ""]?.currency
  )
  const min = checkout.data?.global_min || undefined
  const max = checkout.data?.global_max || undefined
  const orderPayUrl = paymentLink(order?.pay_url)

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (
      creating ||
      order ||
      !selected ||
      !settings?.payment_enabled ||
      checkout.data?.balance_disabled !== false
    )
      return
    const amount = Number(new FormData(event.currentTarget).get("amount"))
    if (!Number.isFinite(amount) || amount <= 0) return
    setCreating(true)
    setCreateError("")
    try {
      const created = await api<NewOrder>("payment/orders", "POST", {
        amount,
        payment_type: selected,
      })
      setOrder(created)
      setQR("")
      orders.reload()
      if (created.qr_code) {
        setQR(
          await QRCode.toDataURL(created.qr_code, { width: 208, margin: 2 })
        )
      }
    } catch (err) {
      setCreateError(t(message(err)))
    } finally {
      setCreating(false)
    }
  }

  async function verify(
    orderId: number,
    outTradeNo: string,
    source: "checkout" | "list" = "list"
  ) {
    if (checking !== null || !outTradeNo) return
    setChecking(orderId)
    setOrderFeedback(null)
    try {
      const latest = await api<Order>("payment/orders/verify", "POST", {
        out_trade_no: outTradeNo,
      })
      const status = t(orderStatus[latest.status] || latest.status)
      setOrderFeedback({ text: t("订单 {0}：{1}", outTradeNo, status), source })
      orders.reload()
      usage.reload()
      await refresh()
      if (
        ["COMPLETED", "EXPIRED", "CANCELLED", "FAILED", "REFUNDED"].includes(
          latest.status
        )
      ) {
        setOrder((current) => (current?.order_id === orderId ? null : current))
      }
    } catch (err) {
      setOrderFeedback({ text: t(message(err)), error: true, source })
    } finally {
      setChecking(null)
    }
  }

  return (
    <section className={styles.page} aria-labelledby="billing-title">
      <header className="workspace-list-header">
        <div>
          <h1 id="billing-title">{t("余额与账单")}</h1>
          {profile?.email && <p>{profile.email}</p>}
        </div>
      </header>

      <Card className={styles.wallet}>
        <CardContent className={styles.walletGrid}>
          <div>
            <p>{t("可用余额")}</p>
            <strong>{profile ? money(profile.balance, locale) : "—"}</strong>
            <small>{t("当前钱包余额（美元）。")}</small>
          </div>
          <div>
            <p>{t("总使用量")}</p>
            <strong>
              {usage.data ? money(usage.data.total_actual_cost, locale) : "—"}
            </strong>
            <small>
              {usage.error
                ? t("暂时无法读取累计费用。")
                : t("累计实际扣费（美元）。")}
            </small>
          </div>
        </CardContent>
      </Card>

      <Panel title={t("充值金额")}>
        {checkout.error ? (
          <p className="error-box" role="alert">
            {t(checkout.error || "")}
          </p>
        ) : !settings || checkout.loading ? (
          <p className="muted" role="status">
            {t("正在读取支付渠道…")}
          </p>
        ) : !settings.payment_enabled ? (
          <p className="muted">{t("充值功能暂未开放。")}</p>
        ) : checkout.data?.balance_disabled ? (
          <p className="muted">{t("当前网关已关闭余额充值。")}</p>
        ) : !methods.length ? (
          <p className="muted">{t("当前网关暂无可用的余额充值渠道。")}</p>
        ) : (
          !order && (
            <form className={styles.funding} onSubmit={create}>
              <label className={styles.field}>
                {t("充值金额（")}
                {currency}）
                <Input
                  name="amount"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={min}
                  max={max}
                  defaultValue={Math.min(
                    max ?? Infinity,
                    Math.max(10, min ?? 0)
                  )}
                  required
                />
              </label>
              <fieldset className={styles.methods} disabled={creating}>
                <legend>{t("支付方式")}</legend>
                {methods.map(([id, config]) => {
                  const unavailable = sdkMethods.has(id)
                  const Icon = id === "stripe" ? CreditCard : Wallet
                  return (
                    <label
                      key={id}
                      className={styles.method}
                      data-selected={id === selected}
                      data-unavailable={unavailable}
                    >
                      <input
                        type="radio"
                        name="payment_type"
                        value={id}
                        checked={id === selected}
                        disabled={unavailable}
                        onChange={() => setMethod(id)}
                      />
                      <Icon aria-hidden="true" />
                      <span>
                        <strong>
                          {config.display_name || t(paymentLabels[id] || id)}
                        </strong>
                        {unavailable && (
                          <small>{t("该渠道的专用收银台暂未接入")}</small>
                        )}
                      </span>
                      {id === selected && (
                        <small className={styles.selected}>{t("已选中")}</small>
                      )}
                    </label>
                  )
                })}
              </fieldset>
              <div className={styles.submitRow}>
                <p className="muted">
                  {t("请在结账时确认最终付款金额和币种。")}
                </p>
                <Button
                  type="submit"
                  className="brand-button"
                  disabled={!selected || creating}
                >
                  {creating ? t("正在创建订单…") : t("继续付款")}
                  <ArrowRight />
                </Button>
              </div>
            </form>
          )
        )}
        {createError && (
          <p className="error-box" role="alert">
            {createError}
          </p>
        )}
        {order && (
          <div className="inset-form form-stack">
            <h3>
              {t("充值订单")} {order.out_trade_no || order.order_id}
            </h3>
            <p>
              {t("应付")} {order.pay_amount.toLocaleString(locale)}{" "}
              {paymentCurrency(order.currency)} {t("· 预计入账")}{" "}
              {money(order.amount, locale)}
            </p>
            {qr && (
              <Image
                src={qr}
                alt={t("支付二维码")}
                width={208}
                height={208}
                unoptimized
              />
            )}
            {!qr && !orderPayUrl && !creating && (
              <p className="muted">
                {t("该订单暂未返回可用的支付链接或二维码。")}
              </p>
            )}
            <div className="quick-actions">
              {orderPayUrl && (
                <Button
                  nativeButton={false}
                  render={
                    <a
                      href={orderPayUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  }
                  className="brand-button"
                >
                  {t("前往支付")}
                </Button>
              )}
              <Button
                variant="outline"
                disabled={checking !== null || !order.out_trade_no}
                onClick={() =>
                  void verify(
                    order.order_id,
                    order.out_trade_no ?? "",
                    "checkout"
                  )
                }
              >
                {t("检查状态")}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setOrder(null)
                  setQR("")
                  setCreateError("")
                }}
              >
                {t("返回充值表单")}
              </Button>
            </div>
          </div>
        )}
        {orderFeedback?.source === "checkout" && (
          <p
            className={orderFeedback.error ? "error-box" : "notice"}
            role={orderFeedback.error ? "alert" : "status"}
          >
            {orderFeedback.text}
          </p>
        )}
      </Panel>

      <section
        className="workspace-list-table"
        aria-labelledby="billing-orders-title"
      >
        <header className={styles.ordersHeading}>
          <h2 id="billing-orders-title">{t("充值订单")}</h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("刷新充值订单")}
            disabled={orders.loading}
            onClick={() => {
              orders.reload()
              usage.reload()
              void refresh()
            }}
          >
            <RefreshCw />
          </Button>
        </header>
        {orderFeedback?.source === "list" && (
          <p
            className={`${styles.orderFeedback} ${orderFeedback.error ? "error-box" : "notice"}`}
            role={orderFeedback.error ? "alert" : "status"}
          >
            {orderFeedback.text}
          </p>
        )}
        {orders.error && (
          <p className="error-box" role="alert">
            {t(orders.error || "")}
          </p>
        )}
        <Table aria-busy={orders.loading} className={styles.orders}>
          <TableHeader>
            <TableRow>
              {[
                t("订单号"),
                t("入账金额（USD）"),
                t("支付方式"),
                t("状态"),
                t("创建时间"),
                t("操作"),
              ].map((title) => (
                <TableHead key={title} scope="col">
                  {title}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.data?.items.map((item) => (
              <TableRow key={item.id}>
                <TableCell>{item.out_trade_no || item.id}</TableCell>
                <TableCell>{money(item.amount, locale)}</TableCell>
                <TableCell>
                  {t(paymentLabels[item.payment_type] || item.payment_type)}
                </TableCell>
                <TableCell>
                  {t(orderStatus[item.status] || item.status)}
                </TableCell>
                <TableCell>{date(item.created_at, locale)}</TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={checking !== null || !item.out_trade_no}
                    onClick={() => void verify(item.id, item.out_trade_no)}
                  >
                    {checking === item.id ? t("查询中…") : t("检查状态")}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!orders.data?.items.length && (
              <TableRow>
                <TableCell colSpan={6} className="table-empty">
                  {orders.loading
                    ? t("正在加载…")
                    : orders.error
                      ? t("充值订单加载失败")
                      : t("暂无充值订单")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <footer className="workspace-list-footer">
          {orders.data && <span>{t("共 {0} 条记录", orders.data.total)}</span>}
          <Pagination
            page={page}
            count={orders.data?.pages ?? page}
            onChange={setPage}
            alwaysVisible
          />
        </footer>
      </section>
    </section>
  )
}
