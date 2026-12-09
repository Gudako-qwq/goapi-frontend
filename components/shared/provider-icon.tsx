import { cn } from "@/lib/utils"

const colors: Record<string, [string, string]> = {
  anthropic: ["#ea580c", "#fff2e7"],
  openai: ["#16a34a", "#eaf8ef"],
  deepseek: ["#0d9488", "#e8f7f5"],
  kimi: ["#db2777", "#fdf0f6"],
  gemini: ["#2563eb", "#eef3ff"],
  grok: ["#27272a", "#f0f0f1"],
  zhipu: ["#4f46e5", "#eeefff"],
  minimax: ["#e11d48", "#fff0f4"],
  antigravity: ["#9333ea", "#f7efff"],
  composite: ["#475569", "#f0f4f8"],
  opencode_go: ["#b45309", "#fff7e6"],
  command_code: ["#525252", "#f5f5f5"],
  cline: ["#525252", "#f5f5f5"],
}

export function ProviderIcon({
  platform,
  className,
}: {
  platform: string
  className?: string
}) {
  const palette = Object.hasOwn(colors, platform) ? colors[platform] : undefined
  if (!palette) return null
  return (
    <span
      className={cn("provider-mark", className)}
      aria-hidden="true"
      style={{ color: palette[0], backgroundColor: palette[1] }}
    >
      <span style={{ maskImage: `url(/key-providers/${platform}.svg)` }} />
    </span>
  )
}
