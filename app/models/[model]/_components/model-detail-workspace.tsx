"use client"

import { useI18n } from "@/lib/i18n/client"
import { Tabs } from "@base-ui/react/tabs"
import {
  BookOpen,
  Braces,
  ChevronDown,
  History,
  KeyRound,
  ShieldAlert,
  RotateCcw,
  Play,
  SendHorizontal,
  Square,
  Plus,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { ApiSample } from "@/components/shared/api-sample"
import { AccountAvatar } from "@/components/shared/account-avatar"
import { ModelIcon } from "../../_components/model-icon"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { SelectField } from "@/components/ui/select"
import { useSession } from "@/components/site/site-shell"
import {
  api,
  loadAllPages,
  message,
  type Key,
  type Model,
  type Profile,
} from "@/lib/goapi"
import {
  readCompletion,
  readConversations,
  type ChatMessage,
  type Conversation,
} from "@/lib/playground-chat"
import {
  isTextProtocol,
  textEndpoint,
  textPayload,
  textProtocols,
  type TextAvailability,
  type TextCapability,
  type TextProtocol,
  type TextRequest,
} from "@/lib/playground-protocol"
import styles from "./model-detail-workspace.module.css"

const tabs = [
  { value: "playground", label: "操练场", Icon: Play },
  { value: "examples", label: "接口示例", Icon: Braces },
  { value: "docs", label: "API 文档", Icon: BookOpen },
]

export function ModelDetailWorkspace({
  model,
  groupIds,
  base,
  initialProtocol,
  pricing,
}: {
  model: Pick<Model, "name" | "platform">
  groupIds: number[]
  base: string
  initialProtocol: TextProtocol
  pricing: ReactNode
}) {
  const { profile } = useSession()
  return (
    <ModelDetailTabs
      key={`${profile?.id ?? "guest"}:${model.name}`}
      {...{ model, groupIds, base, initialProtocol, pricing, profile }}
    />
  )
}

function ModelDetailTabs({
  model,
  groupIds,
  base,
  initialProtocol,
  pricing,
  profile,
}: Parameters<typeof ModelDetailWorkspace>[0] & { profile: Profile | null }) {
  const { t } = useI18n()
  const [capability, setCapability] = useState<TextCapability>()
  const protocol = capability?.protocol ?? initialProtocol
  const endpoint = textEndpoint(protocol, model.name, capability?.streamingOnly)
  return (
    <Tabs.Root defaultValue="playground">
      <Tabs.List className={styles.tabs} aria-label={t("模型详情")}>
        {tabs.map(({ value, label, Icon }) => (
          <Tabs.Tab key={value} value={value} className={styles.tab}>
            <Icon size={16} aria-hidden="true" />
            {t(label)}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      <Tabs.Panel value="playground" keepMounted className={styles.panel}>
        <PlaygroundConversation
          model={model}
          groupIds={groupIds}
          initialProtocol={initialProtocol}
          profile={profile}
          onCapabilityChange={setCapability}
        />
        <div className={styles.pricing}>{pricing}</div>
      </Tabs.Panel>
      <Tabs.Panel value="examples" className={styles.panel}>
        <section id="integration">
          {!capability && (
            <p className="muted">
              {t("选择 API 密钥后，示例会切换到实际使用的接口。")}
            </p>
          )}
          <ApiSample
            key={protocol}
            base={base}
            model={model.name}
            title={t("接口示例")}
            protocol={protocol}
            stream={capability?.streamingOnly}
          />
        </section>
      </Tabs.Panel>
      <Tabs.Panel value="docs" className={styles.panel}>
        <Card>
          <CardContent className={styles.docs}>
            <h2>{textProtocols[protocol].label}</h2>
            <p className="muted">
              {capability
                ? t("使用所选 API 密钥向当前模型发送消息。")
                : t("选择 API 密钥后可查看实际使用的接口。")}
            </p>
            <code className={styles.endpoint}>POST {base + endpoint}</code>
            <Link className="back-link" href="/docs">
              {t("查看开发文档")}
            </Link>
          </CardContent>
        </Card>
      </Tabs.Panel>
    </Tabs.Root>
  )
}

const reasoningOptions = [
  { value: "", label: "模型默认值" },
  { value: "low", label: "低" },
  { value: "medium", label: "中" },
  { value: "high", label: "高" },
]

function conversationTitle(conversation: Conversation) {
  const words = conversation.messages[0].content.trim().replace(/\s+/g, " ")
  const characters = Array.from(words)
  return characters.length > 96 ? `${characters.slice(0, 96).join("")}…` : words
}

function PlaygroundConversation({
  model,
  groupIds,
  initialProtocol,
  profile,
  onCapabilityChange,
}: {
  model: Pick<Model, "name" | "platform">
  groupIds: number[]
  initialProtocol: TextProtocol
  profile: Profile | null
  onCapabilityChange: (capability: TextCapability | undefined) => void
}) {
  const { t } = useI18n()
  const owner = profile?.id
  const storageKey =
    owner === undefined
      ? undefined
      : `goapi:playground:v1:${owner}:${encodeURIComponent(model.name)}`
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [currentId, setCurrentId] = useState<string>()
  const [keyId, setKeyId] = useState("")
  const [verification, setVerification] = useState<
    { keyId: string } & (
      | { availability: TextAvailability; error?: never }
      | { error: string; availability?: never }
    )
  >()
  const [protocolChoice, setProtocolChoice] = useState<TextProtocol>()
  const [checkAttempt, setCheckAttempt] = useState(0)
  const [failure, setFailure] = useState("")
  const [storageFailure, setStorageFailure] = useState("")
  const [pendingTurn, setPendingTurn] = useState<{
    prompt: string
    reply: string
  }>()
  const inFlight = useRef<AbortController | null>(null)
  const thread = useRef<HTMLOListElement>(null)
  const [draft, setDraft] = useState("")
  const [stream, setStream] = useState(true)
  const [maxTokens, setMaxTokens] = useState("")
  const [reasoning, setReasoning] = useState<TextRequest["reasoning_effort"]>()
  const history = useRef<HTMLDetailsElement>(null)
  const composer = useRef<HTMLTextAreaElement>(null)
  const current = conversations.find(({ id }) => id === currentId)
  const currentTitle = current ? conversationTitle(current) : t("新对话")
  const messages = current?.messages ?? []
  const tokenLimit = Number(maxTokens)
  const validTokenLimit =
    !maxTokens || (Number.isSafeInteger(tokenLimit) && tokenLimit > 0)
  const keyCheck =
    verification && verification.keyId === keyId ? verification : undefined
  const availableProtocols = keyCheck?.availability?.options
  const capability =
    availableProtocols?.find(({ protocol }) => protocol === protocolChoice) ??
    availableProtocols?.[0]
  const effectiveStream =
    capability?.streamingOnly || (capability?.streaming !== false && stream)
  const supportsEffort =
    !capability ||
    capability.protocol === "chat_completions" ||
    capability.protocol === "responses"
  const canSend = !!(
    owner &&
    keyId &&
    capability &&
    draft.trim() &&
    validTokenLimit &&
    !pendingTurn
  )
  const prompt = pendingTurn?.prompt ?? draft.trim()
  const request: TextRequest = {
    model: model.name,
    messages: [
      ...messages,
      ...(prompt ? [{ role: "user" as const, content: prompt }] : []),
    ],
    stream: effectiveStream,
    ...(Number.isSafeInteger(tokenLimit) && tokenLimit > 0
      ? { max_completion_tokens: tokenLimit }
      : {}),
    ...(reasoning && supportsEffort ? { reasoning_effort: reasoning } : {}),
  }

  useEffect(() => {
    if (!storageKey) return
    let active = true
    queueMicrotask(() => {
      if (active) setConversations(readConversations(storageKey))
    })
    return () => {
      active = false
    }
  }, [storageKey])

  useEffect(() => {
    if (!keyId) return
    let active = true
    api<TextAvailability>("playground/check", "POST", {
      key_id: Number(keyId),
      model: model.name,
    }).then(
      (availability) => {
        if (active) setVerification({ keyId, availability })
      },
      (error) => {
        if (active) setVerification({ keyId, error: message(error) })
      }
    )
    return () => {
      active = false
    }
  }, [keyId, model.name, checkAttempt])

  useEffect(() => {
    onCapabilityChange(capability)
  }, [capability, onCapabilityChange])

  useEffect(
    () => () => {
      const controller = inFlight.current
      inFlight.current = null
      controller?.abort()
    },
    []
  )

  useEffect(() => {
    const viewport = thread.current
    if (viewport) viewport.scrollTop = viewport.scrollHeight
  }, [currentId, pendingTurn])

  function selectConversation(id?: string) {
    setCurrentId(id)
    setDraft("")
    setFailure("")
    if (history.current) history.current.open = false
    composer.current?.focus()
  }

  async function send() {
    if (!canSend || !storageKey || inFlight.current) return
    const conversationId =
      currentId ??
      Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
        byte.toString(16).padStart(2, "0")
      ).join("")
    const controller = new AbortController()
    inFlight.current = controller
    setPendingTurn({ prompt, reply: "" })
    setDraft("")
    setFailure("")
    let reply = ""
    try {
      const response = await fetch("/api/goapi/playground/chat", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...request,
          key_id: Number(keyId),
          protocol: capability?.protocol,
        }),
        signal: controller.signal,
      })
      await readCompletion(response, (content) => {
        reply += content
        if (inFlight.current === controller) setPendingTurn({ prompt, reply })
      })
      if (controller.signal.aborted) throw controller.signal.reason
      if (inFlight.current !== controller) return
      const conversation: Conversation = {
        id: conversationId,
        messages: [
          ...messages,
          { role: "user", content: prompt },
          { role: "assistant", content: reply },
        ],
      }
      const previous = new Map(
        [...conversations, ...readConversations(storageKey)].map((item) => [
          item.id,
          item,
        ])
      )
      previous.delete(conversation.id)
      const updated = [conversation, ...previous.values()]
      setConversations(updated)
      setCurrentId(conversation.id)
      try {
        localStorage.setItem(storageKey, JSON.stringify(updated))
        setStorageFailure("")
      } catch {
        setStorageFailure(t("浏览器无法保存对话，当前记录仅在本页保留。"))
      }
    } catch (error) {
      if (inFlight.current !== controller) return
      setDraft(draft)
      if (!controller.signal.aborted) setFailure(t(message(error)))
    } finally {
      if (inFlight.current === controller) {
        inFlight.current = null
        setPendingTurn(undefined)
      }
    }
  }

  return (
    <section className={styles.playground} aria-label={t("文本对话")}>
      <aside className={styles.settings} aria-label={t("操练场设置")}>
        <PlaygroundKeyPicker
          groupIds={groupIds}
          selected={keyId}
          select={(id) => {
            if (id === keyId) return
            setVerification(undefined)
            setProtocolChoice(undefined)
            setKeyId(id)
            setFailure("")
          }}
          checking={!!keyId && !keyCheck}
          error={keyCheck?.error ? t(keyCheck.error) : undefined}
          capability={capability}
          availableProtocols={availableProtocols}
          selectProtocol={setProtocolChoice}
          recheck={() => {
            setVerification(undefined)
            setCheckAttempt((attempt) => attempt + 1)
          }}
        />
        <Tabs.Root defaultValue="form">
          <Tabs.List className={styles.modeTabs} aria-label={t("参数模式")}>
            <Tabs.Tab className={styles.modeTab} value="form">
              {t("表单模式")}
            </Tabs.Tab>
            <Tabs.Tab className={styles.modeTab} value="json">
              {t("JSON 模式")}
            </Tabs.Tab>
            <Tabs.Indicator className={styles.modeIndicator} />
          </Tabs.List>
          <Tabs.Panel className={styles.fields} value="form">
            <Button
              type="button"
              variant="ghost"
              className={styles.reset}
              onClick={() => {
                setStream(true)
                setMaxTokens("")
                setReasoning(undefined)
              }}
            >
              <RotateCcw aria-hidden="true" /> {t("重置参数")}
            </Button>
            <div className={styles.field}>
              <label className={styles.switchRow}>
                {t("流式输出")}
                <input
                  className="key-switch"
                  type="checkbox"
                  role="switch"
                  checked={effectiveStream}
                  disabled={
                    capability?.streaming === false || capability?.streamingOnly
                  }
                  onChange={(event) => setStream(event.target.checked)}
                />
              </label>
              <small>
                {capability?.streamingOnly
                  ? t("当前接口仅支持流式输出。")
                  : capability?.streaming === false
                    ? t("当前接口支持普通响应。")
                    : t("逐步显示模型返回的内容。")}
              </small>
            </div>
            <div className={styles.field}>
              <label htmlFor="playground-token-limit">
                {t("最大 Token 数")}
              </label>
              <Input
                id="playground-token-limit"
                type="number"
                min={1}
                step={1}
                value={maxTokens}
                placeholder={t("模型默认值")}
                onChange={(event) => setMaxTokens(event.target.value)}
              />
              <small>{t("限制本次请求的输出长度。")}</small>
            </div>
            <div className={styles.field}>
              <span>{t("推理程度")}</span>
              <SelectField
                disabled={!supportsEffort}
                label={t("推理程度")}
                value={reasoning ?? ""}
                options={reasoningOptions.map((item) => ({
                  ...item,
                  label: t(item.label),
                }))}
                onValueChange={(value) =>
                  setReasoning(
                    value === "low" || value === "medium" || value === "high"
                      ? value
                      : undefined
                  )
                }
              />
              <small>
                {supportsEffort
                  ? t("适用于支持推理程度设置的模型。")
                  : t("当前接口使用模型默认推理设置。")}
              </small>
            </div>
          </Tabs.Panel>
          <Tabs.Panel className={styles.preview} value="json">
            <h2>{t("请求预览")}</h2>
            <pre
              className="thin-scrollbar"
              tabIndex={0}
              aria-label={t("请求 JSON")}
            >
              {JSON.stringify(
                textPayload(capability?.protocol ?? initialProtocol, request),
                null,
                2
              )}
            </pre>
          </Tabs.Panel>
        </Tabs.Root>
      </aside>
      <div className={styles.conversation}>
        <div className={styles.toolbar}>
          <details className={styles.recent} ref={history}>
            <summary title={currentTitle}>
              <History size={16} aria-hidden="true" />
              <strong>{currentTitle}</strong>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className={styles.history}>
              <strong>{t("最近对话")}</strong>
              {conversations.length ? (
                <ul className={`thin-scrollbar ${styles.historyList}`}>
                  {conversations.map((conversation) => {
                    const title = conversationTitle(conversation)
                    return (
                      <li key={conversation.id}>
                        <button
                          type="button"
                          title={title}
                          disabled={!!pendingTurn}
                          aria-current={
                            conversation.id === currentId ? "true" : undefined
                          }
                          onClick={() => selectConversation(conversation.id)}
                        >
                          <span>{title}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="muted">{t("暂无对话记录。")}</p>
              )}
            </div>
          </details>
          <Button
            type="button"
            className="brand-button"
            disabled={!!pendingTurn}
            onClick={() => selectConversation()}
          >
            <Plus aria-hidden="true" /> {t("新建对话")}
          </Button>
        </div>
        {messages.length || pendingTurn ? (
          <ol
            className={`thin-scrollbar ${styles.thread}`}
            ref={thread}
            aria-label={t("对话消息")}
          >
            {messages.map(({ role, content }, index) => (
              <ChatTurn
                key={index}
                role={role}
                content={content}
                model={model}
                profile={profile}
              />
            ))}
            {pendingTurn && (
              <>
                <ChatTurn
                  role="user"
                  content={pendingTurn.prompt}
                  model={model}
                  profile={profile}
                />
                <ChatTurn
                  role="assistant"
                  content={pendingTurn.reply || t("正在生成…")}
                  model={model}
                  profile={profile}
                />
              </>
            )}
          </ol>
        ) : (
          <div className={styles.emptyThread}>
            <ModelIcon model={model} />
            <h2>{model.name}</h2>
            <p className="muted">
              {!owner
                ? t("登录后可使用操练场。")
                : !keyId
                  ? t("选择 API 密钥后开始对话。")
                  : t("输入消息开始对话。")}
            </p>
          </div>
        )}
        {failure && (
          <p className={styles.feedback} role="alert">
            {failure}
          </p>
        )}
        {storageFailure && (
          <p className={styles.feedback} role="status">
            {storageFailure}
          </p>
        )}
        <form
          className={styles.composer}
          onSubmit={(event) => {
            event.preventDefault()
            void send()
          }}
        >
          <textarea
            className="thin-scrollbar"
            ref={composer}
            aria-label={t("消息")}
            readOnly={!!pendingTurn}
            rows={4}
            placeholder={t("输入消息…")}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className={styles.composerActions}>
            {pendingTurn ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => inFlight.current?.abort()}
              >
                <Square aria-hidden="true" /> {t("停止生成")}
              </Button>
            ) : (
              <Button
                type="submit"
                className="brand-button"
                size="icon"
                aria-label={t("发送")}
                disabled={!canSend}
              >
                <SendHorizontal aria-hidden="true" />
              </Button>
            )}
          </div>
        </form>
      </div>
    </section>
  )
}

function ChatTurn({
  role,
  content,
  model,
  profile,
}: ChatMessage & {
  model: Pick<Model, "name" | "platform">
  profile: Profile | null
}) {
  const { t } = useI18n()
  const name =
    role === "user"
      ? profile?.username?.trim() || profile?.email?.trim() || t("账户")
      : model.name
  return (
    <li className={styles.turn} data-role={role}>
      {role === "user" ? (
        <AccountAvatar
          key={profile?.avatar_url}
          url={profile?.avatar_url}
          name={name}
          size={32}
          className={styles.turnAvatar}
        />
      ) : (
        <ModelIcon model={model} />
      )}
      <div className={styles.turnBody}>
        <strong className={styles.turnAuthor}>{name}</strong>
        <p className={styles.bubble}>{content}</p>
      </div>
    </li>
  )
}

type KeyPickerProps = {
  groupIds: number[]
  selected: string
  select: (value: string) => void
  checking: boolean
  error?: string
  capability?: TextCapability
  availableProtocols?: TextCapability[]
  selectProtocol: (protocol: TextProtocol) => void
  recheck: () => void
}

function PlaygroundKeyPicker(props: KeyPickerProps) {
  const { t } = useI18n()
  const { profile, loading, openAuth } = useSession()
  return (
    <section
      className={styles.keySection}
      aria-labelledby="playground-key-title"
    >
      <h2 id="playground-key-title">{t("API 密钥")}</h2>
      {loading ? (
        <p role="status" className="muted">
          {t("正在检查登录状态…")}
        </p>
      ) : profile ? (
        <PlaygroundKeyOptions {...props} />
      ) : (
        <div className={styles.keyEmpty} data-state="guest">
          <KeyRound size={24} aria-hidden="true" />
          <p>{t("请登录后选择或创建 API 密钥")}</p>
          <Button type="button" variant="link" onClick={() => openAuth()}>
            {t("前往登录")}
          </Button>
        </div>
      )}
    </section>
  )
}

function PlaygroundKeyOptions({
  groupIds,
  selected,
  select,
  checking,
  error,
  capability,
  availableProtocols,
  selectProtocol,
  recheck,
}: KeyPickerProps) {
  const { t } = useI18n()
  const [result, setResult] = useState<{ keys: Key[]; error?: string }>()
  const [revision, retry] = useState(0)
  useEffect(() => {
    let active = true
    loadAllPages<Key>("keys?sort_by=name&status=active").then(
      (keys) => {
        if (!active) return
        const now = Date.now()
        setResult({
          keys: keys.filter(
            (key) =>
              key.status === "active" &&
              (!key.expires_at || Date.parse(key.expires_at) > now)
          ),
        })
      },
      (error) => {
        if (active) setResult({ keys: [], error: message(error) })
      }
    )
    return () => {
      active = false
    }
  }, [revision])

  if (!result)
    return (
      <p role="status" className="muted">
        {t("正在读取密钥…")}
      </p>
    )
  if (result.error) {
    return (
      <div className={styles.keyNotice}>
        <p role="alert">{t(result.error)}</p>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setResult(undefined)
            retry(revision + 1)
          }}
        >
          {t("重试")}
        </Button>
      </div>
    )
  }

  const options = result.keys
    .filter((key) => key.group_id != null && groupIds.includes(key.group_id))
    .map((key) => ({
      value: String(key.id),
      label: [key.name, key.masked_key].filter(Boolean).join(" · "),
    }))
  if (options.length === 0) {
    return (
      <div className={styles.keyEmpty}>
        <ShieldAlert size={24} aria-hidden="true" />
        <p>{t("暂无适用于此模型的 API 密钥")}</p>
        <Button
          nativeButton={false}
          variant="link"
          render={<Link href="/account/keys" />}
        >
          {t("管理 API 密钥")}
        </Button>
      </div>
    )
  }
  return (
    <>
      <SelectField
        label={t("API 密钥")}
        value={options.some(({ value }) => value === selected) ? selected : ""}
        options={[{ value: "", label: t("请选择密钥") }, ...options]}
        onValueChange={select}
      />
      <div className={styles.keyFeedback}>
        {capability && availableProtocols && availableProtocols.length > 1 ? (
          <SelectField
            label={t("接口协议")}
            value={capability.protocol}
            options={availableProtocols.map(({ protocol }) => ({
              value: protocol,
              label: textProtocols[protocol].label,
            }))}
            onValueChange={(value) => {
              if (isTextProtocol(value)) selectProtocol(value)
            }}
          />
        ) : (
          <p
            className="thin-scrollbar"
            role={error ? "alert" : "status"}
            tabIndex={error ? 0 : undefined}
          >
            {error ||
              (checking
                ? t("正在校验模型权限…")
                : capability
                  ? textProtocols[capability.protocol].label
                  : "")}
          </p>
        )}
        {error && (
          <Button type="button" variant="outline" size="xs" onClick={recheck}>
            {t("重新校验")}
          </Button>
        )}
      </div>
    </>
  )
}
