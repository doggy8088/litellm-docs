---
title: 從您的流量建立自動路由器
sidebar_label: 建立自動路由器
description: 使用 Lens 工作階段中的工作類型，建立一個 LiteLLM 模型，為每一則新的使用者訊息進行路由。
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# 從您的流量建立自動路由器 {#build-an-autorouter-from-your-traffic}

{/* keep-version-note: This workflow is available in Lens 0.13.0, which ships independently of the gateway. */}

如果一個團隊同時用 Claude Opus 做摘要與程式碼審查，Lens 可以建議摘要改用 Haiku，審查則繼續使用 Opus。您會得到一個團隊可用於這兩項任務的模型名稱。

## 建立路由器 {#create-the-router}

1. 從您的 [LiteLLM 閘道](./deployment/litellm.md)開啟 **Lens**。在 **Executive** 檢視中，開啟 **Work** 並選取 **Work type**。選擇您要使用的團隊與日期範圍。
2. 選取 **Export as Autorouter**。當您的選取範圍包含帶有難度評級的工作階段時，這個按鈕就會出現。如果 **Work** 已鎖定，請先[設定分析模型](./work.md#choose-work-categories)。
3. 檢視 **Router name** 與 **Model family**。Lens 會依每種工作類型的平均難度，建議一個模型。您可以把任何一列改成您的閘道所提供的其他模型。**Expected savings** 會比較所選工作階段的實際成本，與使用建議模型時的預估成本。
4. 若要讓該團隊的金鑰能呼叫這個路由器，請為該團隊保持選取 **Add this model to team**。在具備新增模型權限的情況下，選取 **Create autorouter**。Lens 會確認 **Autorouter created**。在 **Demo data** 中，您可以試做相同步驟，而不會建立閘道模型。

<LensScreenshot src="/img/lens/work-autorouter-demo.png" alt="Engineering 團隊的匯出對話框將程式碼審查對應到 Claude Opus，將摘要對應到 Claude Haiku。每一列都有一個模型選取器。" caption="Engineering 團隊的示範流量。" maxWidth="min(96%, 810px)" />

## Lens 如何評定難度 {#how-lens-rates-difficulty}

當 Lens 為 [Work 細分](./work.md)分析一個工作階段時，**Decision model** 會在同一次呼叫中回答兩個關於該工作階段的問題：哪種工作類型適合這個工作階段，以及這項工作對 AI 模型而言有多難做對。該模型評定的是工作本身最困難的部分，而不是工作階段執行了多久、呼叫了多少工具，或進行得有多順利。它使用以下五級量表。

| 評級 | 等級 | 意義 |
| --- | --- | --- |
| 1 | 微不足道 | 任何小型模型都能做對，例如查詢、重新格式化、擷取，或一個機械式步驟。 |
| 2 | 簡單 | 小型模型通常能做對。一項範圍明確、規格清楚且做法例行的工作。 |
| 3 | 中等 | 需要能力足夠的通用模型。多個相互依存的步驟或來源，做法已知，需要一些判斷。 |
| 4 | 困難 | 需要強大的模型。開放式的診斷、設計或分析，做法必須自行推敲，較弱的模型會出錯。 |
| 5 | 非常困難 | 只有最強的推理模型能可靠地完成。橫跨許多檔案、系統或來源的新穎推理，並帶有細微的正確性限制。 |

評級是依機率加權的等級，因此模型在中等與困難之間各占一半的工作階段，評級為 3.5。對於每種工作類型，匯出對話框會將所選工作階段的平均評級顯示為 **Avg difficulty**，而該平均值會從所選 **Model family** 中挑選四個模型之一。

| 平均難度 | 層級 | Anthropic | OpenAI | Gemini |
| --- | --- | --- | --- | --- |
| 低於 2 | 低 | `claude-haiku-latest` | `gpt-luna-latest` | `gemini-flash-lite-latest` |
| 2 至低於 3 | 中 | `claude-sonnet-latest` | `gpt-terra-latest` | `gemini-flash-latest` |
| 3 至低於 4 | 高 | `claude-opus-latest` | `gpt-sol-latest` | `gemini-pro-latest` |
| 4 以上 | 非常高 | `claude-fable-latest` | `gpt-astra-latest` | `gemini-pro-latest` |

這些是 LiteLLM 的 `latest` 別名，因此閘道會將每個別名解析為該系列最新的模型。讓每個層級都留在同一個系列，意味著一段對話很少更換模型。如果您的閘道未提供某個層級的模型，請自行為該列挑選一個。備援模型用於所列工作類型之外的請求，其層級取決於所有列依工作階段加權的平均難度。

路由器本身不會在請求時評定難度。它只會將每一則新的使用者訊息分類到其中一種工作類型，因此 Lens 在過去工作階段中量測到的難度，會決定該訊息的去向。

## 使用路由器 {#use-the-router}

將您現有閘道請求中的 `model` 設定為 **Router name**，例如 `lens-engineering`。路由器會依工作類型分類每一則新的使用者訊息，並將其送往對應的模型。所列工作類型之外的請求會使用備援模型。

若要在 LiteLLM 儀表板中檢查一個提示詞的路由，請開啟 **Models + Endpoints > Auto Router**，選取該路由器，然後使用 **Test Routing**。[Auto Router 設定](/docs/auto_router/setup)
