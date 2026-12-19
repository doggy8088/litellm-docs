---
title: Claude Code Compatibility
sidebar_label: Claude Code 相容性
---

import ClaudeCodeCompatibilityTable from '@site/src/components/ClaudeCodeCompatibilityTable';

# Claude Code × LiteLLM 相容性矩陣 {#claude-code--litellm-compatibility-matrix}

此矩陣每日由排程的 Devin 工作階段重新產生，該工作階段會透過 LiteLLM proxy，以最新的最終版 LiteLLM 發行版本（最新的裸 `vX.Y.Z` 標籤）執行 [Claude Code CLI](https://docs.anthropic.com/en/docs/claude-code)。Claude 模型在 Anthropic、Bedrock、Vertex AI 與 Azure Foundry 上測試；GPT 模型在 OpenAI、Azure OpenAI 與 Bedrock Mantle 上測試。每個儲存格會執行該提供者提供的每個模型層級，只有全部通過時才會顯示為綠色。

<ClaudeCodeCompatibilityTable />

## 圖例 {#legend}

| 符號 | 意義 |
| --- | --- |
| ✅ | 此 `(feature, provider)` 儲存格測試的每個模型層級全部通過。 |
| ❌ | 至少有一個模型層級失敗。上游錯誤列於表格下方。 |
| — | 此組合沒有執行測試。 |
| n/a | 不適用（例如提供者未公開此功能）。原因列於表格下方。 |

## 來源 {#source}

矩陣 JSON 位於
[`src/data/compatibility-matrix.json`](https://github.com/BerriAI/litellm-docs/blob/main/src/data/compatibility-matrix.json)。
測試與建置該 JSON 的腳本位於主倉庫的
[`tests/e2e/claude_code/`](https://github.com/BerriAI/litellm/tree/main/tests/e2e/claude_code)。
