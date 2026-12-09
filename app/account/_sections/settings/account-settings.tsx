"use client"

import { useI18n } from "@/lib/i18n/client"
import { AccountAvatar } from "@/components/shared/account-avatar"
import { useRef, useState, type ChangeEvent, type FormEvent } from "react"
import { useSession } from "@/components/site/site-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  api,
  message,
  money,
  type Profile,
  type ProfileUpdate,
} from "@/lib/goapi"
import styles from "./account-settings.module.css"

const accountName = (profile: Profile, fallback: string) =>
  profile.username?.trim() || profile.email || fallback

export function AccountSettings() {
  const { t } = useI18n()
  const { profile } = useSession()
  if (!profile) return null

  return (
    <section className={styles.page} aria-label={t("账户设置")}>
      <AccountOverview profile={profile} />
      <PersonalProfile key={profile.id} profile={profile} />
      <PasswordSettings />
    </section>
  )
}

function AccountOverview({ profile }: { profile: Profile }) {
  const { t, locale } = useI18n()
  const name = accountName(profile, t("用户"))
  const avatar = profile.avatar_url ?? ""

  return (
    <Card className={styles.overview}>
      <CardContent className={styles.identity}>
        <AccountAvatar
          key={avatar}
          url={avatar}
          name={name}
          size={80}
          className={styles.avatar}
        />
        <div className={styles.identityDetails}>
          <div className={styles.identityHeading}>
            <h1>{name}</h1>
            {profile.role && (
              <Badge className={styles.role}>
                {profile.role === "admin"
                  ? t("管理员")
                  : profile.role === "user"
                    ? t("用户")
                    : profile.role}
              </Badge>
            )}
            {profile.status && (
              <Badge
                variant="secondary"
                className={
                  profile.status === "active" ? styles.active : undefined
                }
              >
                {profile.status === "active"
                  ? t("启用")
                  : profile.status === "disabled" ||
                      profile.status === "inactive"
                    ? t("已停用")
                    : profile.status}
              </Badge>
            )}
          </div>
          {profile.email && profile.email !== name && <p>{profile.email}</p>}
          <dl className={styles.metrics}>
            <div>
              <dt>{t("账户余额")}</dt>
              <dd>{money(profile.balance, locale)}</dd>
            </div>
            <div>
              <dt>{t("并发限制")}</dt>
              <dd>{profile.concurrency?.toLocaleString(locale) ?? "—"}</dd>
            </div>
            <div>
              <dt>{t("注册时间")}</dt>
              <dd>
                {profile.created_at ? (
                  <time dateTime={profile.created_at}>
                    {new Intl.DateTimeFormat(locale, {
                      year: "numeric",
                      month: "long",
                    }).format(new Date(profile.created_at))}
                  </time>
                ) : (
                  "—"
                )}
              </dd>
            </div>
          </dl>
        </div>
      </CardContent>
    </Card>
  )
}

type ProfileField = "avatar" | "username"
type Feedback = { field: ProfileField; error?: string; notice?: string }

