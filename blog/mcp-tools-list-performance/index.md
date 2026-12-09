---
slug: mcp-tools-list-performance
title: "LiteLLM 降低 MCP 工具探索延遲"
date: 2026-12-09T01:00:00
authors:
  - ishaan
  - shrey
image: ./latency.png
image_alt: "Before-and-after line chart of median MCP tools/list latency across eight configurations, including 876.4 ms before and 341.6 ms after at 10 servers with 50 tools each"
description: "LiteLLM 將 AI Gateway 工具探索延遲在 500 個工具時從 876 ms 降至 342 ms。請參閱 MCP 基準測試，以及哪些權限檢查仍保持最新。"
tags: [mcp, performance, engineering, ai-gateway]
hide_table_of_contents: true
---

*最後更新：2026 年 12 月*

MCP 用戶端可以在第一次呼叫工具之前呼叫 `tools/list`。在 10 個上游伺服器、每個伺服器 50 個工具的情況下，LiteLLM 以 **p50 342 ms 回傳該目錄，低於先前的 876 ms**。在我們的本機基準測試中，這是**端到端延遲降低 61%**。兩次執行中上游都花了約 176 ms；量測到的閘道額外負擔從 **701 ms 降至 166 ms**，減少 76%。

[PR #56880](https://github.com/BerriAI/litellm/pull/56880) 已在 LiteLLM main 上，預計隨即將推出的 **v1.114.0** 版本發佈。不需要新的設定。

{/* truncate */}

## 我們在 AI Gateway 中量測了什麼 {#what-we-measured-in-the-ai-gateway}

![前後對照線條顯示八種情況的中位數閘道額外負擔全都下降。在 10 個伺服器、每個 50 個工具時，額外負擔從 700.8 ms 降至 165.9 ms。](./overhead.png)

八種情況的中位數延遲全都下降。絕對降幅最大的是 20 個伺服器、每個 20 個工具：中位數從 1,062.9 ms 降至 447.0 ms。尾端並非處處改善：在 5 個伺服器、每個 10 個工具時，本次執行的 p99 從 347.3 ms 升至 400.0 ms。

| 伺服器 × 每個伺服器的工具數 | Proxy p50 之前 → 之後（ms） | 閘道額外負擔之前 → 之後（ms） | Proxy p99 之前 → 之後（ms） |
| --- | ---: | ---: | ---: |
| 1 × 10 | 204.0 → 196.0 | 40.0 → 32.0 | 253.6 → 216.3 |
| 1 × 50 | 228.8 → 205.8 | 64.0 → 40.9 | 333.2 → 314.1 |
| 5 × 10 | 276.1 → 237.0 | 109.2 → 70.1 | 347.3 → 400.0 |
| 5 × 20 | 310.7 → 240.1 | 143.8 → 72.8 | 400.4 → 385.1 |
| 5 × 50 | 439.8 → 251.7 | 271.8 → 82.8 | 537.3 → 288.2 |
| 10 × 10 | 407.1 → 293.4 | 238.0 → 124.0 | 538.3 → 401.0 |
| 10 × 50 | 876.4 → 341.6 | 700.8 → 165.9 | 1,230.1 → 430.3 |
| 20 × 20 | 1,062.9 → 447.0 | 882.6 → 267.8 | 1,384.4 → 634.5 |

## 列出工具的時間花在哪裡 {#where-the-listing-spent-its-time}

閘道原本就會同時從多個 MCP 伺服器擷取目錄。但在組裝回應時，即使沒有任何防護欄適用，它仍會為每個可掃描的工具建立防護欄 payload 並執行掃描路徑。它也會在註冊每個工具支援的拼法時，重建已註冊伺服器的前綴對應。伺服器回傳的工具越多，這兩項成本就越高。

准入（admission）讀取又增加了另一項成本。該 PR 較早的效能剖析發現，在 5 個伺服器時，每次列出約有 30 次權限 SELECT，包括重複讀取相同狀態。該查詢次數來自 PR 的效能剖析，而非上面的延遲掃描。

## 列出路徑有什麼改變 {#what-changed-in-the-list-path}

LiteLLM 現在會先檢查是否需要描述掃描，才進入逐工具路徑。當沒有防護欄適用時，它會跳過那項工作。閘道也會在每個工具註冊批次中只建立一次前綴對應，並在每種拼法中重複使用，仍優先比對最長的有效伺服器前綴。

列出作業在准入期間共用團隊、物件權限與使用者權限的讀取。上游結果一到，閘道就會繞過該快照，在回傳工具之前重新檢查權利。如果某個權限在慢速伺服器仍在回應時發生變更，這一點就很重要。閘道也仍會等待列出成功記錄處理常式，與修補之前相同。

## 基準測試方法 {#benchmark-methodology}

我們在同一台八 vCPU 的 Intel Xeon Linux VM 上，先後執行 `84d432dd43b`（合併的第一個父提交）與 `15afa2aaeac`（合併提交）。每個修訂版都執行一個 Uvicorn worker，對上相同的 PostgreSQL 14 與 Redis 8.12 執行個體。每種情況只註冊自己的伺服器，使用團隊範圍的虛擬金鑰與資料庫支援的物件權限授權，且未設定防護欄。

每個本機 Streamable HTTP 上游在回傳工具清單前等待 120 ms。每種情況我們都對閘道初始化一個用戶端工作階段，執行 10 次暖身，然後計時 100 次循序的 `tools/list` 請求，並驗證每次都回傳預期數量的工具。我們也透過暖連線，將相同的呼叫平行直接傳送給所有上游。閘道額外負擔是同一情況與修訂版的 proxy p50 減去直接 p50。以 100 次請求而言，回報的 p99 對少數慢樣本很敏感；本次執行量測的是暖的循序延遲，而非並行吞吐量。

## 重點摘要 {#key-takeaways}

- 在 10 個伺服器與 500 個工具時，中位數列出延遲下降 61%，量測到的閘道額外負擔下降 76%。
- AI Gateway 跳過未使用的防護欄工作，並重複使用請求本機的准入讀取與批次本機的前綴資料。
- 擷取後的最新權限檢查與等待中的成功記錄，仍留在列出路徑中。

## 常見問題 {#frequently-asked-questions}

### 這會關閉 MCP 工具描述的防護欄嗎？ {#does-this-turn-off-guardrails-for-mcp-tool-descriptions}

不會。當閘道判定不需要掃描時，快速路徑會跳過掃描。基準測試沒有設定防護欄，因此它並未估計啟用防護欄的目錄能獲得多少改善。

### 更快的列出會快取誰能存取工具嗎？ {#does-a-faster-listing-cache-who-can-access-tools}

最佳化只在一次列出的准入階段內共用讀取。閘道在擷取上游目錄之後、將工具回傳給用戶端之前，會重新檢查存取權。

### LiteLLM OSS 有提供這項功能嗎？ {#is-this-available-in-litellm-oss}

有。修復已在 main 上的開放原始碼 MCP Gateway 中，預計隨 LiteLLM v1.114.0 發佈。[LiteLLM Enterprise](https://litellm.ai/enterprise) 為生產部署提供額外的控制與支援。

## 結論 {#conclusion}

當工具目錄成長時，重複的閘道工作可能比上游列出呼叫本身還耗費成本。移除那項工作能讓探索更快，同時保留讓 AI Gateway 在生產環境可靠運作的檢查。若需要部署支援與額外的存取控制，請參閱 [LiteLLM Enterprise](https://litellm.ai/enterprise)。

## 推薦閱讀 {#recommended-reading}

[MCP Gateway 概覽](/docs/mcp)、[授予 MCP 伺服器存取權](/docs/mcp_grant_access)，以及[套用 MCP 防護欄](/docs/mcp_guardrail)。

[查看 LiteLLM 的職缺](https://jobs.ashbyhq.com/litellm)。
