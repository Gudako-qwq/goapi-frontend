"use client"

import { useI18n } from "@/lib/i18n/client"
import { Menu } from "@base-ui/react/menu"
import {
  ChevronDown,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Settings2,
} from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { AccountAvatar } from "@/components/shared/account-avatar"
import { message, type Profile } from "@/lib/goapi"
import styles from "./header-account-menu.module.css"

const items = [
  { href: "/account", label: "工作台", Icon: LayoutDashboard },
  { href: "/account/keys", label: "API Key", Icon: KeyRound },
  { href: "/account/settings", label: "账户设置", Icon: Settings2 },
]

export function HeaderAccountMenu({
  profile,
  signOut,
}: {
  profile: Profile
  signOut: () => Promise<void>
}) {
  const { t } = useI18n()
  const name = profile.username?.trim() || profile.email?.trim() || t("账户")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function logout() {
    setBusy(true)
    setError("")
    try {
      await signOut()
    } catch (error) {
      setError(t(message(error)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Menu.Root>
      <Menu.Trigger
        className={styles.trigger}
        aria-label={t("账户菜单，{0}", name)}
        title={name}
      >
        <AccountAvatar
          key={profile.avatar_url}
          url={profile.avatar_url}
          name={name}
          size={32}
          className={styles.avatar}
        />
        <span className={styles.name}>{name}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          className={styles.positioner}
          align="end"
          sideOffset={8}
        >
          <Menu.Popup className={styles.popup} aria-label={t("账户菜单")}>
            {items.map(({ href, label, Icon }) => (
              <Menu.LinkItem
                key={href}
                className={styles.item}
                closeOnClick
                render={<Link href={href} />}
              >
                <Icon size={16} aria-hidden="true" />
                {t(label)}
              </Menu.LinkItem>
            ))}
            <Menu.Separator className={styles.separator} />
            <Menu.Item
              className={`${styles.item} ${styles.logout}`}
              closeOnClick={false}
              disabled={busy}
              onClick={() => void logout()}
            >
              <LogOut size={16} aria-hidden="true" />
              {busy ? t("正在退出…") : t("退出登录")}
            </Menu.Item>
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
