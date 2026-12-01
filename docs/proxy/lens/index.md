---
slug: /proxy/lens
title: LiteLLM Lens
description: 使用 LiteLLM Lens 追蹤代理程式執行並調查重複發生的失敗。
image: /img/lens/lens_hero_labeled.gif
---

# LiteLLM Lens {#litellm-lens}

:::info Beta
LiteLLM Lens 目前為 Beta 版。請與您的團隊一起試用，並告訴我們怎麼做能讓調查代理程式行為變得更容易。在正式環境中依賴 Lens 之前，請先閱讀我們的 [Beta 政策](../../development_stages.md#beta)。
:::

<p>
  <a className="button button--primary button--sm" href="https://forms.gle/3GC1Ner4vjthGWi18">搶先體驗</a>
</p>

![代理程式群從 LiteLLM 閘道流入每次執行的一筆追蹤，而 LiteLLM Lens 則將改進回饋回去。](/img/lens/lens_hero_labeled.gif)

一旦代理程式進入正式環境，您就無法手動檢視每一筆追蹤。

LiteLLM Lens 使用 AI 代理程式分析您的代理程式追蹤並找出重複出現的問題。您指定預期行為。Lens 會調查失敗、將相似問題分組，並將每個發現連結到原始追蹤。

使用 **Lens > Traces** 手動檢查個別執行。使用 **Lens > Findings** 檢閱重複發生的問題，並開啟調查記錄。

在設定之前，請開啟 Lens 右上角的 **Demo data**，以瀏覽範例追蹤、調查和連結的證據。將其關閉即可返回您的工作區。若要在設定任何內容之前先查看發現的欄位，請閱讀 API 參考文件中的[範例發現](./api.md#read-findings)。

## 開始使用 {#get-started}

Lens 獨立執行。請先啟動 Docker，然後在一個空資料夾中執行以下指令：

```sh
curl -fsSLO https://raw.githubusercontent.com/BerriAI/lens/main/deploy/lens/compose.yaml && docker compose up --wait && docker compose logs -n1 credentials
```

開啟 [http://localhost:4318/ui/](http://localhost:4318/ui/)，然後貼上該指令印出的設定權杖。您不需要 LiteLLM 閘道、Kubernetes 或模型提供者金鑰。[獨立快速入門](./deployment/local.md)涵蓋登入與第一筆追蹤。

如果您的團隊已經在執行 Lens，請[送出您的第一筆追蹤](./first-trace.md)。選擇您的框架、為代理程式命名，然後執行範例。

已經在執行 LiteLLM 閘道？[將 Lens 加入它](./deployment/litellm.md)。使用者以其 LiteLLM 登入登入，而您已在閘道中設定的使用者、團隊與權限會[沿用到 Lens](./rbac.md#gateway-permissions)，因此不需要重複設定。

對於團隊，請在[伺服器](./deployment/server.md)上部署 Lens，或部署到 [Kubernetes](./deployment/kubernetes.md)，或[將它加入您的 LiteLLM 儀表板](./deployment/litellm.md)。如果 Lens 已經在執行，請[將該部署連接到您的閘道](./deployment/litellm.md#1-get-the-lens-address)。每份指南的結尾都包含連線檢查與第一筆追蹤。

**查看您的 coding agent 工作階段：**請先啟動 Lens、產生追蹤金鑰，然後為 [Claude Code](./coding-agents.md#claude-code) 或 [Codex](./coding-agents.md#codex) 安裝 Lens 外掛程式。開啟 **Traces** 即可查看記錄的活動。

一旦有追蹤可用，就[執行調查](./investigations.md)或使用[API 參考文件](./api.md)。

使用[模型最佳化](./model-optimizations.md)，在即時流量或已儲存的資料集上比較模型。選擇 Live、Shadow 或 Offline，並檢查品質、成本、延遲與個別答案。

## Lens 如何運作 {#how-lens-works}

**1. 擷取您代理程式的追蹤**

將追蹤從您的代理程式傳送到 Lens。開啟一次執行，即可檢查其輸入、回應和工具呼叫，以及延遲與成本。

![Lens Traces 頁面，顯示支援代理程式的執行，包含輸入、持續時間、成本、發現與使用者意見回饋。](/img/lens/traces-list-demo.png)

**2. 找出您的代理程式不足之處**

執行調查以找出您所有追蹤中的問題。檢視發現，其中包含範例、建議的修正方式，以及每個問題在所分析追蹤中出現的頻率。

![Lens 發現，顯示重複的訂單查詢、建議轉交支援團隊，以及受影響追蹤的比例。](/img/lens/findings-demo.png)

**3. 將這些執行轉成測試案例**

將執行儲存到資料集中，並加入您預期的回應。匯出資料集，以測試對代理程式提示詞、工具或模型的變更。

![Lens 資料集，包含支援請求、記錄的回覆、預期回應，以及 Export JSONL 按鈕。](/img/lens/datasets-demo.png)

## 功能指南 {#feature-guides}

這些指南涵蓋設定、第一個有用的結果，以及沒有結果時要檢查的事項。螢幕截圖顯示 Lens UI 預覽中的示範資料。

| 任務 | 指南 |
| --- | --- |
| 檢查代理程式執行 | [追蹤與代理程式](./traces.md) |
| 檢閱重複發生的問題 | [發現](./findings.md)與[調查](./investigations.md) |
| 標記個別執行 | [警示](./alerts.md) |
| 了解任務用量與花費 | [任務設定檔](./profiles.md) |
| 儲存範例以供測試 | [資料集](./datasets.md) |
| 在代理程式變更中捕捉迴歸 | [評估](./evals.md) |
| 比較模型品質、成本與延遲 | [模型最佳化](./model-optimizations.md) |
| 將發現或警示傳送至頻道 | [Slack 通知](./slack.md) |
| 讓程式碼代理程式讀取 Lens | [MCP 連接器](./mcp.md) |
