# 文档

Forgotn 是一个可以运行在你的电脑或服务器上的私密 AI。它提供：

- 流式对话，支持 Markdown 和代码高亮；
- 文件和图片；
- 可替换的模型（本地或通过 API）；
- 使用 **Robinhood Chain** 钱包、通行密钥或私密短语登录；
- 没有记忆，也没有历史。

界面默认使用英文，第二语言为简体中文（点击“中文”按钮切换）。

## 安装

需要 **Node.js 22.5 或更高版本**（使用 Node 内置的 SQLite），以及运行小模型所需的 4 GB 可用内存。

```bash
git clone https://github.com/TryForgotn/forgotn && cd forgotn
npm ci
cp .env.example .env
```

在 `.env` 中至少设置 `APP_URL` 和一个模型（见[模型](#模型)）。

开发环境中，如果 `SESSION_SECRET` 和 `AUTH_PEPPER` 为空，会自动生成并保存在 `data/dev-secrets.json`。生产环境中它们是**必填**的：

```bash
openssl rand -base64 48   # SESSION_SECRET
openssl rand -base64 48   # AUTH_PEPPER
```

## 运行

```bash
npm run dev                 # 开发环境，http://localhost:3000
npm run build && npm start  # 生产环境
npm test                    # 端到端测试（需要服务器已启动并配置了模型）
```

## Robinhood Chain

钱包登录面向 **Robinhood Chain**：链 ID 为 `4663`，Gas 代币为 ETH。应用默认使用：

| | |
|---|---|
| RPC | `https://rpc.mainnet.chain.robinhood.com/` |
| 区块浏览器 | `https://robin.etherscan.io` |
| USDG（在“钱包”面板中显示） | `0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168` |

**登录不需要任何智能合约，也不消耗 Gas。**

1. 浏览器查找已安装的 EVM 钱包（EIP-6963）。
2. 请求钱包切换到 Robinhood Chain；如果钱包还没有这个网络，会先添加（EIP-3085）。
3. 服务器生成一条一次性的 *Sign-In with Ethereum*（EIP-4361）消息，其中 `Chain ID: 4663`，有效期 5 分钟。
4. 钱包签署该消息（`personal_sign`），服务器自行验证签名。
5. 只保存地址的 HMAC。

**可选的代币门槛：** 只有在 Robinhood Chain 上持有指定代币的钱包才能登录：

```env
ROBINHOOD_GATE_TOKEN=0x...        # Robinhood Chain 上的 ERC-20 地址，或填 "native" 表示 ETH
ROBINHOOD_GATE_MIN=1              # 最低余额（按整币计）
ROBINHOOD_GATE_NAME=              # 可选的显示名称（否则使用代币符号）
```

- 用户登录时，余额会通过 RPC（`balanceOf`）实时读取。
- 设置门槛后，短语、通行密钥和 Solana 登录都会关闭，因此无法绕过门槛。
- `ROBINHOOD_ONLY=1` 可以在不设门槛的情况下启用这种“仅限钱包”模式。
- `ROBINHOOD_RPC_URL` 可以替换公共 RPC，例如换成你自己的节点或付费服务。

门槛只在登录时检查。会话在过期（`SESSION_TTL_HOURS`）前一直有效，即使钱包在此期间卖掉了代币。

**实时数据：** 以下接口会读取链上数据：

- `GET /api/chain/status` 返回链 ID、最新区块和 Gas 价格（缓存 10 秒），首页会显示这些信息。
- `POST /api/chain/balances`（仅限已登录用户）返回浏览器发送的地址的 ETH、USDG 和门槛代币余额，供对话中的“钱包”面板使用。

该地址只用于这一次 RPC 读取，不会被保存或记录。RPC 运营方能看到服务器的 IP 和所查询的地址。

## 模型

至少配置一个。选择**自动**时，应用会优先选择本地模型。

### 内置引擎（推荐入门使用）

llama.cpp 直接运行在应用内部（`node-llama-cpp` 包）。无需额外安装，任何数据都不会离开服务器。

```bash
mkdir -p models
curl -L -o models/qwen2.5-0.5b-instruct-q4_k_m.gguf \
  https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf
```

```env
EMBEDDED_MODEL_PATH=./models/qwen2.5-0.5b-instruct-q4_k_m.gguf
```

这个模型（0.5B 参数，490 MB）在 CPU 上很快，但能力有限。想要更好的回答，请使用更大的 GGUF：

- Qwen2.5-7B-Instruct Q4_K_M（约 4.7 GB，需要约 8 GB 内存）；
- 或 Llama 3.1 8B Instruct。

引擎一次只生成一个回答，后续请求排队等待。

### Ollama

```bash
curl -fsSL https://ollama.com/install.sh | sh
ollama pull qwen2.5:7b        # 或 llama3.2、mistral、gemma3、deepseek-r1…
```

```env
OLLAMA_URL=http://127.0.0.1:11434
```

- 应用会列出已安装的模型，并识别哪些支持图片（例如 `llama3.2-vision`、`gemma3`）。
- 当 URL 是 localhost 或私有 IP 时，其模型视为**本地**模型。

### 兼容 OpenAI 的 API

适用于你网络中的本地服务（llama.cpp server、LM Studio、vLLM、LocalAI），也适用于外部服务（OpenRouter、OpenAI、Groq、Together 等）。

```env
OPENAI_COMPAT_BASE_URL=https://openrouter.ai/api/v1
OPENAI_COMPAT_API_KEY=sk-...
OPENAI_COMPAT_MODELS=meta-llama/llama-3.3-70b-instruct,mistralai/mistral-large
OPENAI_COMPAT_VISION_MODELS=
```

### 付费套餐（NOWPayments）

免费消息用完后，用户可以购买套餐（Pro $20、Pro+ $50、Max $100，30 天，不续费），并通过 NOWPayments 用任意加密货币付款。套餐提供私密模型不限量消息，以及按服务商实际价格扣除的外部模型额度。两个密钥都设置后才会开启付款：

```env
NOWPAYMENTS_API_KEY=...
NOWPAYMENTS_IPN_SECRET=...
```

只有当付款通知的 HMAC-SHA512 签名校验通过，且从 NOWPayments 重新读取的付款对应正确的订单和价格并已确认后，套餐才会生效。

### Anthropic（Claude）

```env
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODELS=claude-opus-5-6,claude-sonnet-5-6,claude-haiku-5-5
```

- 使用官方 SDK，支持流式输出。
- 当前的 Claude 模型不接受 `temperature`，因此该设置对它们无效。
- 请求启用了服务端回退（beta `server-side-fallback-2026-07-01`，`fallbacks: "default"`）：如果 Claude 拒绝某个请求，API 会改用备用模型重试。

外部模型只有在关闭**私密**模式后才能使用。

### 添加新的服务商

1. 实现 `lib/ai/types.ts` 中的 `Provider` 接口（`configured`、`policy`、`listModels`、`stream`）。
2. 把它加入 `lib/ai/registry.ts` 的列表。

前端无需修改：它会从 `/api/models` 读取模型。

## 登录

| 方式 | 需要什么 | 保存什么 |
|---|---|---|
| Robinhood Chain 上的 EVM 钱包（MetaMask、Rabby、Coinbase 等） | 无 | 地址的 HMAC |
| 私密短语 | 无（默认开启） | 短语的 HMAC + scrypt 校验值 |
| Solana 钱包（Phantom、Solflare、Backpack） | 无（设置门槛时关闭） | 公钥的 HMAC |
| 通行密钥（WebAuthn） | 无（默认开启；`PASSKEY_LOGIN=false` 关闭） | 通行密钥 ID 的 HMAC，以及其公钥和签名计数器 |

**通行密钥：** 通行密钥绑定到 `APP_URL` 中的域名。如果更换域名，现有通行密钥在新域名上将无法使用，因此请在用户创建账户之前设置好 `APP_URL`。

**钱包：** 服务器验证普通账户（EOA）的签名。只能通过 ERC-1271 签名的智能钱包不受支持。

对于私有实例，创建好账户后可以设置 `ALLOW_REGISTRATION=false`。

## 语言

默认语言为英文。点击 **中文** 切换为简体中文，点击 **English** 切换回英文。所选语言保存在 HttpOnly Cookie `umbra_lang` 中，其值只能是 `en` 或 `zh`。

界面文字在代码中用英文书写，`lib/i18n/zh.ts` 把每一条映射为中文。法律和文档页面在存在 `docs/NAME.zh.md` 时会使用中文版本。

模型会用你输入的语言回答。

## 部署

### Railway

1. 从仓库创建一个服务。
2. **Root Directory**：留空（应用位于仓库根目录）。分支：`main`。
3. 添加一个挂载到 `/data` 的 **Volume**。
4. 设置变量：

```env
APP_URL=https://your-domain.up.railway.app
SESSION_SECRET=<openssl rand -base64 48>
AUTH_PEPPER=<openssl rand -base64 48>
TRUST_PROXY=1
DATA_DIR=/data
EMBEDDED_MODEL_PATH=/data/models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf
EMBEDDED_MODEL_URL=https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/main/Qwen3-4B-Instruct-2507-Q4_K_M.gguf
# 可选：ROBINHOOD_GATE_TOKEN=0x...  ROBINHOOD_GATE_MIN=1
```

`railway.json` 已经定义了构建和启动命令。首次启动时，它会把模型下载到 Volume，然后启动应用。

要运行更大的模型，需要内存更多的套餐。你也可以在另一个服务中运行 Ollama：设置 `OLLAMA_URL=http://ollama.railway.internal:11434`，它会被视为私有网络。

### 其他服务器（VPS、Docker、你的电脑）

1. 在任何装有 Node 22.5+ 的机器上运行 `npm ci && npm run build && npm start`。
2. 放在 HTTPS 反向代理（Caddy、Nginx）之后，并设置 `TRUST_PROXY=1`。
3. 确保 `DATA_DIR` 目录持久保存。

运行多个实例时，消息限制（保存在内存中）按实例分别计算，因此请同时在代理层设置限制。

### 生产环境安全

- 始终通过 **HTTPS** 提供服务，并让 `APP_URL` 使用 `https://`。这样会启用 `Secure` Cookie、`__Host-` 前缀和 HSTS。
- 不要提交 `.env`。API 密钥只在服务器端读取。
- 如果想保留账户，请备份 `auth.db`。它只包含登录数据。

## 架构

```
app/                Next.js 15（App Router）
  page.tsx          首页
  chat/             应用本体（受保护的路由）
  api/chat          NDJSON 流式输出 → 选定的服务商
  api/models        可用模型
  api/auth/*        钱包（Robinhood Chain 上的 SIWE）、通行密钥（WebAuthn）、短语
  api/chain/*       Robinhood Chain 状态和余额（只读 RPC）
  api/lang          语言偏好 Cookie
  api/session       当前会话 / 退出并清除
  api/account       退出所有会话 / 删除账户
  api/files/extract 在内存中提取 PDF 文本
  api/privacy/*     实时隐私状态和日志
lib/
  ai/               可替换的服务商层
  auth/             各登录方式的逻辑
  chain.ts          Robinhood Chain 常量（浏览器端共用）
  chain-server.ts   RPC 读取和代币门槛
  i18n/             英文 / 中文文字
  db.ts             SQLite：只有登录相关的表
  session.ts        会话（随机令牌，只保存其哈希）
  log.ts            不含内容的技术日志
  ratelimit.ts      内存中的频率限制
middleware.ts       带 nonce 的 CSP 和安全响应头
components/         界面（React + Tailwind）
```

**消息的处理流程：**

1. 浏览器把只存在于其内存中的当前对话发送到 `POST /api/chat`。
2. 服务器检查会话、来源（CSRF）、大小和每小时限制。
3. 选定模型（私密模式会排除外部模型），并以流式方式返回回答。
4. 停止按钮会中止请求，服务器随即停止生成。
5. 结束时写入一行不含内容的日志。

**安全措施：**

- **响应头：** 每个请求都带 nonce 的严格 CSP，以及 `frame-ancestors 'none'`、`nosniff`、`Referrer-Policy: no-referrer`、COOP/CORP 和 HSTS。
- **回答：** Markdown 不渲染 HTML，外部图片以链接形式显示。
- **输入：** 所有输入都用 zod 校验。
- **登录：** 所有登录方式都有尝试次数限制。
- **Cookie：** `HttpOnly`、`SameSite=Lax`，在 HTTPS 下为 `Secure`。
- **CSRF：** 所有修改数据的请求都会检查 `Origin`。

## 测试

`npm test` 运行 `tests/e2e/full.cjs`，在 Chromium 中针对真实服务器操作应用，并检查：

- 首页和中文切换；
- 用短语创建账户；
- 本地模型的真实回答，以及 Markdown 和代码高亮；
- 停止、重试和附件；
- 浏览器不保存任何内容，Cookie 为 HttpOnly；
- 隐私面板、搜索和浅色主题；
- 日志中从不出现对话文本；
- 刷新后对话被清除；
- “清除整个会话”；
- 用短语重新登录，然后删除账户；
- 用针对链 4663 的真实 EIP-4361 签名进行钱包登录；
- Robinhood Chain 状态接口；
- CSRF、无会话访问、CSP 和移动端布局。

截图保存在 `tests/screenshots/`，结果保存在 `tests/RESULTS.json`。

## 局限

- **Ollama、兼容 OpenAI 的 API 和 Anthropic** 按其官方协议实现。开发环境中只对内置引擎做了端到端测试（没有 API 密钥，也没有 Ollama 程序）。
- **Robinhood Chain：** 代币门槛没有用真实钱包中的真实代币余额测试过。自动测试使用生成的密钥签名，该地址没有代币。
- 默认的小模型（0.5B）速度快但会出错。实际使用请换更大的模型。
- **PDF：** 只提取文本（不读取没有 OCR 的扫描版 PDF）。图片只适用于支持视觉的模型。
- **钱包：** 不支持 ERC-1271 智能钱包签名。
- 频率限制保存在内存中（按实例），服务器重启后会重置。
- 你的托管服务商、RPC 运营方和外部 AI 服务商都有各自的日志和政策，本应用无法控制。
