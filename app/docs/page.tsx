"use client"

import { useI18n } from "@/lib/i18n/client"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ApiSample } from "@/components/shared/api-sample"
import { useSession } from "@/components/site/site-shell"

export default function DocsPage() {
  const { t } = useI18n()
  const { settings } = useSession()
  const base = (
    process.env.NEXT_PUBLIC_GATEWAY_URL ||
    settings?.api_base_url ||
    "https://api.example.com"
  ).replace(/\/(v1)?\/?$/, "")
  return (
    <main className="page-width narrow page-section">
      <div className="page-title">
        <h1>{t("开发文档")}</h1>
        <p>{t("从创建 API Key 到完成第一次文本请求。")}</p>
      </div>
      <ol className="doc-steps">
        <li>
          <h2>{t("创建 API Key")}</h2>
          <p>
            {t(
              "在工作台选择分组，按需设置预算和有效期。把 Key 保存在服务端环境变量"
            )}{" "}
            <code>GOAPI_API_KEY</code>
            {t("中。")}
          </p>
          <Button
            nativeButton={false}
            variant="outline"
            render={<Link href="/account/keys" />}
          >
            {t("管理 API Key")}
          </Button>
        </li>
        <li>
          <h2>{t("选择模型")}</h2>
          <p>
            {t(
              "从 Key 所属分组中选择模型。将示例中的模型 ID 替换成你选用的模型。"
            )}
          </p>
          <Button
            nativeButton={false}
            variant="outline"
            render={<Link href="/models" />}
          >
            {t("查看模型")}
          </Button>
        </li>
        <li id="api-example">
          <h2>{t("发送请求")}</h2>
          <ApiSample base={base} model="gpt-4.1" />
        </li>
      </ol>
    </main>
  )
}
