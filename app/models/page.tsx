import type { Metadata } from "next"
import { ModelCatalog } from "./_components/model-catalog"
import { getServerI18n } from "@/lib/i18n/server"
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerI18n()
  return { title: t("模型目录") }
}
export default async function ModelsPage() {
  const { t } = await getServerI18n()
  return (
    <main className="page-width page-section catalog-page">
      <div className="page-title">
        <h1>{t("模型目录")}</h1>
      </div>
      <ModelCatalog />
    </main>
  )
}
