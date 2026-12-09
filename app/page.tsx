import { getServerI18n } from "@/lib/i18n/server"
import Link from "next/link"
import { ArrowRight, KeyRound, Layers3 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ModelCatalog } from "@/app/models/_components/model-catalog"
import { HomeFeatureCards } from "./_components/home-feature-cards"

export default async function Home() {
  const { t } = await getServerI18n()
  return (
    <main>
      <section className="hero">
        <div className="page-width">
          <h1>
            {t("接入 AI 模型")}
            <br />
            <span>{t("掌握调用成本")}</span>
          </h1>
          <p>
            {t("浏览文本模型与分组定价，使用 API Key 把模型接入你的应用。")}
          </p>
          <div className="hero-actions">
            <Button
              nativeButton={false}
              className="brand-button"
              size="lg"
              render={<Link href="/account/keys" />}
            >
              <KeyRound /> {t("获取 API Key")}
            </Button>
            <Button
              nativeButton={false}
              variant="outline"
              size="lg"
              render={<Link href="/models" />}
            >
              <Layers3 /> {t("浏览模型")}
            </Button>
          </div>
          <ol
            aria-label={t("上手步骤")}
            className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-[var(--goapi-muted)] sm:text-sm"
          >
            <li className="flex items-center gap-2.5">
              {t("1. 注册账号")} <ArrowRight size={14} aria-hidden="true" />
            </li>
            <li className="flex items-center gap-2.5">
              {t("2. 选择模型")} <ArrowRight size={14} aria-hidden="true" />
            </li>
            <li>{t("3. 开始调用")}</li>
          </ol>
        </div>
      </section>
      <section className="page-width page-section">
        <div className="section-title">
          <div>
            <h2>{t("模型与价格")}</h2>
            <p>{t("查看当前分组配置的文本模型与美元计费标准。")}</p>
          </div>
          <Button
            nativeButton={false}
            variant="outline"
            render={<Link href="/models" />}
          >
            {t("全部模型")}
          </Button>
        </div>
        <ModelCatalog featured />
        <HomeFeatureCards />
      </section>
    </main>
  )
}
