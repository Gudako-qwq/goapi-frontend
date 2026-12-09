"use client"

import { useI18n } from "@/lib/i18n/client"
import Link from "next/link"
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react"
import { usePathname, useRouter } from "next/navigation"
import { X } from "lucide-react"
import { LanguageMenu } from "./language-menu"
import { HeaderAccountMenu } from "@/components/site/header-account-menu"
import { SiteBrand } from "@/components/site/site-brand"
import { SiteFooter } from "@/components/site/site-footer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  api,
  ApiError,
  message,
  type Settings,
  type Profile,
  type ProfileUpdate,
} from "@/lib/goapi"

type Mode = "login" | "register" | "forgot" | "2fa"
const SessionContext = createContext<{
  profile: Profile | null
  settings: Settings | null
  loading: boolean
  sessionError: string
  refresh: () => Promise<void>
  saveProfile: (update: ProfileUpdate) => Promise<void>
  openAuth: (mode?: Mode) => void
  signOut: () => Promise<void>
} | null>(null)

export function useSession() {
  const session = useContext(SessionContext)
  if (!session) throw new Error("Missing session provider")
  return session
}

async function readSession() {
  try {
    return { profile: await api<Profile>("user/profile"), error: "" }
  } catch (error) {
    return {
      profile: null,
      error:
        error instanceof ApiError && error.status === 401 ? "" : message(error),
    }
  }
}

