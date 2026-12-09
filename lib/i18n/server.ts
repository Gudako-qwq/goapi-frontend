import { cache } from "react"
import { cookies } from "next/headers"
import {
  localeCookie,
  resolveLocale,
  translate,
  type Locale,
  type Messages,
  type Translate,
} from "./locales"

const dictionaries: Record<
  Exclude<Locale, "zh-CN">,
  () => Promise<Messages>
> = {
  "zh-TW": () =>
    import("./messages/zh-TW.json").then((module) => module.default),
  ja: () => import("./messages/ja.json").then((module) => module.default),
  en: () => import("./messages/en.json").then((module) => module.default),
  de: () => import("./messages/de.json").then((module) => module.default),
  es: () => import("./messages/es.json").then((module) => module.default),
}

export async function loadMessages(locale: Locale): Promise<Messages> {
  return locale === "zh-CN" ? {} : dictionaries[locale]()
}

export const getServerI18n = cache(async () => {
  const cookieStore = await cookies()
  const locale = resolveLocale(cookieStore.get(localeCookie)?.value)
  const messages = await loadMessages(locale)
  const t: Translate = (source, ...values) =>
    translate(messages, source, ...values)
  return { locale, messages, t }
})
