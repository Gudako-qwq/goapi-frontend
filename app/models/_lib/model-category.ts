import type { Model } from "@/lib/goapi"
import { declaredTextProtocols } from "@/lib/playground-protocol"

export const modelCategoryLabels = {
  text: "文本",
  image: "图片",
  video: "视频",
  other: "其他",
} as const

export type ModelCategory = keyof typeof modelCategoryLabels

export function modelCategory(model: Model): ModelCategory {
  const mode = model.pricing?.billing_mode
  if (mode === "image" || mode === "video") return mode

  const id = model.name.trim().toLowerCase().split("/").at(-1) ?? ""
  if (
    /^(?:sora|veo|wan(?:[-_.]?\d|x)|kling|hailuo|seedance|minimax-video|video-01)|^grok-imagine-video/.test(
      id
    )
  )
    return "video"
  if (
    /^(?:gpt-image|chatgpt-image|dall-e|imagen|flux|seedream|nano-banana|qwen-image|stable-diffusion|grok-imagine-image)|^gemini-.*(?:-image(?:[-_.]|$)|-tts-image$)/.test(
      id
    )
  )
    return "image"
  if (
    /(?:^|[-_.])(?:embeddings?|rerank(?:er)?|moderation|whisper|tts|audio|transcrib\w*|realtime)(?:[-_.]|$)/.test(
      id
    )
  )
    return "other"
  if (model.platform === "typesafe") return "other"
  const protocols = declaredTextProtocols(model.supported_endpoints)
  if (protocols) return protocols.length ? "text" : "other"
  if (
    mode === "token" ||
    /^(?:gpt|chatgpt|claude|gemini|gemma|deepseek|grok|qwen\d*|llama|kimi|glm|mistral|mixtral|o[1-9]\d*)(?:[-_.:]|$)/.test(
      id
    )
  )
    return "text"
  return "other"
}
