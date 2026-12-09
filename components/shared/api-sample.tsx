"use client"

import { useI18n } from "@/lib/i18n/client"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { SelectField } from "@/components/ui/select"
import {
  textEndpoint,
  textHeaders,
  textPayload,
  type TextProtocol,
} from "@/lib/playground-protocol"

export function ApiSample({
  base,
  model,
  title,
  protocol = "chat_completions",
  stream = false,
}: {
  base: string
  model: string
  title?: string
  protocol?: TextProtocol
  stream?: boolean
}) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState("")
  const [language, setLanguage] = useState("curl")
  const quote = (text: string) => "'" + text.replaceAll("'", "'\\''") + "'"
  const endpoint = textEndpoint(protocol, model, stream)
  const url = base + endpoint
  const parameters = textPayload(protocol, {
    model,
    messages: [{ role: "user", content: t("你好") }],
    stream,
  })
  const headers = Object.entries(textHeaders(protocol))
  const continuation = " " + String.fromCharCode(92)
  const code =
    language === "curl"
      ? [
          `curl${stream ? " -N" : ""} ${quote(url)}${continuation}`,
          '  -H "Authorization: Bearer $GOAPI_API_KEY"' + continuation,
          '  -H "Content-Type: application/json"' + continuation,
          ...headers.map(
            ([name, value]) => `  -H "${name}: ${value}"${continuation}`
          ),
          `  -d ${quote(JSON.stringify(parameters))}`,
        ].join("\n")
      : `const response = await fetch(${JSON.stringify(url)}, {
  method: "POST",
  headers: {
    Authorization: "Bearer " + process.env.GOAPI_API_KEY,
    "Content-Type": "application/json",${headers.map(([name, value]) => `\n    ${JSON.stringify(name)}: ${JSON.stringify(value)},`).join("")}
  },
  body: JSON.stringify(${JSON.stringify(parameters)}),
})
if (!response.ok) throw new Error(await response.text())
${stream ? "for await (const chunk of response.body) process.stdout.write(chunk)" : "console.log(await response.json())"}`
  return (
    <>
      <div className="panel-heading">
        {title ? <h2>{title}</h2> : <code>POST {endpoint}</code>}
        <SelectField
          label={t("示例语言")}
          value={language}
          onValueChange={(next) => {
            setLanguage(next)
            setCopied(false)
            setError("")
          }}
          options={[
            { value: "curl", label: "cURL" },
            { value: "typescript", label: "TypeScript" },
          ]}
        />
      </div>
      <div className="code-panel">
        <div>
          <code>
            {title
              ? `POST ${endpoint}`
              : language === "curl"
                ? "cURL"
                : "TypeScript"}
          </code>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(code)
                setCopied(true)
              } catch {
                setError(t("无法访问剪贴板，请手动复制。"))
              }
            }}
          >
            {copied ? t("已复制") : t("复制")}
          </Button>
        </div>
        <pre>{code}</pre>
        {error && <p role="alert">{error}</p>}
      </div>
    </>
  )
}
