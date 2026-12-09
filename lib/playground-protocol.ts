import type { ChatMessage } from "./playground-chat"

export const textProtocols = {
  chat_completions: {
    label: "Chat Completions",
    endpoint: "/v1/chat/completions",
  },
  messages: { label: "Anthropic Messages", endpoint: "/v1/messages" },
  responses: { label: "OpenAI Responses", endpoint: "/v1/responses" },
  gemini: {
    label: "Gemini Generate Content",
    endpoint: "/v1beta/models/{model}:generateContent",
  },
} as const

export type TextProtocol = keyof typeof textProtocols
export type TextCapability = {
  protocol: TextProtocol
  streaming: boolean
  streamingOnly?: boolean
}
export type TextAvailability = { options: TextCapability[] }
export type TextRequest = {
  model: string
  messages: ChatMessage[]
  stream: boolean
  max_completion_tokens?: number
  reasoning_effort?: "low" | "medium" | "high"
}

export function isTextProtocol(value: unknown): value is TextProtocol {
  return typeof value === "string" && Object.hasOwn(textProtocols, value)
}

export function declaredTextProtocols(
  endpoints?: string[]
): TextProtocol[] | undefined {
  if (!Array.isArray(endpoints)) return undefined
  return [
    ...new Set(
      endpoints.flatMap((value): TextProtocol[] => {
        if (typeof value !== "string") return []
        const path = value
          .trim()
          .toLowerCase()
          .replace(/^\/+|\/+$/g, "")
          .split("?")[0]
        if (
          path === "chat_completions" ||
          /^(?:v1\/)?chat\/completions$/.test(path)
        )
          return ["chat_completions"]
        if (path === "anthropic" || /^(?:v1\/)?messages$/.test(path))
          return ["messages"]
        if (/^(?:v1\/)?responses$/.test(path)) return ["responses"]
        if (
          ["gemini", "generatecontent", "streamgeneratecontent"].includes(
            path
          ) ||
          /^(?:v1(?:beta)?\/)?models\/[^/]*:(?:stream)?generatecontent$/.test(
            path
          )
        )
          return ["gemini"]
        return []
      })
    ),
  ]
}

export function defaultTextProtocol(platform?: string): TextProtocol {
  if (platform === "anthropic") return "messages"
  if (platform === "gemini") return "gemini"
  return "chat_completions"
}

export function geminiModelId(model: string) {
  const id = model.replace(/^models\//, "")
  return /^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(id) ? id : undefined
}

export function textEndpoint(
  protocol: TextProtocol,
  model: string,
  stream = false
) {
  if (protocol === "gemini") {
    const id = geminiModelId(model)
    if (!id) return "/v1beta/models/{model}:generateContent"
    return `/v1beta/models/${id}:${stream ? "streamGenerateContent?alt=sse" : "generateContent"}`
  }
  return textProtocols[protocol].endpoint
}

export function textHeaders(protocol: TextProtocol): Record<string, string> {
  return protocol === "messages" ? { "anthropic-version": "2023-06-01" } : {}
}

export function textPayload(protocol: TextProtocol, request: TextRequest) {
  const {
    model,
    messages,
    stream,
    max_completion_tokens: limit,
    reasoning_effort: effort,
  } = request
  switch (protocol) {
    case "messages":
      return { model, messages, stream, max_tokens: limit ?? 1024 }
    case "responses":
      return {
        model,
        input: messages,
        stream,
        store: false,
        max_output_tokens: limit,
        ...(effort ? { reasoning: { effort } } : {}),
      }
    case "gemini":
      return {
        contents: messages.map(({ role, content }) => ({
          role: role === "assistant" ? "model" : "user",
          parts: [{ text: content }],
        })),
        ...(limit ? { generationConfig: { maxOutputTokens: limit } } : {}),
      }
    case "chat_completions":
      return request
  }
}
