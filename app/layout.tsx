import type { Metadata } from "next"
import "./globals.css"
import { I18nProvider } from "@/lib/i18n/client"
import { getServerI18n } from "@/lib/i18n/server"
import { SiteShell } from "@/components/site/site-shell"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerI18n()
  return {
    title: { default: t("GoAPI · 模型与工作台"), template: "%s · GoAPI" },
    description: t("浏览文本模型和价格，管理 API Key、用量与账单。"),
    icons: "/goapi.svg",
  }
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { locale, messages } = await getServerI18n()
  return (
    <html lang={locale}>
      <body>
        <I18nProvider locale={locale} messages={messages}>
          <SiteShell>{children}</SiteShell>
        </I18nProvider>
      </body>
    </html>
  )
}
