---
slug: rust-messages-native-gateway
title: "/v1/messages 在 Rust 中端到端執行"
date: 2026-12-07T16:00:00
authors:
  - nate
description: "設定 LITELLM_RUST_FIRST=1 後，原生閘道以 Rust 服務 /v1/messages，每個請求的 CPU 用量約為 Python proxy 的二十五分之一，並將其他一切交給同一主機上的 Python。"
image: ./cover.png
keywords: [litellm rust, rust 閘道, anthropic messages, ai 閘道效能]
tags: [rust, rust-migration, ai-gateway, performance, engineering]
hide_table_of_contents: false
---

import TrafficMix from './TrafficMix';

10 月，我們[重新調整了 Rust 遷移的路線](/blog/rust-migration-rerouted)，先將 `/v1/messages` 放上快速路徑。該路徑現在已上線。設定 `LITELLM_RUST_FIRST=1`，原生閘道就會以 Rust 端到端回應 `/v1/messages`，每個請求的 CPU 用量約為 Python proxy 的二十五分之一。任何它尚無法處理的內容，都會原封不動地交給在同一主機上並行執行的 Python proxy。

<SinceVersion v="1.112.0" /> 原生閘道首次在 [v1.112.0 版本](/release_notes/v1.112.0/v1-112-0)中服務 `/v1/messages`。准入範圍將持續擴大，讓更多設定與路徑快如閃電。

{/* truncate */}

## 效能 {#performance}

![每請求 CPU 毫秒數的分組水平長條圖。單一請求：Python proxy 16.1 ms，Rust 閘道 0.70 ms，CPU 約少 23 倍。20 事件串流：Python 25.2 ms，Rust 0.80 ms，約少 31 倍。200 事件串流：Python 34.2 ms，Rust 1.15 ms，約少 30 倍。以 2 個核心對 mock 上游量測的程序樹總量。](./cpu-per-request.svg)

在新路徑上，我們看到 CPU 用量比 Python 程序少 20 到 30 倍。這段 CPU 時間轉化為閘道可服務的吞吐量大幅提升，同時延遲也大幅降低。一次傳送全部回應的請求，CPU 從 16.1 ms 降到 0.7 ms，較大的串流則從 34.2 ms 降到僅 1.15 ms。同樣地，我們看到中位數延遲約為 1.8 ms，相較之下 Python proxy 為 16 到 34 ms。

我們在效能上仍有更多改進空間。我們執行基準測試的實驗分支，每個請求的 CPU 用量約為目前 main 的一半，而其中大量工作集中在定價、記錄格式化與請求限制器上。這些運算集中在一處，且實驗分支上的行為相同，意味著隨著這條 Rust 優先路徑成熟，我們將持續改進其效能。

## 閘道如何與 Python 並行執行 {#how-the-gateway-runs-beside-python}

![一台主機或容器。由 LITELLM_RUST_FIRST=1 啟動的 supervisor 有兩個子程序：擁有公開連接埠的 Rust 閘道，以及位於私有 loopback 監聽器上的未變更 Python proxy。用戶端與 Rust 閘道通訊。獲准入的請求直接前往提供者 Anthropic、Azure AI、Bedrock 與 Vertex AI，並帶有回應標頭 x-litellm-gateway: rust。未獲准入的請求原封不動地轉送給 Python，Python 的回應透過 Rust 回傳，帶有 x-litellm-gateway: python; reason=body。Python 看得到真實的用戶端位址，訊號與結束狀態如同只有 Python 時一樣傳遞，如果閘道無法啟動，Python 會單獨服務公開連接埠。](./supervisor.svg)

設定 `LITELLM_RUST_FIRST=1` 會讓 LiteLLM 命令啟動一個小型 supervisor，由它啟動不同的子程序。如果您在 Python 設定中通常有 4 個 worker，這將啟動 1 個 Rust 程序與 3 個 Python worker。Rust 閘道取得公開連接埠，Python proxy 則照常啟動，但改為監聽 supervisor 開啟的私有 loopback socket。

這個結構的想法是，Rust 閘道查看每個進來的請求，並決定它是否有能力處理。如果 Rust 閘道能處理，它就處理並快速回傳回應。對於其他一切，包括 LiteLLM UI 與各種管理端點（以及尚未移植的翻譯端點），它將請求轉送給 Python，然後將回應 proxy 回來，讓最終使用者完全無感。Rust worker 透過通常會使用的同一組共享 Postgres 與 Redis，與其他 Python worker 通訊。

大多數 Python 程式碼不必知道或在意自己位於 Rust 閘道之後。受監督的 Python worker 只有兩個小差異：它監聽私有 socket，以及它還原用戶端位址，彷彿 Rust 閘道不存在。這讓 IP 允許清單與受信任 proxy 的運作方式，與用戶端直接連接時完全相同。

