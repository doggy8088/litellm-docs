---
title: 本機快速開始（Coding Agents）
description: 以零設定在本機執行 LiteLLM，不需 Docker、不需資料庫，然後把 Claude Code、Codex、OpenCode 或 Copilot CLI 連接到任何提供者或 Ollama 模型。
keywords: [litellm local, local proxy, coding agents, claude code, codex, opencode, ollama, zero config, without docker, without database]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 本機快速開始（不使用 Docker 或資料庫） {#local-quickstart-no-docker-or-database}

<SinceVersion v="1.117.0" />

以一個指令，把任何 coding agent 與您已有存取權的任何模型一起使用，不需 `config.yaml`、不需 Docker、不需 Postgres。`litellm --local` 會掃描您的 shell 以尋找提供者 API 金鑰與本機已 pull 的 Ollama 模型，在 `127.0.0.1:4000` 上轉譯 `/v1/messages`、`/v1/responses` 與 `/v1/chat/completions`，並與 `lite <agent> --local` 搭配，讓您能互動式切換模型，無需手動編輯 agent 設定檔。

## 您可以用它做什麼 {#what-you-can-do-with-it}

| 使用情境 | 為何有幫助 | 試試看 |
|---|---|---|
| **在 OpenAI、Gemini、DeepSeek 或 OpenRouter 上執行 Claude Code** | 保留 Claude Code 工作流程，同時透過您已付費的任何 API 金鑰路由請求。 | `lite claude --local --model openai/{{openai_small}}` |
| **在 Anthropic Claude 上執行 Codex CLI** | 透過自動的 `/v1/responses` 通訊協定轉譯，以 Codex 使用 Claude 模型。 | `lite codex --local --model anthropic/{{anthropic}}` |
| **以 Ollama 在本機寫程式** | 把 Claude Code、Codex、OpenCode 或 Copilot CLI 指向您已在 Ollama 中 pull 的模型，進行私密、零成本的執行。 | `lite opencode --local --model ollama/qwen2.5-coder:7b` |
| **依工作階段切換模型、不編輯設定** | 匯出多把提供者金鑰，從互動式終端機選單挑選任何 `(agent, model)` 配對；您既有的 agent 設定會在結束時還原。 | `lite claude --local` |

## 1. 啟動本機 proxy {#1-start-the-local-proxy}

匯出一把或多把提供者 API 金鑰（或讓 Ollama 在本機執行），並以 `--local` 啟動 proxy：

<Tabs>
<TabItem value="uvx" label="以 uvx 執行" default>

```bash
export OPENAI_API_KEY="sk-your-key"
uvx 'litellm[proxy]' --local
```

</TabItem>
<TabItem value="uv-tool" label="以 uv 安裝">

```bash
uv tool install 'litellm[proxy]'
export OPENAI_API_KEY="sk-your-key"
litellm --local
```

</TabItem>
</Tabs>

啟動時，`litellm --local` 會掃描您的環境以尋找提供者金鑰，並探測 `http://127.0.0.1:11434/api/tags` 處的 Ollama（以 `OLLAMA_API_BASE` 覆寫）。它會產生一份參照 `os.environ/<KEY>` 的暫時 `0600` 設定，因此原始提供者金鑰永遠不會寫入磁碟；它也會清除繼承的 `DATABASE_URL` 與遠端設定變數以保持無資料庫，並印出探索到的路由與可直接使用的用戶端指令。

傳入 `--port <port>` 可使用 `4000` 以外的 port，或傳入 `--config <path>` 載入明確的 YAML 檔案，同時保留 `--local` 的 loopback 預設值。

### 自動探索的提供者 {#auto-discovered-providers}

每個偵測到的提供者都以萬用字元路由（`<provider>/*`）公開，並附上本機已 pull 的 Ollama 模型的具體 `ollama/<model>` 路由。沒有模型會被默默別名，因此每個 `(agent, model)` 配對都是明確的。

| 提供者 | 環境變數 | 公開的路由 |
|---|---|---|
| Anthropic | `ANTHROPIC_API_KEY` | `anthropic/*` |
| OpenAI | `OPENAI_API_KEY` | `openai/*` |
| Google Gemini | `GEMINI_API_KEY` 或 `GOOGLE_API_KEY` | `gemini/*` |
| OpenRouter | `OPENROUTER_API_KEY` | `openrouter/*` |
| DeepSeek | `DEEPSEEK_API_KEY` | `deepseek/*` |
| Groq | `GROQ_API_KEY` | `groq/*` |
| xAI | `XAI_API_KEY` | `xai/*` |
| Mistral | `MISTRAL_API_KEY` | `mistral/*` |
| Together AI | `TOGETHERAI_API_KEY` | `together_ai/*` |
| Fireworks AI | `FIREWORKS_AI_KEY` | `fireworks_ai/*` |
| Perplexity | `PERPLEXITYAI_API_KEY` | `perplexity/*` |
| Ollama（本機） | 在 `127.0.0.1:11434` 執行（或 `OLLAMA_API_BASE`） | `ollama/<model>` |

## 2. 連接 coding agent {#2-connect-a-coding-agent}

LiteLLM 在同一個本機 port 上跨提供者轉譯傳輸格式（Claude Code 用 `/v1/messages`、Codex 用 `/v1/responses`、OpenCode 與 Copilot CLI 用 `/v1/chat/completions`），因此任何偵測到的提供者金鑰或 Ollama 模型，都能與任何支援的 coding agent 一起使用。

<Tabs>
<TabItem value="lite" label="lite CLI（建議）" default>

以 `--local` 對您的本機 proxy 啟動任何支援的 coding agent：

```bash
# Interactive model picker in a terminal
lite claude --local
lite codex --local
lite opencode --local
lite copilot --local

# Or pin a model directly for scriptable runs
lite claude --local --model openai/{{openai_small}}
lite codex --local --model anthropic/{{anthropic}}
lite opencode --local --model ollama/qwen2.5-coder:7b
```

若要跨多個終端機暫時接上 Claude Code 的設定檔，並在 `Ctrl+C` 時還原您原來的設定，請執行 `lite up --local`（選填 `--model <provider/model>`）。

若 `litellm --local` 已在 `127.0.0.1:4000` 執行，`lite` 會驗證本機 rendezvous token 並附加到它。若該 port 上沒有 proxy 在執行，且同一 Python 環境中安裝了 `litellm[proxy]`，`lite` 會自動啟動本機 proxy，並在 agent 結束時停止它。若您只安裝了精簡的 `litellm[cli]` 套件，`lite` 會印出要在另一個終端機執行的確切 `uvx 'litellm[proxy]' --local` 指令。若您的本機 proxy 在 `4000` 以外的 port 執行，請使用 `--local-port <port>`。

</TabItem>
<TabItem value="env" label="環境變數">

若您偏好不使用 `lite`、直接啟動 coding agent，請以您的 `LITELLM_MASTER_KEY`（或啟動時印出的每次執行 token）把它指向 `http://127.0.0.1:4000`：

```bash
# Claude Code routed to OpenAI via /v1/messages
export ANTHROPIC_BASE_URL="http://127.0.0.1:4000"
export ANTHROPIC_AUTH_TOKEN="$LITELLM_MASTER_KEY"
export ANTHROPIC_MODEL="openai/{{openai_small}}"
claude
```

```bash
# OpenAI-compatible clients via /v1
export OPENAI_BASE_URL="http://127.0.0.1:4000/v1"
export OPENAI_API_KEY="$LITELLM_MASTER_KEY"
```

若用戶端請求的模型名稱未在您的本機 proxy 上設定（例如只匯出了 `OPENAI_API_KEY` 時的原生 Claude 模型 id），proxy 會回傳一個錯誤，列出您本機執行個體上可用的路由，以及使用其中之一的 `--model` 指令。

</TabItem>
</Tabs>

## Loopback 驗證與安全性 {#loopback-auth-and-security}

`litellm --local` 預設繫結 `127.0.0.1`，而不是 `0.0.0.0`。未設定 `LITELLM_MASTER_KEY` 時，它會鑄造一個暫時的每次執行 bearer token，並以 `0600` 權限寫入 `~/.litellm/local-proxy-<port>.json`（以 `LITELLM_LOCAL_STATE_DIR` 覆寫狀態目錄）。`lite --local` 會在附加前驗證該 rendezvous 檔案的擁有權與權限。

若您明確繫結非 loopback 位址（例如 `--host 0.0.0.0`），除非已設定 `LITELLM_MASTER_KEY`，否則 `litellm --local` 會拒絕啟動。

## 何時改用完整的閘道 {#when-to-move-to-the-full-gateway}

本機模式是為單一開發者的 coding agent 與本機 app 工作流程打造的，零磁碟狀態。若您正以 TypeScript 或 Next.js app 對您的本機 proxy 開發，請參閱 [Vercel AI SDK (TypeScript)](../tutorials/vercel_ai_sdk)。當您需要虛擬金鑰、團隊預算、持久的支出記錄、SSO 或 Admin UI 時，請改用[快速開始（Docker）](./docker_quick_start)或[快速開始（litellm CLI）](./quick_start)。
