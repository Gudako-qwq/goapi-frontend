# GoAPI C 端 Demo

Next.js App Router 与 shadcn/ui，使用 preset `b7BFgTjg8`。门户通过同源 Route Handlers 调用 Sub2API。用户会话由 HttpOnly Cookie 承载，API 调用示例直接面向 Sub2API 网关。

## 本地运行

```bash
pnpm install
cp .env.example .env.local
pnpm dev --hostname 127.0.0.1 --port 13000
```

浏览 [本地 GoAPI](http://127.0.0.1:13000)。`SUB2API_URL` 默认指向 `http://127.0.0.1:18080`。如果已有 Sub2API 实例，把它改成 Next.js 服务能访问的地址。`NEXT_PUBLIC_GATEWAY_URL` 是给用户看和调用的地址，可与内部地址不同。

在隔离的本地环境中，可使用仓库自带的 Compose 文件。首次启动前，在独立的本地环境文件中配置 `POSTGRES_PASSWORD`、`JWT_SECRET`、`ADMIN_EMAIL`、`ADMIN_PASSWORD`、`BIND_HOST=127.0.0.1` 和 `SERVER_PORT=18080`。从本目录执行以下命令，将路径替换成该环境文件。

```bash
docker compose --env-file /absolute/path/to/local-sub2api.env \
  -p goapi-demo -f ../sub2api/deploy/docker-compose.yml up -d
curl -f http://127.0.0.1:18080/health
```

在 Sub2API 中创建绑定分组的渠道，配置模型和单价，并开启模型广场。公开目录需要允许匿名访问。网页从模型广场读取模型和分组价格。分类参考图片、视频计费模式和已知模型 ID，不能确定的模型显示为其他。可在 `.env.local` 中通过 `NEXT_PUBLIC_TEXT_MODELS` 限制展示的文本模型，其他类别仍按模型广场配置展示。修改环境变量后重启 Next.js。

## Demo 范围

- 首页、模型目录、分组价格、模型详情和文本 API 快速开始。
- 邮箱注册登录、2FA 验证分支、密码重置页、个人工作台、API Key 和账户设置。
- 用量分页和按当前过滤范围导出 CSV、余额、兑换码、充值订单及查单。充值界面支持收银台链接和二维码；需要专用前端 SDK 的支付方式暂未完成接入。
- 文本调用示例使用 `POST /v1/chat/completions`。这一版暂未开放浏览器内聊天；调用成功需要在 Sub2API 中配置有额度的可用上游。
- 发送验证码和密保邮件需要网关 SMTP。若启用了图形验证或登录协议弹窗，需要另外接入对应的认证 UI。

```bash
pnpm exec next typegen
pnpm typecheck
pnpm build
```
