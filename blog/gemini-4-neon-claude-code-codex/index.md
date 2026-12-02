---
slug: gemini-4-neon-claude-code-codex
title: "如何在 Claude Code 與 Codex 中使用 Gemini 4 Neon"
date: 2026-12-01T12:00:00
authors:
  - misbah
description: "透過 LiteLLM AI Gateway，使用 lite claude 與 lite codex 在 Claude Code 與 Codex 中執行 Gemini 4 Neon，再以 /model 在 Gemini、Claude 與 GPT 模型之間切換。"
card_title: "在 Claude Code 與 Codex 中使用 Gemini 4 Neon"
card_summary: "將 Claude Code 與 Codex 指向 LiteLLM 以使用 Gemini 4 Neon，再以 /model 切換至 Claude 或 GPT。"
image: ./hero.png
tags: [gemini, gemini-4-neon, claude code, codex, tutorial]
hide_table_of_contents: false
---

import Head from '@docusaurus/Head';
import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import QuickStartBox from '@site/src/components/QuickStartBox';
import NeonClaudeCodexHero from './Hero';

<Head>
  <meta property="og:video" content="https://docs.litellm.ai/img/blog/gemini-4-neon-claude-code-codex/hero.mp4" />
  <meta property="og:video:secure_url" content="https://docs.litellm.ai/img/blog/gemini-4-neon-claude-code-codex/hero.mp4" />
  <meta property="og:video:type" content="video/mp4" />
  <meta property="og:video:width" content="1280" />
  <meta property="og:video:height" content="720" />
</Head>

export const Hero = NeonClaudeCodexHero;

很多人問我們如何在 Claude Code 與 Codex 中使用 Gemini 4 Neon，因此我寫了這份簡短指南。搭配 LiteLLM 只需幾分鐘，您也可以隨時切換回 Claude 或 GPT 模型。

{/* truncate */}

:::tip TL;DR

您在自己的機器上執行 LiteLLM 並加入 Gemini 4 Neon（步驟 1）。接著使用 `lite` CLI 透過 LiteLLM 啟動 Claude Code 或 Codex（步驟 2 至 4）。工具會以一貫的方式傳送請求，LiteLLM 再將請求轉譯給 Gemini。完成後，將 Claude 與 GPT 模型加入同一個 LiteLLM，並以 `/model` 在它們之間切換（步驟 5）。

:::

## 1. 將 Gemini 4 Neon 加入 LiteLLM {#1-add-gemini-4-neon-to-litellm}

