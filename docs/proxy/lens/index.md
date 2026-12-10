---
slug: /proxy/lens
title: LiteLLM Lens
description: Lens 是 LiteLLM 的追蹤產品。在 Developer 檢視中檢查代理程式執行，並在 Internal 檢視中依團隊與工作類型追蹤 AI 支出。
image: /img/lens/company-usage-demo.png
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';
import {LensHero} from '@site/blog/litellm_lens_launch/LensHero';

# LiteLLM Lens {#litellm-lens}

:::info Beta
Lens 目前為 [Beta](../../development_stages.md#beta)。
:::

Lens 是您 LiteLLM 閘道的智慧層。[設定追蹤](./first-trace.md)，將代理程式執行與程式碼工作階段記錄為[追蹤](./traces.md)，包含其訊息、模型呼叫、工具呼叫、時間與成本。使用這些追蹤來檢查失敗、比較變更，並套用您學到的經驗。Lens 連接至 LiteLLM 後，會以您現有的權限顯示依使用者與團隊劃分的支出、將模型呼叫與閘道支出記錄配對，並讓管理員把在追蹤中發現的行為轉化為閘道防護欄。

<LensHero />

Lens 以兩種檢視呈現相同的追蹤。**Developer** 檢視是為建置代理程式的人而設。**Internal** 檢視是為需要瞭解公司如何使用 AI 及其成本的人而設。您可以隨時從頂部列[在兩者之間切換](#change-workspaces)。

<span id="feature-guides" />

## Developer 檢視 {#developer-view}

檢查代理程式做了什麼、儲存重要的執行，並對照它們測試變更。此檢視會在 **Traces** 開啟。[Developer 檢視指南](./agent-development.md)

<LensScreenshot src="/img/lens/evals-demo.png" alt="eval 執行顯示其判定、每個測試案例的結果，以及所選案例的已記錄對話。" maxWidth="min(94%, 960px)" />

**[傳送您的第一個 trace](./first-trace.md)。**開啟 **Agents > Connect agent**，選擇您的框架，然後執行您的代理程式一次。

**[檢查一次執行](./traces.md#inspect-a-run)。**在 **Thread** 中閱讀對話，然後開啟 **Steps**，查看每個模型與工具呼叫及其輸入、輸出與時間。

**[以訊號標記執行](./alerts.md)。**在 **Signals** 中，標記超過某個持續時間、模型呼叫失敗，或符合您所描述條件（例如提示注入）的執行。

**[管理與發佈提示詞](./prompt-management.md)。**將提示詞與模型設定一起版本管理、測試草稿，並在不重新部署應用程式的情況下發佈或回復。

**[以 eval 測試變更](./evals.md)。**將具代表性的執行儲存到[資料集](./datasets.md)、加入您預期的回應，然後在您變更提示、工具或模型後執行相同的案例。

**[比較模型](./model-optimizations.md)。**在變更代理程式的預設模型之前，先在其工作上比較答案品質、成本與延遲。

<span id="how-lens-works" />

## Internal 檢視 {#internal-view}

瞭解團隊如何使用 AI，以及經費用到哪裡。請從公司支出開始，深入其背後的工作，並開啟能說明它的工作階段。此檢視會在 **Overview** 開啟。[AI 用量與效率指南](./company-usage.md)

<LensScreenshot src="/img/lens/company-usage-demo.png" alt="公司儀表板顯示每日 AI 支出、依工作類型劃分的明細，以及各團隊的用量。" maxWidth="min(94%, 960px)" />

**[追蹤支出到工作](./company-usage.md)。**在 **Overview** 中，請選擇一個團隊或人員。請使用 **Work** 依費用比較活動，然後開啟一個類別以查看其追蹤。

**[探索洞察中的節省金額](./insights.md)。**查看一項變更可以節省多少，並檢查估算背後的工作階段。

**[將重複的工作流程變成技能](./potential-skills.md)。**查看人們在各工作階段中重複的步驟，並下載團隊可以重複使用的技能。

**[從訊號建立防護欄](./signal-to-guardrail.md)。**在已記錄的追蹤中找出一個行為、檢查相符項目，然後用同一個問題篩選閘道中的新請求。

若要在這裡查看您的第一個程式碼工作階段，請[連接程式碼代理程式](./coding-agents.md)、執行一項任務，然後開啟 **Traces**。

## 開始使用 {#get-started}

**[將 Lens 連接至您的閘道](./deployment/litellm.md)**，即可使用您現有的 LiteLLM 權限，查看依使用者與團隊劃分的支出。閘道管理員還能將追蹤訊號轉化為防護欄。

<span id="try-lens-locally" />

若要先以範例工作階段試用 Lens，請依照[獨立 Docker 快速入門](./deployment/local.md)操作，並開啟 **Demo data**。

## 切換檢視 {#change-workspaces}

在頂部列選取 **Developer** 或 **Internal**，無論是在獨立 Lens 中還是在閘道內。Lens 會在瀏覽器中記住您的選擇。範圍下拉選單會隨檢視而變：在 Developer 檢視中依代理程式篩選，在 Internal 檢視中依團隊或人員篩選。側邊欄中的文件連結會從 Developer 檢視開啟 [Developer 檢視指南](./agent-development.md)，從 Internal 檢視開啟 [AI 用量指南](./company-usage.md)。

## 背景分析 {#background-analysis}

兩種檢視都會讀取已記錄的追蹤，這不需要模型。工作類型、Potential Skills 與決策訊號來自分析模型。管理員可以選擇哪些分析可以進行模型呼叫：開啟 **Settings > Background analysis**，將 **Run analysis for** 設定為 **Company usage only**、**Agent development only** 或 **Both experiences**，然後選取 **Save changes**。此選擇適用於工作區中的每個人。

此設定也會決定每種檢視可以儲存什麼。設定為 **Company usage only** 時，Lens 會拒絕在 Developer 檢視中變更訊號、資料集、eval 與模型最佳化，並回覆 **Enable developer analysis in workspace Settings**。設定為 **Agent development only** 時，Lens 會停止在 Internal 檢視中分類工作、起草 Potential Skills 與評估決策訊號。若要使用兩種檢視，請選擇 **Both experiences**。

新安裝兩者皆未啟用。在 Internal 檢視中設定四個分析模型會開啟 **Company usage only**。已具備追蹤金鑰或訊號設定的已升級安裝，則會以 **Agent development only** 開始。
