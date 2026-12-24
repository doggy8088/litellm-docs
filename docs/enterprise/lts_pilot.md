---
title: 長期支援 (LTS)
description: LiteLLM 每 12 週推出一條新的長期支援 (LTS) 版本線，並提供約 14 週的修補版本。目前的 LTS 版本線是 1.108。
---

# 長期支援 (LTS) {#long-term-support-lts}

LTS 版本線適合想停留在同一個版本並持續取得修復、而不必每週升級的部署。其修補版本著重於安全性修復、重大 LLM 翻譯修復與重大成本追蹤修復，包括支援選定的新模型與端點。

我們計畫每 12 週發佈一條新的 LTS 版本線。當新的版本線推出時，我們會再支援先前的版本線 2 週，讓您有時間升級。也就是說，每條版本線約有 14 週的支援期間。

目前的 LTS 版本線是 1.108，我們計畫支援它至 2027 年 2 月 10 日左右。下一條是 1.120，計畫於 2027 年 1 月 26 日左右推出。請參閱[公告](/blog/lts-official)。{/* keep-version-note */}

每週發行排程以及次要版本與修補版本的差異，請參閱[發行週期](../proxy/release_cycle.md)。

## 支援的版本 {#supported-versions}

LiteLLM 支援目前的 LTS 版本線、新版本線推出後先前 LTS 版本線的 2 週期間，以及最近四個穩定次要版本線。其他版本線不會取得更新。政策請參閱[版本支援](./version_support.md)。[發行說明](/release_notes)會列出目前的穩定版本與 rc 版本。

## 停留在最新的 LTS 修補版本 {#stay-on-the-latest-lts-patch}

浮動的 `lts` 映像標籤會追蹤最新 LTS 版本線上的最新修補版本。當新的 LTS 版本線推出時，該標籤會移至該版本線並停留在那裡，即使先前的版本線又取得另一個修補版本也一樣。若要在先前版本線仍受支援期間停留在該版本線，請固定該版本線的某個修補版本，並隨著新修補版本推出而更新該固定版本。在 v1.111.0 之前，`litellm-database` 與 `litellm-non_root` 映像帶有相同的標籤。

[LiteLLM v1.111.0](/release_notes/v1.111.0/v1-111-0) 已將這些變體整合到標準映像中，該映像預設以非 root 身分執行。對於該版本起的 LTS 版本，請使用標準映像的 `lts` 標籤。舊版變體的 `lts` 標籤可能仍指向較舊的版本。請參閱[依版本選擇非 root 映像](../proxy/docker_quick_start.md#non-root-docker-image)。

```bash
docker pull docker.litellm.ai/berriai/litellm:lts
```

若要控制升級時機，請改為固定某個版本，例如 `1.108.2` 或 `1.108.2-lts`。當該版本是最新 LTS 版本時，兩者指向與 `lts` 相同的映像。