Gemini 4 Neon 在 Google AI Studio 上每 1M 輸入 token 為 $3、每 1M 輸出 token 為 $15（[定價](https://models.litellm.ai/models/gemini-4-neon)）。請使用設定檔或 Admin UI 加入它。

<Tabs>
<TabItem value="config" label="設定檔">

:::info 初次使用 LiteLLM？

您需要安裝 [Docker](https://docs.docker.com/get-started/get-docker/)。LiteLLM 會從 `config.yaml` 檔案讀取模型。請為它建立新資料夾，並在其中建立該檔案：

```bash
mkdir litellm && cd litellm
touch config.yaml
```

也請從此資料夾啟動代理，讓 Docker 能找到該檔案。

:::

請將以下內容貼入 `config.yaml`。它會指示 LiteLLM 以 `gemini-4-neon` 這個名稱提供 Gemini 4 Neon：

```yaml title="litellm/config.yaml"
model_list:
  - model_name: gemini-4-neon
    litellm_params:
      model: gemini/gemini-4-neon
      api_key: os.environ/GEMINI_API_KEY
```

接著，在同一個 `litellm` 資料夾中匯出您的 Gemini API 金鑰、為代理產生主金鑰並啟動它。`-v` 旗標會將您的 `config.yaml` 交給容器：

```bash
export GEMINI_API_KEY="<your-gemini-api-key>"
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 24)"

docker run -d \
  -p 4000:4000 \
  -e GEMINI_API_KEY \
  -e LITELLM_MASTER_KEY \
  -v $(pwd)/config.yaml:/app/config.yaml \
  ghcr.io/berriai/litellm:v1.109.1 \
  --config /app/config.yaml
```

請使用 `curl http://localhost:4000/health/liveliness` 確認它已啟動。若尚未啟動，請使用 `docker ps -a` 找到容器，再執行 `docker logs <container-id>` 查看原因。請保持此終端機開啟：步驟 2 會從中讀取 `LITELLM_MASTER_KEY`。

</TabItem>
<TabItem value="ui" label="Admin UI">

:::info 初次使用 LiteLLM？

Admin UI 需要 LiteLLM 閘道與資料庫。以下單一指令會使用 Docker 在您的機器上同時啟動兩者：

<QuickStartBox variant="gateway" showTitle={false} source="blog-gemini-4-neon-claude-code-codex" />

它會詢問檔案存放位置，接著提供複製管理密碼並為您開啟 Admin UI 的選項。更多內容請參閱[快速入門](/docs/proxy/docker_quick_start)。

:::

在 `http://localhost:4000/ui` 的 Admin UI 中，前往 **Models + Endpoints → Add Model**，選擇 **Google AI Studio** 作為提供者，並選擇 `gemini/gemini-4-neon` 作為模型。將公開模型名稱設為 `gemini-4-neon`，在表單下方貼上您的 Gemini API 金鑰，再點選 **Add Model**。模型無須重新啟動即可使用。

<Image img={require('./ui-add_model.png')} dark={require('./ui-add_model_dark.png')} alt="Add Model 表單，Google AI Studio 為提供者，gemini/gemini-4-neon 對應公開名稱 gemini-4-neon" />

接著在 **Virtual Keys → Create New Key** 下為您的程式設計工具建立金鑰。為它命名、選取可使用的模型，並複製它回傳的 `sk-...` 金鑰。

<Image img={require('./ui-create_key.png')} dark={require('./ui-create_key_dark.png')} alt="Create New Key 對話方塊，金鑰名稱為 claude-code-and-codex，已選取 gemini-4-neon 與 claude-opus-5-5 模型" />

</TabItem>
</Tabs>

## 2. 安裝 lite CLI {#2-install-the-lite-cli}

`lite` 會啟動 Claude Code 與 Codex，並將它們的流量經由您的代理路由。它會設定各工具讀取的基礎 URL 與金鑰，因此您無須手動編輯 `~/.claude/settings.json` 或 `~/.codex/config.toml`。

```bash
uv tool install 'litellm[cli]==1.109.1'
lite config set base_url http://localhost:4000
```

接著將您的金鑰交給 `lite`。若使用設定檔，請在與步驟 1 相同的終端機中執行以下指令：

```bash
export LITELLM_PROXY_API_KEY="$LITELLM_MASTER_KEY"
```

若使用 Admin UI，請使用您建立的虛擬金鑰：

```bash
export LITELLM_PROXY_API_KEY="sk-<your-virtual-key>"
```

若您的閘道已開啟 [CLI 登入](/docs/proxy/cli_sso)，請執行 `lite login`，而非匯出金鑰。

## 3. 在 Claude Code 中使用 Gemini 4 Neon {#3-use-gemini-4-neon-in-claude-code}

```bash
lite claude --model gemini-4-neon
```

`lite claude` 會向代理驗證您的金鑰、匯出 `ANTHROPIC_BASE_URL` 與 `ANTHROPIC_AUTH_TOKEN`，再啟動 Claude Code。`lite claude` 之後仍可使用 Claude Code 自身的旗標，例如以 `lite claude --resume` 繼續上一個工作階段。

![示意圖：Claude Code 與 Codex 將請求傳送至 LiteLLM 代理，代理再將 Gemini 格式的請求傳送至 Gemini 4 Neon，共三個步驟](./claude-code-sketch.png)

## 4. 在 Codex 中使用 Gemini 4 Neon {#4-use-gemini-4-neon-in-codex}

```bash
lite codex -m gemini-4-neon
```

`lite codex` 會使用自訂提供者，將 Codex 指向代理的 `/v1/responses` 端點，因此您無須在 `~/.codex/config.toml` 中新增提供者。LiteLLM 會將每個 Responses API 請求轉發給 Gemini。模型清單的運作方式請參閱[將 Codex CLI 連接至 LiteLLM](/docs/proxy/client_setup/codex_cli#lite-codex)。

## 5. 在 Gemini、Claude 與 GPT 之間切換 {#5-switch-between-gemini-claude-and-gpt}

將您想要的每個模型都加入同一個代理，例如以 `anthropic/claude-opus-5-5` 加入 `claude-opus-5-5`，以 `openai/gpt-6.2-astra` 加入 `gpt-6.2-astra`。接著在任一工具內執行 `/model`。

**Claude Code：**`lite claude` 會開啟閘道模型探索功能，因此 `/model` 會列出您的金鑰可使用的每個模型，並標示為 **From gateway**。此功能需要 Claude Code v2.1.129 或更新版本。

**Codex：**`lite codex` 會在每次啟動時將閘道的聊天模型寫入 `~/.codex/litellm-models.json`，因此 `/model` 也會列出它們。

![示意圖：透過 lite 啟動後，以 /model 在 Claude Opus 5.5 與 Gemini 4 Neon 之間切換，共三個步驟](./switch-sketch.png)

每個模型的支出都會歸到同一個金鑰，因此 **Usage** 頁面會顯示每次切換的費用。

## 常見問題 {#faq}

### 我需要 Gemini API 金鑰嗎？ {#do-i-need-a-gemini-api-key}

需要。請在 [Google AI Studio](https://aistudio.google.com) 建立一個金鑰，再以 `GEMINI_API_KEY` 或 Admin UI 表單的方式交給 LiteLLM。Claude Code 與 Codex 永遠不會看到它；它們只會取得您的 LiteLLM 金鑰。

### 我可以同時使用 Claude、GPT 與 Gemini 模型嗎？ {#can-i-use-claude-gpt-and-gemini-models-together}

可以。請使用各提供者的 API 金鑰，將每個模型加入同一個 LiteLLM 代理，再於 Claude Code 或 Codex 中以 `/model` 在它們之間切換。這不需要 Claude 或 ChatGPT 訂閱。

### 切換模型時會追蹤支出嗎？ {#is-spend-tracked-when-i-switch-models}

會。每個請求都會經過代理，因此 **Logs** 與 **Usage** 頁面會顯示每個請求的模型與金鑰。

### 我可以限制金鑰能使用哪些模型嗎？ {#can-i-limit-which-models-a-key-can-use}

可以。請在建立虛擬金鑰時選取模型。僅限 `gemini-4-neon` 與 `claude-opus-5-5` 的金鑰，在 `/model` 中只會顯示這兩個模型。

## 參考資料 {#references}

- [搭配非 Anthropic 模型使用 Claude Code](/docs/tutorials/claude_non_anthropic_models)
- [將 Codex CLI 連接至 LiteLLM](/docs/proxy/client_setup/codex_cli)
- [使用 lite 透過代理執行程式設計代理程式](/docs/proxy/management_cli#run-coding-agents-through-the-proxy)
- [models.litellm.ai 上的 Gemini 4 Neon 定價](https://models.litellm.ai/models/gemini-4-neon)
