"use client"

import { useI18n } from "@/lib/i18n/client"
import Link from "next/link"
import { useState } from "react"
import {
  Activity,
  Gauge,
  KeyRound,
  Settings2,
  Ticket,
  Wallet,
} from "lucide-react"
import { useSession } from "@/components/site/site-shell"
import { Button } from "@/components/ui/button"
import type { Section } from "@/lib/goapi"
import { Billing } from "../_sections/billing/workspace-billing"
import { KeyManager } from "../_sections/keys/key-manager"
import { Overview } from "../_sections/overview/workspace-overview"
import { Redeem } from "../_sections/redeem/workspace-redeem"
import { AccountSettings } from "../_sections/settings/account-settings"
import { Usage } from "../_sections/usage/workspace-usage"

const navigation = {
  overview: { name: "总览", icon: Gauge, href: "/account" },
  keys: { name: "API Key", icon: KeyRound, href: "/account/keys" },
  usage: { name: "用量记录", icon: Activity, href: "/account/usage" },
  redeem: { name: "兑换码", icon: Ticket, href: "/account/redeem" },
  billing: { name: "余额与账单", icon: Wallet, href: "/account/billing" },
  settings: { name: "账户设置", icon: Settings2, href: "/account/settings" },
}

export function Workspace({ section }: { section: Section }) {
  const { t } = useI18n()
  const { profile, openAuth, loading, sessionError } = useSession()
  const [navigationOpen, setNavigationOpen] = useState(false)
  if (!profile)
    return (
      <main className="page-width page-section">
        <div className="empty-state signed-out">
          <h1>{t("你的 API 工作台")}</h1>
          {loading ? (
            <p role="status">{t("正在检查登录状态…")}</p>
          ) : (
            <>
              <p>{t(sessionError) || t("登录后管理余额、用量和 API Key。")}</p>
              <Button className="brand-button" onClick={() => openAuth()}>
                {t("登录")}
              </Button>
            </>
          )}
        </div>
      </main>
    )
  return (
    <main className="workspace page-width">
      <aside className="workspace-nav">
        <p>{t("个人工作台")}</p>
        <Button
          variant="outline"
          className="workspace-menu-trigger"
          aria-controls="workspace-links"
          aria-expanded={navigationOpen}
          onClick={() => setNavigationOpen(!navigationOpen)}
        >
          {t("工作台菜单")}
        </Button>
        <nav
          id="workspace-links"
          data-open={navigationOpen}
          aria-label={t("工作台导航")}
        >
          {Object.entries(navigation).map(([id, item]) => (
            <Link
              key={id}
              href={item.href}
              aria-current={id === section ? "page" : undefined}
              onClick={() => setNavigationOpen(false)}
            >
              <item.icon />
              {t(item.name)}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="workspace-main" data-section={section} key={section}>
        {section === "overview" && <Overview />}
        {section === "keys" && <KeyManager />}
        {section === "usage" && <Usage />}
        {section === "billing" && <Billing />}
        {section === "redeem" && <Redeem />}
        {section === "settings" && <AccountSettings />}
      </div>
    </main>
  )
}
