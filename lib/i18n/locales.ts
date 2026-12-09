export const localeNames = {
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  ja: "日本語",
  en: "English",
  de: "Deutsch",
  es: "Español",
} as const

export type Locale = keyof typeof localeNames
export const localeCookie = "goapi_locale"
export const defaultLocale = "en" as const

export function isLocale(value?: string): value is Locale {
  return typeof value === "string" && Object.hasOwn(localeNames, value)
}

export function resolveLocale(cookie?: string): Locale {
  return isLocale(cookie) ? cookie : defaultLocale
}

export type Messages = Record<string, string>
type TranslationValue = string | number | undefined | null
export type Translate = (
  source: string,
  ...values: TranslationValue[]
) => string

export function translate(
  messages: Messages,
  source: string,
  ...values: TranslationValue[]
) {
  const key = source.trim().replace(/\s+/g, " ")
  const localized = Object.hasOwn(messages, key)
    ? source.replace(/\S(?:[\s\S]*\S)?/, () => messages[key])
    : source
  return values.length
    ? localized.replace(/\{(\d+)\}/g, (match, index) =>
        values[index] == null ? match : String(values[index])
      )
    : localized
}