function PersonalProfile({ profile }: { profile: Profile }) {
  const { t } = useI18n()
  const { saveProfile } = useSession()
  const fileInput = useRef<HTMLInputElement>(null)
  const [usernameDraft, setUsernameDraft] = useState<string | null>(null)
  const [avatarDraft, setAvatarDraft] = useState<string | null>(null)
  const [preparingAvatar, setPreparingAvatar] = useState(false)
  const [saving, setSaving] = useState<ProfileField | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const username = usernameDraft ?? profile.username
  const storedAvatar = profile.avatar_url ?? ""
  const avatar = avatarDraft ?? storedAvatar

  async function selectAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ""
    if (!file) return

    setFeedback(null)
    setPreparingAvatar(true)
    try {
      setAvatarDraft(await prepareAvatar(file))
    } catch (err) {
      setFeedback({ field: "avatar", error: t(message(err)) })
    } finally {
      setPreparingAvatar(false)
    }
  }

  async function save(
    field: ProfileField,
    update: ProfileUpdate,
    notice: string
  ) {
    setFeedback(null)
    setSaving(field)
    try {
      await saveProfile(update)
      if (field === "avatar") setAvatarDraft(null)
      else setUsernameDraft(null)
      setFeedback({ field, notice })
    } catch (err) {
      setFeedback({ field, error: t(message(err)) })
    } finally {
      setSaving(null)
    }
  }

  async function submitUsername(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || username.trim() === profile.username) return
    if (!username.trim()) {
      setFeedback({ field: "username", error: t("请输入用户名。") })
      return
    }
    await save("username", { username: username.trim() }, t("用户名已更新。"))
  }

  function removeAvatar() {
    if (avatarDraft !== null) {
      setAvatarDraft(null)
      setFeedback(null)
    } else if (storedAvatar) {
      setAvatarDraft("")
      setFeedback({ field: "avatar", notice: t("保存后移除头像。") })
    }
  }

  const avatarBusy = preparingAvatar || saving !== null

  return (
    <Card className={styles.card}>
      <CardHeader className={styles.heading}>
        <h2>{t("资料与头像")}</h2>
      </CardHeader>
      <CardContent className={styles.editGrid}>
        <section
          className={styles.editPanel}
          aria-labelledby="account-avatar-title"
        >
          <AccountAvatar
            key={avatar}
            url={avatar}
            name={accountName(profile, t("用户"))}
            size={64}
            className={styles.avatar}
          />
          <div>
            <h3 id="account-avatar-title">{t("资料头像")}</h3>
            <p className={styles.help} id="account-avatar-format">
              {t("支持 JPG、PNG 和 WebP，最大 8 MB。上传后自动压缩。")}
            </p>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label={t("头像图片")}
            aria-describedby="account-avatar-format"
            hidden
            disabled={avatarBusy}
            onChange={selectAvatar}
          />
          <ProfileFeedback field="avatar" feedback={feedback} />
          <div className="quick-actions">
            <Button
              variant="outline"
              onClick={() => fileInput.current?.click()}
              disabled={avatarBusy}
            >
              {preparingAvatar ? t("处理头像…") : t("上传图片")}
            </Button>
            <Button
              className="brand-button"
              disabled={avatarBusy || avatar === storedAvatar}
              onClick={() =>
                void save(
                  "avatar",
                  { avatar_url: avatar },
                  avatar ? t("头像已保存。") : t("头像已移除。")
                )
              }
            >
              {saving === "avatar" ? t("保存中…") : t("保存头像")}
            </Button>
            <Button
              variant="outline"
              onClick={removeAvatar}
              disabled={avatarBusy || (!avatar && avatarDraft === null)}
            >
              {avatarDraft === ""
                ? t("取消移除")
                : avatarDraft !== null
                  ? t("取消预览")
                  : t("移除头像")}
            </Button>
          </div>
        </section>

        <form
          className={styles.editPanel}
          aria-labelledby="account-edit-title"
          onSubmit={submitUsername}
        >
          <h3 id="account-edit-title">{t("编辑个人资料")}</h3>
          <label className={styles.field}>
            {t("用户名")}
            <Input
              name="username"
              placeholder={t("输入用户名")}
              value={username}
              maxLength={100}
              autoComplete="username"
              disabled={saving === "username"}
              onChange={(event) => setUsernameDraft(event.target.value)}
            />
          </label>
          <ProfileFeedback field="username" feedback={feedback} />
          <div className={styles.formActions}>
            <Button
              type="submit"
              className="brand-button"
              disabled={saving !== null || username.trim() === profile.username}
            >
              {saving === "username" ? t("更新中…") : t("更新资料")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

function ProfileFeedback({
  field,
  feedback,
}: {
  field: ProfileField
  feedback: Feedback | null
}) {
  if (feedback?.field !== field) return null
  return feedback.error ? (
    <p role="alert" className="error-box">
      {feedback.error}
    </p>
  ) : (
    <p role="status" className="notice">
      {feedback.notice}
    </p>
  )
}

async function prepareAvatar(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 8 * 1024 * 1024
  ) {
    throw new Error("请选择不超过 8 MB 的 JPG、PNG 或 WebP 图片。")
  }

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("无法读取图片，请更换头像文件。")
  })
  try {
    const canvas = document.createElement("canvas")
    const scale = Math.min(1, 128 / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext("2d")
    if (!context) throw new Error("无法处理头像图片。")

    context.fillStyle = "#fff"
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.9, 0.75, 0.6, 0.4]) {
      const encoded = canvas.toDataURL("image/jpeg", quality)
      // Leave room for the other profile fields under the proxy's 16 KiB body limit.
      if (encoded.length <= 15 * 1024) return encoded
    }
    throw new Error("无法将头像缩小到允许的大小，请试试更小的图片。")
  } finally {
    bitmap.close()
  }
}

function PasswordSettings() {
  const { t } = useI18n()
  const { refresh, openAuth } = useSession()
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    setError("")
    const form = event.currentTarget
    const values = new FormData(form)
    if (values.get("new_password") !== values.get("confirm")) {
      setError(t("两次输入的密码不一致。"))
      return
    }
    setBusy(true)
    try {
      await api("user/password", "PUT", {
        old_password: values.get("old_password"),
        new_password: values.get("new_password"),
      })
      form.reset()
      await refresh()
      openAuth()
    } catch (err) {
      setError(t(message(err)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className={styles.card}>
      <CardHeader className={styles.passwordHeading}>
        <h2 id="account-password-title">{t("修改密码")}</h2>
      </CardHeader>
      <CardContent>
        <form
          className={styles.passwordForm}
          aria-labelledby="account-password-title"
          onSubmit={submit}
        >
          <label className={styles.field}>
            {t("当前密码")}
            <Input
              name="old_password"
              type="password"
              autoComplete="current-password"
              disabled={busy}
              required
            />
          </label>
          <div>
            <label className={styles.field}>
              {t("新密码")}
              <Input
                name="new_password"
                type="password"
                autoComplete="new-password"
                aria-describedby="account-password-length"
                minLength={6}
                disabled={busy}
                required
              />
            </label>
            <p className={styles.help} id="account-password-length">
              {t("密码至少需要 6 个字符。")}
            </p>
          </div>
          <label className={styles.field}>
            {t("确认新密码")}
            <Input
              name="confirm"
              type="password"
              autoComplete="new-password"
              minLength={6}
              disabled={busy}
              required
            />
          </label>
          {error && (
            <p role="alert" className="error-box">
              {error}
            </p>
          )}
          <div className={styles.formActions}>
            <Button type="submit" className="brand-button" disabled={busy}>
              {busy ? t("修改中…") : t("修改密码")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
