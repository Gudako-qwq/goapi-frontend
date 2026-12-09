// CC Switch provider-import protocol, matching the local Sub2API client.
export function ccSwitchLink(
  baseUrl: string,
  platform: string | undefined,
  name: string,
  key: string
) {
  const url = new URL(baseUrl)
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error("请配置有效的网关地址后再导入。")
  }
  const base = url.href.replace(/\/+$/, "").replace(/\/v1$/, "")
  const clients = {
    openai: "codex",
    anthropic: "claude",
    gemini: "gemini",
    grok: "grokbuild",
  } as const
  if (!platform || !Object.hasOwn(clients, platform))
    throw new Error("此分组暂未配置 CCS 导入。")
  const app = clients[platform as keyof typeof clients]
  const endpoint = app === "grokbuild" ? base + "/v1" : base
  const params = new URLSearchParams({
    resource: "provider",
    app,
    name,
    homepage: base,
    endpoint,
    apiKey: key,
    configFormat: "json",
  })
  if (app === "codex") {
    const config = [
      'model_provider = "sub2api"',
      "",
      "[model_providers.sub2api]",
      'name = "Sub2API"',
      `base_url = ${JSON.stringify(endpoint)}`,
      'wire_api = "responses"',
      "requires_openai_auth = false",
      `experimental_bearer_token = ${JSON.stringify(key)}`,
    ].join("\n")
    const bytes = new TextEncoder().encode(JSON.stringify({ config }))
    params.set(
      "config",
      btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""))
    )
  }
  return `ccswitch://v1/import?${params}`
}
