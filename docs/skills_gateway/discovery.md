---
title: 在 Codex 與 Claude Code 中安裝公開技能
sidebar_label: 公開探索索引
description: 啟用公開 Agent Skills 探索索引、檢查它公開哪些套件，並在 Codex 與 Claude Code 中安裝技能。
---

# 在 Codex 與 Claude Code 中安裝公開技能 {#install-public-skills-in-codex-and-claude-code}

<SinceVersion v="1.102.0" />

使用公開 Agent Skills 探索索引，在 Codex 與 Claude Code 中安裝技能。若是私人技能，請[使用授權金鑰下載 ZIP](./api.md#browse-and-download)，或[使用 Claude Code 市集](./claude_code.md#use-private-skills)。

## 選擇要公開的技能 {#choose-which-skills-to-expose}

<SinceVersion v="1.110.0" /> Skills Hub 會提供透過 `/skill-hub/skills/upload` 或 `/skill-hub/skills/import` 建立的公開套件。既有的受管理 Claude 上傳在有效時可以使用 Skills Hub 下載 API，但不會自動出現在此索引中。

索引也會保留透過 [`/v1/skills`](../skills.md) 上傳到代理伺服器自身存放區、且 `custom_llm_provider=litellm_proxy` 的技能。該相容於提供者的 API 及其儲存空間與 Hub API 仍是分開的。合併後的索引最多包含 1,000 個技能，其中託管存放區的項目保留優先順序。名稱衝突時會取得唯一的安裝別名，而原始 `SKILL.md` 保持不變。

:::warning 公開存取

索引預設為關閉。啟用索引後，任何能連到代理伺服器的人都能從託管的 `/v1/skills` 存放區下載可安裝的技能。

Skills Hub 套件只有在公開，且 `general_settings.claude_code_marketplace_auth_required` 關閉時才會出現。市集驗證不會限制託管存放區。

:::

## 啟用索引 {#enable-the-index}

將此設定加入閘道設定，並重新啟動代理伺服器。

```yaml title="config.yaml"
litellm_settings:
  public_skills_index: true
```

將 `https://your-proxy` 換成您的閘道 URL。檢查索引是否列出您打算分享的技能。

```bash
curl --fail-with-body https://your-proxy/.well-known/agent-skills/index.json
```

索引位於 `GET /.well-known/agent-skills/index.json`，並以 `/.well-known/skills/index.json` 作為別名。託管存放區封存檔保留 `GET /v1/skills/{skill_id}/archive`。Hub 項目使用 `GET /skill-hub/skills/{name}/archive`。當 `public_skills_index` 關閉時，兩個索引路由與託管存放區封存檔路由都會回傳 `404`。

## 在 Codex 與 Claude Code 中安裝 {#install-in-codex-and-claude-code}

請使用 Node.js 22.20.0 或更新版本。在專案目錄中，執行 [skills CLI](https://www.npmjs.com/package/skills/v/1.7.6) 列出可用的技能。

```bash
npx --yes skills@1.7.6 add https://your-proxy --list
```

將 `pdf-summarizer` 換成清單中的名稱。下一道指令會將該套件複製到專案中，供兩個代理程式使用。

```bash
npx --yes skills@1.7.6 add https://your-proxy \
  --skill pdf-summarizer --agent codex claude-code --copy --yes
```

[已釘選版本 CLI 的 well-known 提供者](https://github.com/vercel-labs/skills/blob/7a5e920bead4b1039a6d6df5d7e1163b7b09423a/src/providers/wellknown.ts) 在擷取索引或封存檔 URL 時不會送出 LiteLLM 驗證標頭。因此，此安裝流程需要能以匿名方式存取所選套件。
