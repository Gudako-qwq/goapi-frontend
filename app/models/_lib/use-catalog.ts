"use client"

import { useEffect, useState } from "react"
import { useSession } from "@/components/site/site-shell"
import {
  api,
  ApiError,
  message,
  type Model,
  type ModelGroup,
  type Plaza,
} from "@/lib/goapi"
import { modelCategory, type ModelCategory } from "./model-category"

const allowed = process.env.NEXT_PUBLIC_TEXT_MODELS?.split(",")
  .map((id) => id.trim())
  .filter(Boolean)
export type Entry = { model: Model; group: ModelGroup; category: ModelCategory }
export const entryKey = ({ model, group }: Pick<Entry, "model" | "group">) =>
  `${group.id}:${model.platform}:${model.name}`
export const modelHref = ({ model }: Entry) =>
  `/models/${encodeURIComponent(model.name)}`

export function useCatalog() {
  const { profile, loading: sessionLoading } = useSession()
  const id = profile?.id
  const [state, setState] = useState<{
    owner: number | undefined
    entries: Entry[]
    error: string
    status: number
  } | null>(null)

  useEffect(() => {
    if (sessionLoading) return
    let active = true
    api<Plaza>("model-plaza").then(
      ({ groups }) => {
        const raw = (groups || []).flatMap((group) =>
          group.models.map((model) => ({ model, group }))
        )
        const categories = new Map<string, ModelCategory>()
        for (const { model } of raw) {
          const category = modelCategory(model)
          const previous = categories.get(model.name)
          if (
            category === "image" ||
            category === "video" ||
            !previous ||
            previous === "other"
          )
            categories.set(model.name, category)
        }
        const entries = raw.flatMap((entry) => {
          const category = categories.get(entry.model.name) ?? "other"
          return category === "text" &&
            allowed?.length &&
            !allowed.includes(entry.model.name)
            ? []
            : [{ ...entry, category }]
        })
        if (active) setState({ owner: id, entries, error: "", status: 0 })
      },
      (error) => {
        if (active)
          setState({
            owner: id,
            entries: [],
            error: message(error),
            status: error instanceof ApiError ? error.status : 0,
          })
      }
    )
    return () => {
      active = false
    }
  }, [id, sessionLoading])

  return state?.owner === id ? state : null
}
