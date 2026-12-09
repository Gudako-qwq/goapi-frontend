"use client"

import { Menu } from "@base-ui/react/menu"
import { Check, ChevronDown, Globe } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { useI18n } from "@/lib/i18n/client"
import { isLocale, localeCookie, localeNames } from "@/lib/i18n/locales"
import styles from "./header-account-menu.module.css"

export function LanguageMenu() {
  const router = useRouter()
  const { locale, t } = useI18n()
  const [pending, startTransition] = useTransition()
  const label = t("界面语言")
  const name = localeNames[locale]

  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`${label}: ${name}`}
        title={label}
        disabled={pending}
        className={`${styles.trigger} ${styles.languageTrigger}`}
      >
        <Globe size={18} aria-hidden="true" />
        <span lang={locale}>{name}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          className={styles.positioner}
          align="end"
          sideOffset={8}
        >
          <Menu.Popup className={styles.popup} aria-label={label}>
            {Object.entries(localeNames).map(([code, name]) => (
              <Menu.Item
                key={code}
                className={styles.item}
                onClick={() => {
                  if (code === locale || !isLocale(code)) return
                  const secure =
                    window.location.protocol === "https:" ? "; Secure" : ""
                  document.cookie = `${localeCookie}=${code}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
                  startTransition(() => router.refresh())
                }}
              >
                <span lang={code}>{name}</span>
                {code === locale && (
                  <Check
                    size={16}
                    className="ml-auto"
                    aria-label={t("已选中")}
                  />
                )}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
