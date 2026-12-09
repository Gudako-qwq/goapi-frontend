export const keyText = (data: FormData, field: string) =>
  String(data.get(field) ?? "").trim()

export function keyAmount(data: FormData, field: string, required = false) {
  const text = keyText(data, field)
  const amount = Number(text)
  if ((required && !text) || !Number.isFinite(amount) || amount < 0)
    throw new Error("额度和有效天数必须是有效的非负数。")
  return amount
}

export function keyIpList(data: FormData, field: string) {
  return keyText(data, field)
    .split(/[\s,，]+/)
    .filter(Boolean)
}
