---
title: "LiteLLM v1.108.27 (LTS) 新增排程定價並修正 Vertex 批次錯誤"
description: "排程的目錄價格無須重新啟動即可套用，Codex 可在 Claude 路由上使用工具搜尋，失敗的 Vertex 批次會回報真正的錯誤。"
slug: "v1-108-27"
date: 2026-12-07T21:03:09
authors:
  - name: Krrish Dholakia
    title: CEO, LiteLLM
    url: https://www.linkedin.com/in/krish-d/
    image_url: https://pbs.twimg.com/profile_images/1298587542745358340/DZv3Oj-h_400x400.jpg
  - name: Ishaan Jaff
    title: CTO, LiteLLM
    url: https://www.linkedin.com/in/reffajnaahsi/
    image_url: https://pbs.twimg.com/profile_images/1613813310264340481/lz54oEiB_400x400.jpg
  - name: Yuneng Jiang
    title: Senior Full Stack Engineer, LiteLLM
    url: https://www.linkedin.com/in/yuneng-david-jiang-455676139/
    image_url: https://avatars.githubusercontent.com/u/171294688?v=4
hide_table_of_contents: false
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

:::tip

`v1.108.27` 是 1.108 LTS 系列的修補版本。`lts` 映像標籤永遠指向最新的 LTS 版本，因此拉取 `docker.litellm.ai/berriai/litellm:lts` 即可保持在最新的 LTS 修補版本。請參閱 [LTS 試行計畫](/docs/enterprise/lts_pilot)。

:::

## 部署此版本 {#deploy-this-version}

<Tabs>
<TabItem value="docker" label="Docker">

```bash
docker run \
-e LITELLM_MASTER_KEY=sk-<paste-a-long-random-key> \
-e DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<dbname> \
-e STORE_MODEL_IN_DB=True \
-p 4000:4000 \
docker.litellm.ai/berriai/litellm:1.108.27
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.27
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.108.27`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.27) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

`v1.108.27` 是接在 [`v1.108.26`](/release_notes/v1.108.26/v1-108-26) 之上的修補版本。它新增了兩個資料庫遷移，會在啟動時建立新的 `LiteLLM_BackgroundResponseSettlement` 與 `LiteLLM_BackgroundResponseCreator` 資料表。`v1.108.27` 標籤指向 [`c11928c`](https://github.com/BerriAI/litellm/commit/c11928cd790b4e925105adabad4c6ec446e6ce7d)。

### 變更內容 {#whats-changed}

- **Anthropic：**修正串流結構化輸出在以工具為基礎的 JSON 模式中，把看似數字的數值換成 `Infinity` 的問題 - [PR #56603](https://github.com/BerriAI/litellm/pull/56603)
- **Anthropic：**修正 LiteLLM 捨棄 `thinking` 但保留 `clear_thinking_20251015` 編輯時回傳 400 的問題 - [PR #56650](https://github.com/BerriAI/litellm/pull/56650)
- **AWS Bedrock：**修正 Qwen3 與新的 Mistral 模型在 Invoke 上回傳 400 `missing field messages` 的問題 - [PR #56667](https://github.com/BerriAI/litellm/pull/56667)
- **Vertex AI 與 Gemini：**新增 gemini-4-live 定價，並在 `/v1/realtime` 上把 `session.reasoning.effort` 傳給 Gemini Live - [PR #56601](https://github.com/BerriAI/litellm/pull/56601)
- **Vertex AI 與 Gemini：**修正失敗的 Vertex 批次回傳 `errors: null` 而非該工作錯誤的問題 - [PR #56593](https://github.com/BerriAI/litellm/pull/56593)
- **Vertex AI 與 Gemini：**修正整個 Vertex 批次因 BigQuery 無法載入的鍵或巢狀結構而失敗的問題，現在會在單一 400 中列出 - [PR #56598](https://github.com/BerriAI/litellm/pull/56598)
- **其他提供者：**新增 Fal RIFE EXR、Unlimited SVG 與 Kandinsky 放大價格，依 Fal 的結果單位只收費一次 - [PR #56684](https://github.com/BerriAI/litellm/pull/56684)
- **其他提供者：**新增 Runway Kling 4 備援價格（含 4K），用於 Runway 未提供成本估計時 - [PR #56871](https://github.com/BerriAI/litellm/pull/56871)
- **其他提供者：**修正 GitHub Copilot 每位使用者模型在 responses 模式中永遠回傳 400 的問題 - [PR #54093](https://github.com/BerriAI/litellm/pull/54093)
- **Responses API：**新增 Codex 用戶端在 Claude 路由上的 `tool_search`，以及在設定了 `supports_search_tool` 的 Gemini 路由上 - [PR #56591](https://github.com/BerriAI/litellm/pull/56591)
- **Responses API：**修正原生串流遭防護欄拒絕時，記錄失敗卻未記錄其支出的問題 - [PR #50286](https://github.com/BerriAI/litellm/pull/50286)
- **Responses API：**修正用戶端重新傳送歷史記錄時，網路搜尋回合之後的 Claude 後續請求回傳 400 的問題 - [PR #56651](https://github.com/BerriAI/litellm/pull/56651)
- **Messages API：**修正橋接模型上沒有有效角色的訊息回傳 500 `'role'` 的問題，現在會回傳 400 - [PR #56589](https://github.com/BerriAI/litellm/pull/56589)
- **Token 計數：**修正 `enable_pre_call_checks` 把有效的 Gemini 工具對話誤判為過長而拒絕的問題 - [PR #56507](https://github.com/BerriAI/litellm/pull/56507)
- **成本追蹤與定價：**新增排程定價，讓新的目錄費率在其生效時間套用，無須重新啟動 - [PR #56686](https://github.com/BerriAI/litellm/pull/56686)、[PR #56876](https://github.com/BerriAI/litellm/pull/56876)
- **成本追蹤與定價：**修正當呼叫由其他提供者的 API 提供服務時，具有自訂價格的部署支出為 $0 的問題 - [PR #56184](https://github.com/BerriAI/litellm/pull/56184)
- **金鑰、團隊與驗證：**修正金鑰或團隊成員預算耗盡時，阻擋模型探索以及金鑰與使用者資訊的問題 - [PR #49463](https://github.com/BerriAI/litellm/pull/49463)

每項變更皆已回移至 1.108 LTS 系列，連結如上。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.108.26...v1.108.27
