---
title: 從 Claude Code 市集安裝技能
sidebar_label: Claude Code 市集
description: 將 LiteLLM 市集加入 Claude Code、安裝公開與私人技能，並維護既有的外部來源註冊。
---

# 從 Claude Code 市集安裝技能 {#install-skills-from-the-claude-code-marketplace}

<SinceVersion v="1.83.3" />

將 LiteLLM 市集加入 Claude Code，即可安裝您的團隊在 [Skills Hub](../skills_gateway.md) 中發佈的技能。市集名稱為 `litellm`。

## 開始之前 {#before-you-begin}

將 `https://your-proxy` 換成您的閘道 URL，並將 `grill-me` 換成已發佈的技能。若要先加入技能，請[在儀表板中上傳 ZIP](./dashboard.md#upload-a-skill)，或[使用 Skills Hub API](./api.md#upload-or-import)。

## 安裝技能 {#quick-start}

在 **AI Hub > Skill Hub** 中瀏覽公開技能，或使用 `GET /public/skill_hub`。公開目錄也位於 `/ui/model_hub` 的 **Skill Hub** 之下。

在 Claude Code 中執行一次此指令以加入市集。

```
/plugin marketplace add https://your-proxy/claude-code/marketplace.json
```

依名稱安裝技能。

```
/plugin install grill-me@litellm
```

從 shell 中，使用 `claude plugin marketplace add https://your-proxy/claude-code/marketplace.json` 與 `claude plugin install grill-me@litellm`。

## 使用私人技能 {#use-private-skills}

請管理員[授予存取權](./access.md)給您的金鑰或團隊。在私人 Claude Code 工作階段中，將 `<LITELLM_API_KEY>` 換成該金鑰。請勿將此 URL 放入共用設定與記錄中。

```text
/plugin marketplace add "https://your-proxy/claude-code/marketplace.json?key=<LITELLM_API_KEY>"
```

市集會列出公開技能，以及該金鑰可用的私人技能。舊版清單與詳情端點使用相同的存取規則。

## 在設定中設定市集 {#configure-the-marketplace-in-settings}

若要透過 `~/.claude/settings.json` 散佈市集，請設定 `extraKnownMarketplaces`。Claude Code 要求 `source` 為物件，並會忽略扁平的 `"source": "url"` 項目。

```json title="~/.claude/settings.json"
{
  "extraKnownMarketplaces": {
    "litellm": {
      "source": {
        "source": "url",
        "url": "https://your-proxy/claude-code/marketplace.json"
      }
    }
  }
}
```

## 註冊外部來源 {#register-an-external-source}

對於使用 `/claude-code/plugins` 的既有整合，請將 `LITELLM_MASTER_KEY` 設定為代理伺服器管理員金鑰。此範例註冊一個 Git 子目錄，由 Claude Code 在開發者的電腦上擷取。

```bash
curl -X POST https://your-proxy/claude-code/plugins \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "grill-me",
    "source": {
      "source": "git-subdir",
      "url": "https://github.com/mattpocock/skills",
      "path": "skills/productivity/grill-me"
    },
    "description": "Interview skill for relentless questioning",
    "domain": "Productivity",
    "namespace": "interviews"
  }'
```

新註冊為公開。如果名稱已存在，`POST` 會回傳 `409`。使用 `PUT /claude-code/plugins/{name}` 更新註冊。

在 **AI Hub > Skill Hub** 中，選取 **Select Skills to Make Public** 以變更可見性。您也可以呼叫 `/disable` 取消發佈技能，或呼叫 `/enable` 再次發佈。

```bash
curl -X POST https://your-proxy/claude-code/plugins/grill-me/disable \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

## 技能欄位 {#skill-fields}

註冊外部來源時使用這些欄位。

| 欄位 | 說明 |
|-------|-------------|
| `name` | 唯一的 kebab-case 識別字（`^[a-z0-9-]+$`），用於 `/plugin install <name>@litellm`。在建立時設定，之後固定 |
| `source` | Claude Code 擷取技能的來源。請見[來源格式](#source-formats) |
| `description` | 在 hub 中顯示的簡短說明 |
| `domain` | Skill Hub 中的頂層分組（例如 `Engineering`、`Productivity`） |
| `namespace` | 網域內的子分組（例如 `quality`、`meetings`） |
| `category` | 在市集中顯示的類別 |
| `keywords` | 用於搜尋與篩選的標籤 |
| `version` | 語意化版本。建立時預設為 `1.0.0` |
| `installation_preference` | <SinceVersion v="1.107.0" /> 選用的 `available`、`auto_install` 或 `required`，以 `installationPreference` 提供給 [Claude Desktop 自動安裝](../tutorials/claude_code_plugin_marketplace.md#auto-install-plugins-in-claude-desktop)。需要 `archive` 來源，而 `auto_install` 與 `required` 還需要其 `sha256`。Claude Desktop 將個別外掛的 `required` 視同 `auto_install`，因此使用者仍可移除它 |
| `author` | `{"name": "...", "email": "..."}` |
| `homepage` | 首頁 URL |

## 來源格式 {#source-formats}

選擇 Claude Code 能從開發者的電腦連到的來源。

| `source.source` | 必填欄位 | 範例 |
|-----------------|-----------------|---------|
| `github` | `repo` | `{"source": "github", "repo": "org/repo"}` |
| `url` | `url` | `{"source": "url", "url": "https://gitlab.com/org/repo.git"}` |
| `git-subdir` | `url`、`path` | `{"source": "git-subdir", "url": "https://github.com/org/repo.git", "path": "skills/my-skill"}` |
| `archive` | `url`（HTTPS）、選用的 `sha256` | `{"source": "archive", "url": "https://bucket.s3.amazonaws.com/my-skill.zip", "sha256": "<64 hex chars>"}` |

`git-subdir` 路徑必須是由字母、數字、點、連字號與底線組成的相對斜線分隔區段。`archive` URL 必須使用 HTTPS，而 `sha256` 若有提供，必須是 64 個字元的十六進位摘要。Claude Code 會在開發者的機器上下載這些來源，因此私人儲存庫與封存檔需要在該處提供認證。

## 舊版 API 參考 {#api-reference}

新整合請使用 [Skills Hub API](./api.md)。在這些舊版端點中，將 `{name}` 換成技能名稱。

| 端點 | 驗證 | 說明 |
|----------|------|-------------|
| `POST /claude-code/plugins` | 代理伺服器管理員 | 建立技能（名稱已存在時為 `409`） |
| `GET /claude-code/plugins` | 任何金鑰 | 列出呼叫者可見的技能。`?enabled_only=true` 只回傳公開技能 |
| `GET /claude-code/plugins/{name}` | 任何金鑰 | 取得一個技能（若已停用且未授予呼叫者，則為 `403`） |
| `PUT /claude-code/plugins/{name}` | 代理伺服器管理員 | 取代技能。省略的描述欄位會重設為預設值，`installation_preference` 會清除。省略 `version` 表示要求遞增修補版本 |
| `POST /claude-code/plugins/{name}/enable` | 代理伺服器管理員 | 發佈技能 |
| `POST /claude-code/plugins/{name}/disable` | 代理伺服器管理員 | 取消發佈技能 |
| `DELETE /claude-code/plugins/{name}` | 代理伺服器管理員 | 刪除技能 |
| `GET /public/skill_hub` | 無 | 列出公開技能 |
| `GET /claude-code/marketplace.json` | 無，或 `?key=` | Claude Code 市集資訊清單。`?key=` 會加入授予該金鑰的已停用技能 |