## 轉送請求的成本 {#what-a-forwarded-request-costs}

快速路徑只有在慢速路徑沒有變慢太多時才有意義。轉送的請求現在會多一跳 loopback，從 Rust 閘道到它旁邊的 Python worker，在我們的量測中，這項額外成本幾乎完全可以忽略，約為 100µs。開啟 `LITELLM_RUST_FIRST=1` 永遠不應讓留在 Python 上的流量變得更糟。

不過，您看到的整體加速取決於您的流量中有多少由 Rust 服務。拖動滑桿以符合您的流量組合：

<TrafficMix />

即使只是部分組合，也能讓中位數大幅移動，因為一旦超過一半的流量位於快速路徑，中位數請求就在快速路徑上。尾端會留在 Python 所在之處，直到備援的比例變小，這正是擴大准入範圍與讓快速路徑更快同等重要的原因。

## 由 Rust 服務需要什麼條件 {#what-it-takes-to-be-served-by-rust}

![三道關卡由上而下執行，最便宜的先執行。Head 檢查路由是否為 POST /v1/messages、Rust 遵循的設定，以及請求標頭，不做驗證也不讀取本文；它可以以 settings、route 或 headers 為理由轉送。Caller 在驗證後執行，准入 master key、唯一限制為 rpm、tpm、tpd、parallel requests 與 per-model limits 的虛擬金鑰，以及帶有團隊或使用者的 JWT 呼叫者；持有團隊、擁有者、組織或專案的金鑰前往 Python，理由為 credential 或 headers。Body and model 在讀取本文後執行，檢查 Rust 讀取的本文欄位，以及模型群組與它可備援至的每個群組是否使用 Anthropic、Azure AI、Bedrock、Bedrock Mantle 或 Vertex AI，理由為 body 或 model。通過全部三道的請求由 Rust 服務。較早關卡送往 Python 的請求，永遠不會執行較晚的關卡。](./admission-stages.svg)

准入是 Rust 優先閘道中的一個步驟，決定 Rust 是否能完美地回應請求。它的設計是盡可能經常地盡可能便宜。它先檢查端點是否為 Rust 甚至有能力服務的端點，然後檢查虛擬金鑰 JWT 呼叫者的限制、授權等各種細節。最後，它檢查該請求即使在備援之後，也只能抵達受支援的提供者。

今天，閘道服務 master key、唯一限制為 rpm、tpm、tpd、parallel request 與 per-model limits 的虛擬金鑰，以及屬於某個團隊或指名某位使用者的 JWT 呼叫者。模型群組，以及它可備援至的每個群組，都必須位於 Anthropic、Azure AI、Bedrock、Bedrock Mantle 或 Vertex AI 上。如果群組中有一個部署是 Rust 不服務的項目，整個群組就前往 Python，因為路由器只在准入之後才挑選部署。

| | 今天由 Rust 服務 | 目前轉送給 Python |
|---|---|---|
| 路由 | `POST /v1/messages` | 其他所有路由 |
| 呼叫者 | Master key、具有速率限制的虛擬金鑰、JWT 團隊與使用者呼叫者 | 持有團隊、擁有者、組織或專案的金鑰；團隊標頭 |
| 模型 | Anthropic、Azure AI、Bedrock、Bedrock Mantle、Vertex AI，包括備援 | 任何在其他提供者上有部署的群組 |
| 設定與本文 | 閘道遵循的設定與本文欄位 | 尚未移植的設定，例如 hooks；頂層 `cache_control`；代管工具 |

不支援的功能會備援至 Python，我們持續擴大閘道自行服務的功能集合。

## 功能如何跨越過來 {#how-a-feature-crosses-over}

為了讓功能跨越過來，我們需要確保 Rust 閘道能在那裡完美地服務每一種排列組合。目前，有些功能的範圍僅限於支援我們在 V1 messages 中選取的提供者所需的部分。例如，Rust 中進行成本計算的程度，僅限於對 message 請求定價產生作用的因素。透過這種做法，您也可以在代理程式位於此處時，藉由做得更少而受益。當我們引入其他端點時，我們也必須確保成本計算能支援它們。

我們試著依需求排定要移植哪些功能的優先順序。如果您有一個我們不支援、且阻礙您使用 Rust first 的設定選項，請與我們聯繫，我們很樂意考慮您的意見，以規劃我們前進的道路。

## 後續發展 {#whats-next}

在接下來的 2 個月，重點將放在充實 Rust-first 模式中對 V1 messages 的支援，確保 System 1 中的決策完全在 Rust 中處理，並為 Rust 閘道擴展圍繞設定、回呼、記錄、可觀測性等更多支援性的 LiteLLM 功能。

進度公開於 [docs.litellm.ai/rust-migration](https://docs.litellm.ai/rust-migration)，每週更新在 [discussion #48869](https://github.com/BerriAI/litellm/discussions/48869)。
