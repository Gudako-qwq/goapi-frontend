import { NextRequest, NextResponse } from "next/server"
import { getServerI18n } from "@/lib/i18n/server"
import { handlePlayground } from "./playground"

const access = "goapi_access"
const refresh = "goapi_refresh"
const pending = "goapi_2fa"
const noStore = { "Cache-Control": "no-store" }

const publicRoutes = new Set([
  "GET settings/public",
  "GET model-plaza",
  "GET health",
  "POST auth/login",
  "POST auth/register",
  "POST auth/login/2fa",
  "POST auth/refresh",
  "POST auth/logout",
  "POST auth/send-verify-code",
  "POST auth/forgot-password",
  "POST auth/reset-password",
])
const privateRoutes = new Set([
  "GET user/profile",
  "PUT user/password",
  "PUT user",
  "POST user/account-bindings/email/send-code",
  "POST user/account-bindings/email",
  "POST playground/check",
  "POST playground/chat",
  "GET keys",
  "POST keys",
  "POST keys/search",
  "GET groups/available",
  "GET groups/rates",
  "POST usage/dashboard/api-keys-usage",
  "GET usage",
  "GET usage/errors",
  "GET usage/stats",
  "GET usage/dashboard/snapshot-v2",
  "GET usage/dashboard/stats",
  "GET payment/checkout-info",
  "GET payment/orders/my",
  "POST payment/orders",
  "POST payment/orders/verify",
  "POST redeem",
  "GET redeem/history",
])
const sessionRoutes = new Set([
  "auth/login",
  "auth/register",
  "auth/login/2fa",
  "auth/refresh",
])

function respond(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: noStore })
}

async function handler(
  request: NextRequest,
  context: RouteContext<"/api/goapi/[...path]">
) {
  const { locale, t } = await getServerI18n()
  const failure = (status: number, message: string) =>
    respond({ code: status, message: t(message) }, status)
  const path = (await context.params).path.join("/")
  const verb = request.method
  const route = `${verb} ${path}`
  const isKeySearch = route === "POST keys/search"
  const token = request.cookies.get(access)?.value
  const refreshToken = request.cookies.get(refresh)?.value
  const isKeyRoute =
    /^keys\/[1-9]\d*$/.test(path) && ["GET", "PUT", "DELETE"].includes(verb)
  const isOrderRoute =
    /^payment\/orders\/[1-9]\d*$/.test(path) && verb === "GET"
  const isPrivate = privateRoutes.has(route) || isKeyRoute || isOrderRoute
  if (!isPrivate && !publicRoutes.has(route)) return failure(404, "接口不存在")
  if (isPrivate && !token) return failure(401, "请先登录")
  const configuredOrigin = process.env.GOAPI_ORIGIN
  let portalOrigin: string
  try {
    const host = request.headers.get("host") || request.nextUrl.host
    portalOrigin = new URL(
      configuredOrigin || `${request.nextUrl.protocol}//${host}`
    ).origin
  } catch {
    return failure(400, "门户访问地址无效")
  }
  const requestOrigin = request.headers.get("origin")
  if (
    verb !== "GET" &&
    (request.headers.get("sec-fetch-site") === "cross-site" ||
      (requestOrigin && requestOrigin !== portalOrigin))
  ) {
    return failure(403, "请求来源无效")
  }

  const options = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: portalOrigin.startsWith("https:"),
    path: "/",
  }
  function clearSession() {
    const response = respond({ code: 0, data: null })
    for (const name of [access, refresh, pending])
      response.cookies.set(name, "", { ...options, maxAge: 0 })
    return response
  }

  let body: Record<string, unknown> | undefined
  if (verb === "POST" || verb === "PUT") {
    if (path === "auth/refresh" || path === "auth/logout") {
      if (!refreshToken)
        return path === "auth/logout"
          ? clearSession()
          : failure(401, "请重新登录")
      body = { refresh_token: refreshToken }
    } else {
      const raw = await request.text()
      const maxLength = route === "POST playground/chat" ? 256 * 1024 : 16384
      if (raw.length > maxLength) return failure(413, "请求内容过长")
      try {
        body = JSON.parse(raw || "{}")
        if (!body || typeof body !== "object" || Array.isArray(body))
          throw new Error()
      } catch {
        return failure(400, "请求内容有误")
      }
      if (path === "auth/login/2fa") {
        const tempToken = request.cookies.get(pending)?.value
        if (!tempToken) return failure(401, "验证已过期，请重新登录")
        body = { totp_code: body.totp_code, temp_token: tempToken }
      }
      if (path === "payment/orders") {
        body = {
          ...body,
          order_type: "balance",
          return_url: `${portalOrigin}/account/billing`,
        }
      }
    }
  }

  try {
    const origin = process.env.SUB2API_URL || "http://127.0.0.1:18080"
    if (verb === "POST" && path.startsWith("playground/") && body && token)
      return await handlePlayground(
        path,
        body,
        token,
        origin,
        request.signal,
        t
      )
    const url = new URL(
      path === "health" ? "/health" : `/api/v1/${isKeySearch ? "keys" : path}`,
      origin
    )
    url.search = request.nextUrl.search
    if (isKeySearch) {
      url.search = ""
      for (const field of [
        "page",
        "page_size",
        "sort_by",
        "sort_order",
        "search",
        "group_id",
        "status",
      ]) {
        const value = body?.[field]
        if (typeof value === "string" || typeof value === "number")
          url.searchParams.set(field, String(value))
      }
      body = undefined
    }
    const upstream = await fetch(url, {
      method: isKeySearch ? "GET" : verb,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        Accept: "application/json",
        "Accept-Language": locale,
        ...(token && (isPrivate || path === "model-plaza")
          ? { Authorization: `Bearer ${token}` }
          : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    const result = await upstream.json()
    if (path === "auth/logout") return clearSession()
    if (!upstream.ok || result.code !== 0)
      return respond(result, upstream.status)
    if (
      (route === "GET keys" || isKeySearch) &&
      Array.isArray(result.data?.items)
    ) {
      result.data.items = result.data.items.map(
        ({ key, ...item }: Record<string, unknown>) => {
          const masked_key =
            typeof key === "string" && key.length > 12
              ? `${key.slice(0, 6)}…${key.slice(-4)}`
              : "••••••"
          return { ...item, masked_key }
        }
      )
    }
    if (route === "GET usage" && Array.isArray(result.data?.items)) {
      for (const item of result.data.items) {
        if (item.api_key) item.api_key = { name: item.api_key.name }
      }
    }
    if (!sessionRoutes.has(path)) return respond(result, upstream.status)

    const data = result.data
    if (data?.requires_2fa && data.temp_token) {
      const response = respond({
        code: 0,
        data: { requires_2fa: true, user_email_masked: data.user_email_masked },
      })
      response.cookies.set(pending, data.temp_token, {
        ...options,
        maxAge: 300,
      })
      return response
    }
    if (!data?.access_token) return failure(502, "Sub2API 没有返回会话")
    const response = respond({ code: 0, data: { signed_in: true } })
    response.cookies.set(access, data.access_token, {
      ...options,
      maxAge: data.expires_in || 86400,
    })
    response.cookies.set(refresh, data.refresh_token || "", {
      ...options,
      maxAge: data.refresh_token ? 7 * 86400 : 0,
    })
    response.cookies.set(pending, "", { ...options, maxAge: 0 })
    return response
  } catch {
    if (path === "auth/logout") return clearSession()
    return failure(502, "暂时无法连接 Sub2API，请稍后重试")
  }
}

export { handler as GET, handler as POST, handler as PUT, handler as DELETE }
