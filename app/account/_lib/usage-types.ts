export type UsageAmount = { total_tokens: number; actual_cost: number }
type ModelAmount = UsageAmount & { model: string }
type GroupAmount = UsageAmount & { group_id: number; group_name: string }
export type TrendPoint = UsageAmount & { date: string }

export type UsageSnapshot = {
  models?: ModelAmount[]
  groups?: GroupAmount[]
  trend?: TrendPoint[]
}
