import type { Model } from "./goapi"

const modelFamilies = [
  [/^(?:gpt|chatgpt|o[1-9]\d*|dall-e|sora|codex)(?:[-_.:]|$)/, "openai"],
  [/^claude(?:[-_.:]|$)/, "anthropic"],
  [/^gemini(?:[-_.:]|$)/, "gemini"],
  [/^(?:gemma|imagen|veo)(?:[-_.:\d]|$)/, "google"],
  [/^deepseek(?:[-_.:]|$)/, "deepseek"],
  [/^grok(?:[-_.:]|$)/, "xai"],
  [/^(?:qwen|qwq|qvq)(?:[-_.:\d]|$)/, "qwen"],
  [/^wan(?:x|[-_.:\d]|$)/, "alibaba"],
  [/^(?:kimi|moonshot)(?:[-_.:]|$)/, "moonshot"],
  [/^glm(?:[-_.:\d]|$)/, "zai"],
  [/^minimax(?:[-_.:]|$)/, "minimax"],
  [/^llama(?:[-_.:\d]|$)/, "meta"],
  [/^(?:mistral|mixtral|codestral|devstral|pixtral)(?:[-_.:\d]|$)/, "mistral"],
] as const

const platformBrands = new Map([
  ["openai", "openai"],
  ["anthropic", "anthropic"],
  ["gemini", "gemini"],
  ["google", "google"],
  ["deepseek", "deepseek"],
  ["grok", "xai"],
  ["xai", "xai"],
  ["x-ai", "xai"],
  ["qwen", "qwen"],
  ["alibaba", "alibaba"],
  ["kimi", "moonshot"],
  ["moonshot", "moonshot"],
  ["moonshotai", "moonshot"],
  ["zhipu", "zai"],
  ["z-ai", "zai"],
  ["minimax", "minimax"],
  ["meta", "meta"],
  ["meta-llama", "meta"],
  ["mistral", "mistral"],
  ["mistralai", "mistral"],
])

export function modelBrand({ name, platform }: Pick<Model, "name" | "platform">) {
  const segments = name.trim().toLowerCase().split("/")
  const modelId = segments.at(-1) ?? ""
  // The routing platform can serve models from multiple vendors.
  return (
    modelFamilies.find(([pattern]) => pattern.test(modelId))?.[1] ??
    (segments.length === 2 ? platformBrands.get(segments[0]) : undefined) ??
    platformBrands.get(platform.trim().toLowerCase())
  )
}