export function SiteShell({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const [session, setSession] = useState<Awaited<
    ReturnType<typeof readSession>
  > | null>(null)
  const profile = session?.profile ?? null
  const loading = session === null
  const sessionError = session?.error ?? ""
  const [settings, setSettings] = useState<Settings | null>(null)
  const [mode, setMode] = useState<Mode | null>(null)
  const router = useRouter()
  const pathname = usePathname()

  async function refresh() {
    setSession(await readSession())
  }

  async function saveProfile(update: ProfileUpdate) {
    const updated = await api<Profile>("user", "PUT", update)
    setSession((current) =>
      current?.profile?.id === updated.id
        ? { profile: updated, error: "" }
        : current
    )
  }

  useEffect(() => {
    let active = true
    void readSession().then((value) => {
      if (active) setSession(value)
    })
    void api<Settings>("settings/public").then(
      (value) => {
        if (active) setSettings(value)
      },
      () => {}
    )
    return () => {
      active = false
    }
  }, [])

  async function signOut() {
    await api("auth/logout", "POST")
    setSession({ profile: null, error: "" })
    router.push("/")
  }

  return (
    <SessionContext.Provider
      value={{
        profile,
        settings,
        loading,
        sessionError,
        refresh,
        saveProfile,
        openAuth: (value = "login") => setMode(value),
        signOut,
      }}
    >
      <div
        className="site-content"
        data-workspace={
          pathname === "/account" || pathname.startsWith("/account/")
            ? ""
            : undefined
        }
      >
        <header className="site-header">
          <div className="header-inner">
            <SiteBrand eager />
            <nav aria-label={t("主导航")}>
              {(
                [
                  ["/", t("首页")],
                  ["/models", t("模型")],
                  ["/docs", t("文档")],
                ] as const
              ).map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={
                    pathname === href || pathname.startsWith(href + "/")
                      ? "page"
                      : undefined
                  }
                >
                  {t(label)}
                </Link>
              ))}
            </nav>
            <div className="header-actions">
              <LanguageMenu />
              {profile ? (
                <HeaderAccountMenu
                  key={profile.id}
                  profile={profile}
                  signOut={signOut}
                />
              ) : (
                <>
                  <Button variant="ghost" onClick={() => setMode("login")}>
                    {t("登录")}
                  </Button>
                  {settings?.registration_enabled && (
                    <Button
                      variant="outline"
                      className="header-outline"
                      onClick={() => setMode("register")}
                    >
                      {t("注册")}
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        </header>
        {children}
      </div>
      <SiteFooter />
      {mode && <AuthDialog key={mode} mode={mode} switchMode={setMode} />}
    </SessionContext.Provider>
  )
}

const titles: Record<Mode, string> = {
  login: "登录 GoAPI",
  register: "创建账户",
  forgot: "找回密码",
  "2fa": "双重验证",
}

function AuthDialog({
  mode,
  switchMode,
}: {
  mode: Mode
  switchMode: (mode: Mode | null) => void
}) {
  const { t } = useI18n()
  const { settings, refresh } = useSession()
  const [email, setEmail] = useState("")
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [sending, setSending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError("")
    const data = Object.fromEntries(new FormData(event.currentTarget))
    const confirm = data.confirm
    delete data.confirm
    try {
      if (mode === "register" && confirm !== data.password)
        throw new Error(t("两次输入的密码不一致。"))
      const result = await api<{ requires_2fa?: boolean }>(
        `auth/${{ login: "login", register: "register", "2fa": "login/2fa", forgot: "forgot-password" }[mode]}`,
        "POST",
        data
      )
      if (mode === "forgot")
        setNotice(t("如果该邮箱已注册，你将收到密码重置邮件。"))
      else if (result?.requires_2fa) switchMode("2fa")
      else {
        await refresh()
        switchMode(null)
      }
    } catch (err) {
      setError(t(message(err)))
    } finally {
      setBusy(false)
    }
  }

  async function sendCode() {
    setSending(true)
    setError("")
    try {
      await api("auth/send-verify-code", "POST", { email })
      setNotice(t("验证码已发送，请检查邮件。"))
    } catch (err) {
      setError(t(message(err)))
    } finally {
      setSending(false)
    }
  }

  return (
    <dialog
      ref={(element) => {
        if (element && !element.open) element.showModal()
      }}
      onCancel={() => switchMode(null)}
      className="auth-dialog"
      aria-labelledby="auth-title"
    >
      <div className="dialog-heading">
        <h2 id="auth-title">{t(titles[mode])}</h2>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("关闭")}
          onClick={() => switchMode(null)}
        >
          <X />
        </Button>
      </div>
      <form className="form-stack" onSubmit={submit}>
        {mode !== "2fa" && (
          <label>
            {t("邮箱")}
            <Input
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
        )}
        {(mode === "login" || mode === "register") && (
          <label>
            {t("密码")}
            <Input
              name="password"
              type="password"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              minLength={mode === "register" ? 6 : undefined}
              required
            />
          </label>
        )}
        {mode === "register" && (
          <label>
            {t("确认密码")}
            <Input
              name="confirm"
              type="password"
              autoComplete="new-password"
              minLength={6}
              required
            />
          </label>
        )}
        {mode === "register" && settings?.email_verify_enabled && (
          <label>
            {t("邮箱验证码")}
            <span className="inline-form">
              <Input name="verify_code" autoComplete="one-time-code" required />
              <Button
                type="button"
                variant="outline"
                disabled={sending || !email.includes("@")}
                onClick={sendCode}
              >
                {t("发送验证码")}
              </Button>
            </span>
          </label>
        )}
        {mode === "register" && settings?.invitation_code_enabled && (
          <label>
            {t("邀请码")}
            <Input name="invitation_code" required />
          </label>
        )}
        {mode === "2fa" && (
          <div className="form-stack">
            <Label htmlFor="totp">{t("身份验证器验证码")}</Label>
            <Input
              id="totp"
              name="totp_code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              required
            />
          </div>
        )}
        {error && (
          <p className="error-box" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="notice">
            {notice}
          </p>
        )}
        <Button type="submit" className="brand-button" disabled={busy}>
          {busy
            ? t("提交中…")
            : {
                login: t("登录"),
                register: t("注册"),
                forgot: t("发送重置邮件"),
                "2fa": t("验证"),
              }[mode]}
        </Button>
      </form>
      <div className="auth-links">
        {mode !== "login" && (
          <button onClick={() => switchMode("login")}>{t("返回登录")}</button>
        )}
        {mode === "login" && settings?.registration_enabled && (
          <button onClick={() => switchMode("register")}>
            {t("创建账户")}
          </button>
        )}
        {mode === "login" && settings?.password_reset_enabled && (
          <button onClick={() => switchMode("forgot")}>
            {t("忘记密码？")}
          </button>
        )}
      </div>
    </dialog>
  )
}
