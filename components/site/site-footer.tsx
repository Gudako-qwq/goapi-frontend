import { useI18n } from "@/lib/i18n/client"
import Link from "next/link"
import { SiteBrand } from "@/components/site/site-brand"
import styles from "./site-footer.module.css"

const sections: {
  title: string
  items: { label: string; href?: string }[]
}[] = [
  {
    title: "产品",
    items: [
      { label: "模型", href: "/models" },
      { label: "游乐场" },
      { label: "定价", href: "/models" },
      { label: "API 密钥", href: "/account/keys" },
      { label: "用量", href: "/account/usage" },
      { label: "企业" },
    ],
  },
  {
    title: "公司",
    items: [
      { label: "关于" },
      { label: "博客" },
      { label: "隐私" },
      { label: "服务条款" },
      { label: "支持" },
      { label: "数据" },
    ],
  },
  {
    title: "开发者",
    items: [
      { label: "文档", href: "/docs" },
      { label: "API 参考", href: "/docs#api-example" },
      { label: "开发者平台", href: "/account" },
      { label: "状态" },
      { label: "连接" },
    ],
  },
]

export function SiteFooter() {
  const { t } = useI18n()
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.main}>
          <div className={styles.identity}>
            <SiteBrand />
            <p>
              {t("一个 API，")}
              <br />
              {t("更多可能。")}
            </p>
            <small>© {new Date().getUTCFullYear()} GoAPI</small>
          </div>
          <nav className={styles.columns} aria-label={t("页脚导航")}>
            {sections.map(({ title, items }) => (
              <div key={title}>
                <h2>{t(title)}</h2>
                <ul>
                  {items.map(({ label, href }) => (
                    <li key={label}>
                      {href ? (
                        <Link href={href}>{t(label)}</Link>
                      ) : (
                        <span>{t(label)}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className={styles.bottom}>
          <p>{t("浏览模型、接入 API、管理用量。")}</p>
        </div>
      </div>
    </footer>
  )
}
