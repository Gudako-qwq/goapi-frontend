"use client"

import { useI18n } from "@/lib/i18n/client"
import { useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useSession } from "@/components/site/site-shell"
import { api, message } from "@/lib/goapi"

export default function ResetPasswordPage() {
  const { t } = useI18n()
  const { openAuth } = useSession()
  const [error, setError] = useState("")
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setBusy(true)
    const query = new URLSearchParams(location.search)
    try {
      if (!query.get("email") || !query.get("token"))
        throw new Error(t("重置链接不完整，请重新申请。"))
      await api("auth/reset-password", "POST", {
        email: query.get("email"),
        token: query.get("token"),
        new_password: new FormData(event.currentTarget).get("password"),
      })
      setDone(true)
      history.replaceState(null, "", location.pathname)
    } catch (err) {
      setError(t(message(err)))
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="page-width narrow page-section">
      <h1>{t("重置密码")}</h1>
      {done ? (
        <>
          <p className="notice">{t("密码已重置。")}</p>
          <Button onClick={() => openAuth()}>{t("登录")}</Button>
        </>
      ) : (
        <form className="form-stack" onSubmit={submit}>
          <label>
            {t("新密码")}
            <Input
              name="password"
              type="password"
              minLength={6}
              autoComplete="new-password"
              required
            />
          </label>
          {error && (
            <p role="alert" className="error-box">
              {error}
            </p>
          )}
          <Button type="submit" className="brand-button" disabled={busy}>
            {t("保存新密码")}
          </Button>
        </form>
      )}
    </main>
  )
}
