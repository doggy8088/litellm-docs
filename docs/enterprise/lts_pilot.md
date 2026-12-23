---
title: LTS 試行計畫
description: LiteLLM 正在試行一條長期支援 (LTS) 版本線至 2026 年 12 月 31 日，自 1.108 開始。
---

# LTS 試行計畫 {#lts-pilot}

自 2026 年 11 月 2 日該週起，LiteLLM 正在試行一條為期一個月的長期支援 (LTS) 版本線。第一條 LTS 版本線是 1.108。{/* keep-version-note */}

**更新（2026 年 11 月 30 日）：** LTS 試行計畫延長至年底，至 2026 年 12 月 31 日為止。

**更新（2026 年 12 月 22 日）：** LTS 現在正式上路。我們計畫支援 1.108 至 2027 年 2 月中旬左右。我們預計在 2027 年 1 月下旬選定下一條 LTS 版本線，之後會確認 1.108 的結束日期。請參閱[公告](/blog/lts-official)。

LTS 版本線適合想停留在同一個版本並持續取得修復、而不必每週升級的部署。它會取得包含 LLM 翻譯修復、成本追蹤修復與新端點的修補版本。

每週發行排程以及次要版本與修補版本的差異，請參閱[發行週期](../proxy/release_cycle.md)。

## 支援的版本 {#supported-versions}

LiteLLM 支援 LTS 版本線與最近四個穩定次要版本線。其他版本線不會取得更新。政策請參閱[版本支援](./version_support.md)。[發行說明](/release_notes)會列出目前的穩定版本與 rc 版本。

## 停留在最新的 LTS 修補版本 {#stay-on-the-latest-lts-patch}

`lts` 映像標籤永遠指向最新的 LTS 版本，並隨每個 LTS 修補版本移動。當新的 LTS 版本線推出時，`lts` 標籤會移至該版本線並停留在那裡，即使先前的版本線又取得另一個修補版本也一樣。在 v1.111.0 之前，`litellm-database` 與 `litellm-non_root` 映像帶有相同的標籤。

[LiteLLM v1.111.0](/release_notes/v1.111.0/v1-111-0) 已將這些變體整合到標準映像中，該映像預設以非 root 身分執行。對於該版本起的 LTS 版本，請使用標準映像的 `lts` 標籤。舊版變體的 `lts` 標籤可能仍指向較舊的版本。請參閱[依版本選擇非 root 映像](../proxy/docker_quick_start.md#non-root-docker-image)。

```bash
docker pull docker.litellm.ai/berriai/litellm:lts
```

若要控制升級時機，請改為固定某個版本，例如 `1.108.2` 或 `1.108.2-lts`。當該版本是最新 LTS 版本時，兩者指向與 `lts` 相同的映像。
