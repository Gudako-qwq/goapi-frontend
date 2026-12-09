import type { Translate } from "@/lib/i18n/locales"
import type { Key, Plaza } from "@/lib/goapi"
import { isChatMessage } from "@/lib/playground-chat"
import {
  declaredTextProtocols,
  defaultTextProtocol,
  geminiModelId,
  isTextProtocol,
  textEndpoint,
  textHeaders,
  textPayload,
  type TextAvailability,
  type TextCapability,
  type TextProtocol,
  type TextRequest,
} from "@/lib/playground-protocol"

const noStore = { "Cache-Control": "no-store" }

function upstreamFetch(
  origin: string,
  path: string,
  token: string,
  signal: AbortSignal,
  body?: unknown,
  headers?: Record<string, string>
) {
  return fetch(new URL(path, origin), {
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    method: body ? "POST" : "GET",
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
    redirect: "error",
    signal,
  })
}

export async function handlePlayground(
  path: string,
  body: Record<string, unknown>,
  token: string,
  origin: string,
  requestSignal: AbortSignal,
  t: Translate
) {
  const failure = (status: number, message: string) =>
    Response.json(
      { code: status, message: t(message) },
      { status, headers: noStore }
    )
  const {
    key_id,
    model,
    messages,
    stream,
    max_completion_tokens,
    reasoning_effort,
    protocol: requestedProtocol,
  } = body
  if (
    typeof key_id !== "number" ||
    !Number.isSafeInteger(key_id) ||
    key_id <= 0 ||
    typeof model !== "string" ||
    !model.trim() ||
    model.length > 512
  ) {
    return failure(400, "请指定有效的模型和 API 密钥。")
  }
  const sending = path === "playground/chat"
  if (
    sending &&
    (!Array.isArray(messages) ||
      !messages.every(isChatMessage) ||
      messages.at(-1)?.role !== "user" ||
      typeof stream !== "boolean" ||
      (requestedProtocol !== undefined && !isTextProtocol(requestedProtocol)) ||
      (max_completion_tokens !== undefined &&
        (typeof max_completion_tokens !== "number" ||
          !Number.isSafeInteger(max_completion_tokens) ||
          max_completion_tokens < 1)) ||
      (reasoning_effort !== undefined &&
        !["low", "medium", "high"].some((value) => value === reasoning_effort)))
  ) {
    return failure(400, "对话消息或模型参数有误。")
  }

  const checkSignal = AbortSignal.any([
    requestSignal,
    AbortSignal.timeout(15000),
  ])
  const [keyResponse, plazaResponse] = await Promise.all([
    upstreamFetch(origin, `/api/v1/keys/${key_id}`, token, checkSignal),
    upstreamFetch(origin, "/api/v1/model-plaza", token, checkSignal),
  ])
  if (keyResponse.status === 401)
    return failure(401, "登录已过期，请重新登录。")
  if (keyResponse.status === 403 || keyResponse.status === 404)
    return failure(403, "无法使用所选 API 密钥。")
  if (!keyResponse.ok || !plazaResponse.ok)
    return failure(502, "暂时无法校验 API 密钥和模型。")
  const { data: key }: { data?: Key } = await keyResponse.json()
  const { data: plaza }: { data?: Plaza } = await plazaResponse.json()
  if (
    !key?.key ||
    key.status !== "active" ||
    (key.expires_at && Date.parse(key.expires_at) <= Date.now())
  ) {
    return failure(403, "所选 API 密钥未启用或已过期。")
  }
  if (key.ip_whitelist?.length || key.ip_blacklist?.length) {
    return failure(403, "此密钥配置了 IP 限制，无法通过操练场使用。")
  }
  const group = plaza?.groups.find(({ id }) => id === key.group_id)
  const entry = group?.models.find(({ name }) => name === model)
  if (!entry) return failure(403, "所选密钥的分组未开放此模型。")
  if (group?.platform === "typesafe" || entry.platform === "typesafe") {
    return failure(
      422,
      "此模型使用 System One 结构化评估接口，无法用于文本对话。"
    )
  }

  const modelsResponse = await upstreamFetch(
    origin,
    "/v1/models",
    key.key,
    checkSignal
  )
  if (modelsResponse.status === 429)
    return failure(429, "所选 API 密钥已达到请求限制。")
  if (modelsResponse.status === 401 || modelsResponse.status === 403)
    return failure(403, "网关拒绝了所选 API 密钥。")
  if (!modelsResponse.ok) return failure(502, "暂时无法读取网关的可用模型。")
  const models: { data?: { id: string; supported_endpoints?: string[] }[] } =
    await modelsResponse.json()
  if (!Array.isArray(models.data))
    return failure(502, "网关没有返回可用模型列表。")
  const available = models.data.find(({ id }) => id === model)
  const groupProtocols = declaredTextProtocols(entry.supported_endpoints)
  const keyProtocols = declaredTextProtocols(available?.supported_endpoints)
  const declared =
    groupProtocols && keyProtocols
      ? groupProtocols.filter((protocol) => keyProtocols.includes(protocol))
      : (keyProtocols ?? groupProtocols)
  const preferred = defaultTextProtocol(group?.platform)
  const legacyOptions: TextProtocol[] = [preferred]
  if (preferred !== "chat_completions") legacyOptions.push("chat_completions")
  if (group?.platform === "openai") legacyOptions.push("responses")
  const candidates = declared
    ? [...new Set([...legacyOptions, ...declared])].filter((protocol) =>
        declared.includes(protocol)
      )
    : legacyOptions

  const options: TextCapability[] = []
  for (const protocol of candidates) {
    if (protocol !== "gemini") {
      if (available) options.push({ protocol, streaming: true })
      continue
    }

    const id = geminiModelId(model)
    if (!id) continue
    const response = await upstreamFetch(
      origin,
      `/v1beta/models/${id}`,
      key.key,
      checkSignal
    )
    if (response.status === 400 || response.status === 404) continue
    if (response.status === 401 || response.status === 403)
      return failure(403, "网关拒绝了所选 API 密钥。")
    if (response.status === 429)
      return failure(429, "所选 API 密钥已达到请求限制。")
    if (!response.ok) {
      if (available && candidates.some((candidate) => candidate !== "gemini"))
        continue
      return failure(502, "暂时无法校验 Gemini 模型。")
    }
    const metadata = (await response.json()) as {
      name?: string
      supportedGenerationMethods?: string[]
    }
    if (metadata.name !== `models/${id}` && metadata.name !== id) continue
    const methods = metadata.supportedGenerationMethods
    const streaming = methods?.includes("streamGenerateContent") ?? false
    const ordinary = methods?.includes("generateContent") ?? true
    if (ordinary || streaming)
      options.push({
        protocol,
        streaming,
        ...(!ordinary ? { streamingOnly: true } : {}),
      })
  }
  if (!options.length) {
    return available
      ? failure(422, "当前密钥和模型没有可用的文本对话接口。")
      : failure(403, "网关没有为所选密钥开放此模型。")
  }
  if (!sending)
    return Response.json(
      { code: 0, data: { options } satisfies TextAvailability },
      { headers: noStore }
    )

  const capability = requestedProtocol
    ? options.find(({ protocol }) => protocol === requestedProtocol)
    : options[0]
  if (!capability)
    return failure(422, "所选接口已不可用，请重新校验 API 密钥。")
  const turn = {
    model,
    messages,
    stream,
    max_completion_tokens,
    reasoning_effort,
  } as TextRequest
  turn.messages = turn.messages.map(({ role, content }) => ({ role, content }))
  const { protocol, streaming, streamingOnly } = capability
  const useStream = streamingOnly || (streaming && turn.stream)
  const completion = await upstreamFetch(
    origin,
    textEndpoint(protocol, model, useStream),
    key.key,
    AbortSignal.any([requestSignal, AbortSignal.timeout(180000)]),
    textPayload(protocol, { ...turn, stream: useStream }),
    textHeaders(protocol)
  )
  if (!completion.ok) {
    const result = await completion.json().catch(() => null)
    const detail = result?.error?.message
    const status = completion.status === 401 ? 403 : completion.status
    return failure(
      status,
      typeof detail === "string"
        ? detail.replaceAll(key.key, "[API Key]").slice(0, 400)
        : "模型请求失败，请稍后重试。"
    )
  }
  const contentType = completion.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
  if (
    !completion.body ||
    (contentType !== "text/event-stream" && contentType !== "application/json")
  )
    return failure(502, "网关返回了无法识别的模型响应。")
  return new Response(completion.body, {
    headers: {
      ...noStore,
      "Content-Type": `${contentType}; charset=utf-8`,
      "X-GoAPI-Text-Protocol": protocol,
      ...(contentType === "text/event-stream"
        ? { "X-Accel-Buffering": "no" }
        : {}),
    },
  })
}
