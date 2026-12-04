---
slug: december-townhall-updates
title: "12 月市政大會更新：1.108 LTS 系列、Rust 端到端 Messages，以及各工具預算"
date: 2026-12-03T12:00:00
authors:
  - misbah
description: "12 月 LiteLLM 市政大會回顧：25 項安全承諾完成 15 項、1.108 LTS 系列、models.litellm.ai、各 AI 工具預算、客戶預算、Lens、Moyai，以及在 Rust 上端到端執行的 /v1/messages。"
tags: [townhall, security, reliability, product]
hide_table_of_contents: false
---

感謝所有參加我們 12 月市政大會的人。我們談了安全性、穩定性，以及過去六週的產品更新。

{/* truncate */}

| 自 10 月市政大會以來 | 10 月 22 日至 12 月 3 日              |
| --------------------- | ------------------------------------- |
| 新的穩定系列          | 1.108 (LTS)、1.109、1.110、1.111、1.112 |
| 新的模型條目          | 69 個提供者，共 3,000 多個            |

## 安全性 {#security}

**講者：**Oliver Jensen，安全總監

我們完成了 [10 月 30 日貼文](https://docs.litellm.ai/blog/security-incident-oct-21-2026-attack-chain)中 25 項承諾裡的 15 項。版本現在採用無金鑰簽署，管理帳戶與一般用途帳戶分開。所有 repository 都執行秘密掃描，我們也改用 Okta 搭配抗釣魚 MFA。內部部署位於身分感知 Proxy 之後，揭露計畫也移到了 HackerOne。

與 Trail of Bits 合作的第一批 Patch the Planet 修復現在出貨，未來幾週還會有更多公告。請留意公告而非 CVE，因為 CVE 可能要數週才會出現。我們的[安全公告清單](https://security.litellm.ai/mailinglist)只保留給嚴重或緊急事項。

私有登錄現在是永久性的，已於 11 月 12 日上線。每個弱點修復仍會隨公開版本出貨，我們也仍會全部揭露。重大弱點的修復會先放到那裡，禁運期為兩週。存取需要簽署保密協議，非客戶也可以申請。請寫信至 support@berri.ai 申請存取。

## 穩定性 {#stability}

**講者：**Kerry Lu，技術人員

LTS 試點至少會進行到年底。1.108 是 LTS 系列，適合停留在同一版本但仍想要修復的團隊。它會收到安全修復，以及新一代前沿模型所需的模型變更。請用 `docker.litellm.ai/berriai/litellm:lts` 釘選它，或使用確切的 `:1.108.x` 標籤。發佈日也改了。星期一是程式碼凍結與 QA，每個星期二我們會切出一個候選版本，並將上週的版本提升為穩定版。

[models.litellm.ai](https://models.litellm.ai) 是我們的公開模型目錄，依據開源價格檔案建立，而非爬取而來。自 10 月以來的新功能：Ask AI 聊天、將提供者公告連結到替代模型的棄用檔案，以及 RSS 摘要。您可以依提供者、模型或雲端篩選摘要，再傳送到 Slack。您實際執行的模型有價格變動時，就會收到通知。

## 產品 {#product}

**講者：**Ishaan Jaffer，技術長

### 內部 AI {#internal-ai}

![一個橫跨您 AI 工具的預算：團隊預算 500 美元，已用 266 美元，以及各工具的個別上限，顯示 Claude Code 為 120 美元、GitHub Copilot 為 90 美元、Antigravity 為 56 美元](./tool-budgets.jpg)

您現在可以設定一個團隊預算，並為每個 AI 工具設定各自的上限。Copilot 的上限不會讓 Claude Code 停下來，預算可依團隊、成員與工具套用。這項功能仍是預覽版，目標為 1.113.0。請參閱 [AI 工具預算貼文](https://docs.litellm.ai/blog/ai-tool-budgets)。

![模型棄用管理：當提供者淘汰某個模型時，LiteLLM UI 現在會發出警示，從提供者公告、UI 警示、遷移，一路到已解決](./model-deprecation.jpg)

模型棄用管理讓目錄與閘道之間形成閉環。當提供者淘汰某個模型時，您會收到警示，指出日期、替代模型，以及仍在呼叫它的金鑰。每日請求會依金鑰細分，因此您可以看著流量下降，並在歸零時解決警示。它不會替您重新路由任何請求，棄用日期則是由您設定的欄位。請參閱 [模型棄用貼文](https://docs.litellm.ai/blog/model-deprecation-alerts)。

![LiteLLM UI 中一個待審查的技能提交，逐欄比較目前已發佈的技能與提議的版本，並有拒絕與核准並發佈按鈕](./skills-review.jpg)

Skills Gateway v2 讓您可以將技能以 ZIP 上傳，並在發佈前對照已發佈的版本審查提交。版本歷史與下載次數也是新功能。任何人都可以提議技能，再由管理員核准，讓閘道維持為您的唯一事實來源。私有技能可以提供給特定的金鑰或團隊。它已隨 [1.110.x 版本](/release_notes/v1.110.0/v1-110-0)出貨。請參閱 [Skills Gateway 貼文](https://docs.litellm.ai/blog/skills-gateway)。

帳單對帳會比較 LiteLLM 支出與您的 OpenAI、Bedrock、Azure 與 Vertex AI 帳單（在 main 上）。LDAP 團隊同步會從 LDAP 群組建立團隊，一次請求就能為每位團隊成員建立金鑰並寄出。預算結轉已上線，Cursor CLI、Claude 與 ChatGPT 訂閱也可透過閘道使用，還有 [FIPS 模式](https://docs.litellm.ai/docs/proxy/fips_mode)。每個模型現在也有 `-latest` 別名，OpenCode Go、Morph、Abliteration 與 Refuseless 則是新的提供者。

### 外部 AI {#external-ai}

![LiteLLM 客戶組織檢視：一位客戶的應用程式預算，其中搜尋應用程式顯示預算已用完，聊天應用程式還剩 1,000 美元](./customer-budgets.jpg)

預算現在可在您客戶階層的每一層運作。以前您只有單一的終端使用者欄位，對真實的代理程式流量來說太粗糙了。您現在可以依組織、團隊、成員與應用程式設定上限，新的資料表會追蹤每一層的支出。同時執行搜尋與聊天的客戶，可以為每個應用程式設定各自的上限。搜尋達到上限時，不會連帶拖垮聊天。請參閱 [客戶管理貼文](https://docs.litellm.ai/blog/customer-management)。

![提示快取儀表板標出三個命中率低於 20% 的模型，整體命中率為 46.2%，未快取的提示 token 為 4,680 萬，每日命中率趨勢顯示有一個模型急遽下滑](./prompt-caching.jpg)

提示快取可能在您導入新模型的那一刻就停止運作，而第一個跡象通常是帳單。有一位使用者告訴我們，他們的命中率在毫無預警的情況下掉到零。儀表板現在會監看每個模型的命中率，並標出低於您所選閾值的模型。它也會估算錯失的快取命中讓您多花多少錢，不過那個數字是估計值，而非實際量測的損失。可從 main 的原始碼取得。請參閱 [提示快取警示貼文](https://docs.litellm.ai/blog/prompt-caching-alerts)。

![一個 LiteLLM 效能警示，顯示 Research 擁有者的支出上升到基準的六倍，為 1,200 美元，相較於平常的 200 美元，並附有每日支出圖表與受影響的資源](./performance-alerts.jpg)

效能警示會對照已儲存的基準，標出異常的支出、流量、錯誤與延遲。一個每日平均 200 美元的金鑰若跳到 1,200 美元，現在就會觸發警示。每個警示都會指出背後的模型、團隊、使用者或金鑰，並以 webhook 發出。請參閱 [效能警示貼文](https://docs.litellm.ai/blog/performance-alerts)。

在 v1.110.0 至 v1.112.0 之間的穩定版本中，還有幾項功能上線。優先佇列可處理突發流量，共用容量讓一個團隊可以借用另一個團隊閒置的 TPM 與 RPM。即時語音涵蓋 WebRTC 上的 GPT-Live，fal.ai 獲得一級支援，您也可以在支出記錄中關閉提示儲存。

### Lens {#lens}

![Lens token 流程：9,990 萬個 token 從工作類型、經模型追蹤到結果，其中程式設計與功能工作占 50%，疑難排解占 13%，95% 的請求已完成](./lens-token-flow.jpg)

Lens 是我們的追蹤與可觀測性產品，目前為 beta 版，開放設計合作夥伴使用。Token Flow 會將 token 從工作類型、經模型追蹤到結果，讓一億個 token 解析為功能工作、疑難排解與錯誤修復。您可以開啟單一代理程式執行並逐步檢視其呼叫，或閱讀 Findings 與 Reports，由 Lens 提出變更建議。有人問這與 Langfuse 或 MLflow 相比如何。答案是追蹤與成本現在集中在同一個地方，採用同一組存取控制。請參閱 [Lens 文件](https://docs.litellm.ai/docs/proxy/lens)。

### Moyai {#moyai}

![一個由 Moyai 代理程式開啟的 pull request，修復速率限制下的串流重試，共三個變更檔案，18 項檢查全數通過，差異已可供審查](./moyai-workspace.jpg)

Moyai 是我們的雲端代理程式平台，同樣為 beta 版，開放設計合作夥伴使用。它在您擁有的基礎架構上執行代理程式，因此即使您闔上筆電，執行仍會繼續。您可以從 Slack 或瀏覽器啟動，Moyai 會留下草稿 pull request。它使用閘道模型、已核准的 MCP 工具，以及您團隊的技能。您也可以為每個機器人指派一項工作，因此我們的一位工程師同時執行 QA 機器人、開發者機器人與發佈機器人。請參閱 [Moyai 文件](https://docs.litellm.ai/docs/self_hosted_coding_agents/moyai)。

### 程式設計代理程式與 Decisions {#coding-agents-and-decisions}

**講者：**Mateo Wang，AI 工程師

在 Codex 中，`/model` 選擇器現在會列出您閘道的聊天模型，名稱來自您的提供者與我們的成本對照表。它需要 Codex CLI 0.161 或更新版本。在 Claude Code 中，身處多個團隊的開發者可以在 `/login` 選擇由哪個團隊付費。這項功能已隨 v1.109.0 出貨。

Decisions API 持續擴充：

- v1.109.0 新增 Nace Drex、Azure AI 上的 Microsoft-Decision-1、LM Studio、Ollama 與 Baseten 模型。
- v1.110.0 新增 Parallel AI 網路接地決策與 EmpirioLabs aplomb-1。
- v1.111.0 新增 Gemini Decision 1，每百萬個輸入 token 為 0.10 美元、Nace drex-max 與 Vercel AI Gateway。

### Rust {#rust}

**講者：**Nate Armstrong，Rust 首席工程師

10 月我們改變了計畫，針對最繁忙的路徑優先深入。`/v1/messages` 現在對 Anthropic、Azure、Bedrock 與 Vertex 全程以 Rust 執行。Rust 會檢查虛擬金鑰、團隊與預算、結算支出，並將記錄傳送到 S3、將指標傳送到 Prometheus。請求迴圈中沒有 Python 執行。設定 `LITELLM_RUST_FIRST=1` 即可開啟。這是一條精簡路徑，而非整個閘道，因此當 Rust 無法處理所有設定時，會將請求交回 Python。

| 50 rps 下的額外負擔 | Rust   | Python   |
| ------------------ | ------ | -------- |
| 中位數             | 0.9 ms | 79.3 ms  |
| p99                | 1.8 ms | 1,588 ms |
| CPU 核心           | 0.15   | 2.92     |

這些數字來自一個測試分支，[效能測試貼文](https://docs.litellm.ai/blog/better-benchmarks)有說明方法。今天出貨的快速路徑在較重的負載下量測約為 p50 6 毫秒、p99 8.5 毫秒。我們會很快縮小這個差距，接下來是聊天補全。進度公開於 [docs.litellm.ai/rust-migration](https://docs.litellm.ai/rust-migration)，並在[討論 #48869](https://github.com/BerriAI/litellm/discussions/48869)中每週更新。

## 開源 {#open-source}

Kenneth（[kenneth-berri](https://github.com/kenneth-berri)）是我們專職的開源工程師，因此當您的 pull request 需要審查時，請加上他。我們仍在招募安全人員，HackerOne 現在會分流我們的報告。Lens 與 Moyai 都接受設計合作夥伴，我們會再以表單跟進。

感謝您使用 LiteLLM。**LiteLLM 團隊**
