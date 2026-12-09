import { getServerI18n } from "@/lib/i18n/server"
import { Layers3, ShieldCheck, Wallet } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"

const features = [
  {
    title: "模型目录",
    description: "查看当前账户和分组可用的模型，按平台或类型筛选。",
    Icon: Layers3,
  },
  {
    title: "账户计费",
    description: "在工作台查看账户余额，并核对每次 API 调用的实际费用。",
    Icon: Wallet,
  },
  {
    title: "个人工作台",
    description: "在工作台管理 API Key。操练场对话记录保存在当前浏览器。",
    Icon: ShieldCheck,
  },
]

export async function HomeFeatureCards() {
  const { t } = await getServerI18n()
  return (
    <ul aria-label={t("平台功能")} className="mt-16 grid gap-4 md:grid-cols-3">
      {features.map(({ title, description, Icon }) => (
        <li key={title}>
          <Card className="h-full border ring-0 [--card-spacing:--spacing(6)]">
            <CardContent>
              <Icon
                size={24}
                aria-hidden="true"
                className="mb-3 text-[var(--goapi-blue)]"
              />
              <h3 className="text-base">{t(title)}</h3>
              <p className="mt-1.5 text-[var(--goapi-muted)]">
                {t(description)}
              </p>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  )
}
