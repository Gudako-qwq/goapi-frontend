export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
  }
}

let refreshing: Promise<boolean> | null = null

export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown
): Promise<T> {
  const send = () =>
    fetch(`/api/goapi/${path}`, {
      method,
      cache: "no-store",
      ...(data !== undefined
        ? {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          }
        : {}),
    })
  let response = await send()
  if (
    response.status === 401 &&
    !path.startsWith("auth/") &&
    path !== "model-plaza"
  ) {
    refreshing ??= fetch("/api/goapi/auth/refresh", { method: "POST" })
      .then(
        (result) => result.ok,
        () => false
      )
      .finally(() => {
        refreshing = null
      })
    if (await refreshing) response = await send()
  }
  const result = await response.json()
  if (!response.ok || result.code !== 0)
    throw new ApiError(response.status, result.message || "请求失败")
  return result.data as T
}

export type Settings = {
  version: string
  registration_enabled: boolean
  email_verify_enabled: boolean
  invitation_code_enabled: boolean
  password_reset_enabled: boolean
  payment_enabled: boolean
  allow_user_view_error_requests?: boolean
  api_base_url?: string
  hide_ccs_import_button?: boolean
}

export type Page<T> = { items: T[]; total: number; page: number; pages: number }
export async function loadAllPages<T>(endpoint: string): Promise<T[]> {
  const separator = endpoint.includes("?") ? "&" : "?"
  const read = (page: number) =>
    api<Page<T>>(`${endpoint}${separator}page=${page}&page_size=100`)
  const first = await read(1)
  const items = [...first.items]
  for (let page = 2; page <= first.pages; page++) {
    const next = await read(page)
    items.push(...next.items)
  }
  return items
}

export type Profile = {
  id: number
  email: string
  username: string
  balance: number
  avatar_url?: string
  role?: string
  status?: string
  concurrency?: number
  created_at?: string
}
export type ProfileUpdate = Partial<Pick<Profile, "username" | "avatar_url">>
export type Group = {
  id: number
  name: string
  platform: string
  rate_multiplier?: number
  description?: string
  subscription_type?: string
  peak_rate_enabled?: boolean
  peak_start?: string
  peak_end?: string
  peak_rate_multiplier?: number
}
export type Key = {
  id: number
  name: string
  key?: string
  masked_key?: string
  group?: Group
  current_concurrency?: number
  usage_5h?: number
  usage_1d?: number
  usage_7d?: number
  group_id: number | null
  status: string
  quota: number
  quota_used: number
  ip_whitelist?: string[] | null
  ip_blacklist?: string[] | null
  rate_limit_5h?: number
  rate_limit_1d?: number
  rate_limit_7d?: number
  expires_at: string | null
  created_at?: string
}
export type Rate = {
  input_price?: number | null
  output_price?: number | null
  cache_read_price?: number | null
  cache_write_price?: number | null
  per_request_price?: number | null
  billing_mode?: string
}
export type Tier = Rate & {
  min_tokens: number
  max_tokens?: number | null
  tier_label?: string
}
export type Model = {
  name: string
  platform: string
  supported_endpoints?: string[]
  pricing?: (Rate & { intervals?: Tier[] }) | null
  official_pricing?: Rate | null
  long_context_basis?: string
  time_pricing?: {
    timezone: string
    weekdays_only?: boolean
    periods: { start_time: string; end_time: string; multiplier: number }[]
  }
}
export type ModelGroup = Group & {
  description: string
  models: Model[]
  rate_multiplier: number
  user_rate_multiplier?: number
  image_rate_independent?: boolean
  image_rate_multiplier?: number
  video_rate_independent?: boolean
  video_rate_multiplier?: number
  peak_rate_enabled?: boolean
  peak_start?: string
  peak_end?: string
  peak_rate_multiplier?: number
}
export type Plaza = { groups: ModelGroup[] }
export type Order = {
  id: number
  out_trade_no: string
  amount: number
  pay_amount: number
  currency: string
  payment_type: string
  status: string
  created_at: string
}
export type Checkout = {
  balance_disabled: boolean
  global_min: number
  global_max: number
  methods: Record<
    string,
    {
      display_name?: string
      single_min: number
      single_max: number
      currency: string
      fee_rate: number
    }
  >
}
export type NewOrder = {
  order_id: number
  out_trade_no?: string
  amount: number
  pay_amount: number
  currency?: string
  pay_url?: string
  qr_code?: string
  status: string
  client_secret?: string
}

export const money = (n: number, locale = "en-US") =>
  new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 6,
  }).format(n)
export const date = (value: string, locale = "zh-CN") =>
  new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value))
export const message = (error: unknown) =>
  error instanceof Error ? error.message : "请求失败"

const sections = [
  "overview",
  "billing",
  "redeem",
  "usage",
  "keys",
  "settings",
] as const
export type Section = (typeof sections)[number]
export const isSection = (value: string): value is Section =>
  sections.some((section) => section === value)
