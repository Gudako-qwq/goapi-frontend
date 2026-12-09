"use client"

import { createContext, useContext, useMemo, type ReactNode } from "react"
import {
  translate,
  type Locale,
  type Messages,
  type Translate,
} from "./locales"

const I18nContext = createContext<{ locale: Locale; t: Translate } | null>(null)

export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale
  messages: Messages
  children: ReactNode
}) {
  const value = useMemo(
    () => ({
      locale,
      t: ((source, ...values) =>
        translate(messages, source, ...values)) satisfies Translate,
    }),
    [locale, messages]
  )
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const context = useContext(I18nContext)
  if (!context) throw new Error("Missing I18nProvider")
  return context
}
