import { isTextProtocol, type TextProtocol } from "./playground-protocol"

export type ChatMessage = {
  role: "user" | "assistant"
  content: string
}

export type Conversation = {
  id: string
  messages: ChatMessage[]
}

export function isChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== "object") return false
  const { role, content } = value as Partial<ChatMessage>
  return (
    (role === "user" || role === "assistant") &&
    typeof content === "string" &&
    !!content.trim()
  )
}

export function readConversations(key: string): Conversation[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]")
    return Array.isArray(value)
      ? value
          .filter(
            (item): item is Conversation =>
              typeof item?.id === "string" &&
              Array.isArray(item.messages) &&
              item.messages.length > 0 &&
              item.messages.every(isChatMessage)
          )
          .map(({ id, messages }) => ({
            id,
            messages: messages.map(({ role, content }) => ({ role, content })),
          }))
      : []
  } catch {
    return []
  }
}

type TextPart = { type?: string; text?: string; thought?: boolean }
type Completion = {
  message?: string
  error?: unknown
  type?: string
  status?: string
  delta?: string | TextPart | null
  content_block?: TextPart
  content?: TextPart[]
  output?: { type?: string; content?: TextPart[] }[]
  response?: Completion
  candidates?: { content?: { parts?: TextPart[] }; finishReason?: string }[]
  choices?: {
    message?: { content?: string | null }
    delta?: { content?: string | null }
    finish_reason?: string | null
  }[]
}

function completeText(protocol: TextProtocol, data: Completion) {
  switch (protocol) {
    case "chat_completions":
      return data.choices?.[0]?.message?.content ?? ""
    case "messages":
      return (
        data.content
          ?.filter(({ type }) => type === "text")
          .map(({ text }) => text ?? "")
          .join("") ?? ""
      )
    case "responses":
      return (
        data.output
          ?.filter(({ type }) => type === "message")
          .flatMap(({ content }) => content ?? [])
          .filter(({ type }) => type === "output_text" || type === "refusal")
          .map(
            ({ text, refusal }: TextPart & { refusal?: string }) =>
              text ?? refusal ?? ""
          )
          .join("") ?? ""
      )
    case "gemini":
      return (
        data.candidates?.[0]?.content?.parts
          ?.filter(({ thought }) => !thought)
          .map(({ text }) => text ?? "")
          .join("") ?? ""
      )
  }
}

function streamUpdate(protocol: TextProtocol, data: Completion) {
  switch (protocol) {
    case "chat_completions":
      return {
        text: data.choices?.[0]?.delta?.content,
        done: !!data.choices?.[0]?.finish_reason,
      }
    case "messages":
      return {
        text:
          data.type === "content_block_start" &&
          data.content_block?.type === "text"
            ? data.content_block.text
            : typeof data.delta === "object" &&
                data.delta?.type === "text_delta"
              ? data.delta.text
              : undefined,
        done: data.type === "message_stop",
      }
    case "responses":
      return {
        text:
          (data.type === "response.output_text.delta" ||
            data.type === "response.refusal.delta") &&
          typeof data.delta === "string"
            ? data.delta
            : undefined,
        done:
          data.type === "response.completed" ||
          data.type === "response.incomplete",
      }
    case "gemini":
      return {
        text: completeText(protocol, data),
        done: !!data.candidates?.[0]?.finishReason,
      }
  }
}

export async function readCompletion(
  response: Response,
  onDelta: (content: string) => void
) {
  const protocolHeader = response.headers.get("X-GoAPI-Text-Protocol")
  const protocol = isTextProtocol(protocolHeader)
    ? protocolHeader
    : "chat_completions"
  if (
    !response.ok ||
    !response.headers.get("content-type")?.includes("text/event-stream")
  ) {
    const data = (await response.json().catch(() => null)) as Completion | null
    if (!response.ok || !data || data.error || data.status === "failed")
      throw new Error(data?.message || "模型请求失败，请稍后重试。")
    const content = completeText(protocol, data)
    if (!content.trim()) throw new Error("模型没有返回文本。")
    onDelta(content)
    return
  }

  const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader()
  if (!reader) throw new Error("模型没有返回响应流。")
  let buffer = ""
  let dataLines: string[] = []
  let finished = false
  let hasText = false

  function consumeLine(line: string) {
    if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart())
      return false
    }
    if (line !== "" || dataLines.length === 0) return false

    const data = dataLines.join("\n")
    dataLines = []
    if (data.trim() === "[DONE]") {
      finished = true
      return true
    }
    const chunk = JSON.parse(data) as Completion
    if (
      chunk.error ||
      chunk.type === "error" ||
      chunk.type === "response.failed"
    )
      throw new Error("模型中断了流式响应。")
    const update = streamUpdate(protocol, chunk)
    const content =
      update.text ||
      (protocol === "responses" && update.done && !hasText && chunk.response
        ? completeText(protocol, chunk.response)
        : "")
    if (typeof content === "string" && content) {
      hasText ||= !!content.trim()
      onDelta(content)
    }
    finished ||= update.done
    return false
  }

  try {
    stream: while (true) {
      const { value, done } = await reader.read()
      if (done) {
        consumeLine(buffer.replace(/\r$/, ""))
        consumeLine("")
        break
      }
      buffer += value
      let newline = buffer.indexOf("\n")
      while (newline !== -1) {
        const line = buffer.slice(0, newline).replace(/\r$/, "")
        buffer = buffer.slice(newline + 1)
        if (consumeLine(line)) break stream
        newline = buffer.indexOf("\n")
      }
    }
  } finally {
    void reader.cancel().catch(() => {})
    reader.releaseLock()
  }
  if (!finished) throw new Error("响应提前中断，请重试。")
  if (!hasText) throw new Error("模型没有返回文本。")
}
