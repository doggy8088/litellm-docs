---
title: Skills Hub API
sidebar_label: Skills Hub API
description: 使用可攜式 Agent Skills API 上傳、下載、更新與審查技能。檢查安全掃描、版本歷史記錄與下載。
---

# Skills Hub API {#skills-hub-api}

<SinceVersion v="1.110.0" />

使用 Skills Hub API [從 GitHub 匯入](#import-from-github)、[上傳 ZIP](#upload-or-import)，或[審查提交](#submissions-and-approval)。

:::note 舊版管理 API

新的可攜式技能整合請使用 `/skill-hub`。已棄用的 `/claude-code/plugins` 管理端點仍可使用，以維持相容性。Claude Code 市集探索與安裝仍受支援。

:::

## 開始之前 {#before-you-begin}

在 Bash 中設定您的閘道 URL，並輸入具有寫入權限的[虛擬金鑰](../proxy/virtual_keys.md)。使用 curl 7.76 或更新版本。

```bash
LITELLM_URL="https://litellm.example.com"
read -rsp "LiteLLM key: " LITELLM_API_KEY
echo
```

將 `https://litellm.example.com` 換成您的閘道 URL，不含 `/v1` 或 `/skill-hub`。請管理員確認[資料庫遷移](../proxy/upgrade_guide.md#database-migrations)已完成。

## 從 GitHub 匯入 {#import-from-github}

從 LiteLLM 的公開技能儲存庫匯入 [view-usage](https://github.com/BerriAI/litellm-skills/tree/main/view-usage)。

```bash
curl --fail-with-body "$LITELLM_URL/skill-hub/skills/import" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://github.com/BerriAI/litellm-skills",
    "skill": "view-usage"
  }'
```

成員會收到 `pending_review`。將 `submission_id` 送給[管理員核准](#submissions-and-approval)。管理員金鑰會立即發佈。

使用 `skill` 指定 `SKILL.md` 中的名稱，或使用 `path` 指定資料夾。將 `ref` 設定為分支、標籤或 commit。預設為 `HEAD`。GitHub 資料夾 URL 會同時提供 ref 與路徑。對於 skills.sh 連結，只傳入 `url`。

## 準備套件 {#prepare-a-package}

上傳包含 `SKILL.md` 的 ZIP，`SKILL.md` 位於其根目錄或一個頂層資料夾內。支援檔案，例如 `scripts/`、`references/`、`assets/` 與 `agents/openai.yaml`，在可攜式下載中會保留其位元組與可執行腳本權限。

在 `SKILL.md` 的 YAML frontmatter 中宣告名稱與說明。使用 1–64 個 ASCII 小寫字母、數字，以及名稱區段之間的單一連字號（`^[a-z0-9]+(?:-[a-z0-9]+)*$`）。說明必須包含 1–1024 個字元。

## 上傳或匯入 {#upload-or-import}

對於 PDF 摘要器，使用此目錄配置。

```text
pdf-summarizer/
  SKILL.md
  scripts/extract.sh
  agents/openai.yaml
```

將這些指示儲存為 `pdf-summarizer/SKILL.md`。

```markdown
---
name: pdf-summarizer
description: Summarize PDFs with page citations.
---
Read the PDF and cite page numbers in the summary.
```

從包含 `pdf-summarizer/` 的目錄，建立並上傳 ZIP。

```bash
zip -r pdf-summarizer.zip pdf-summarizer
curl --fail-with-body "$LITELLM_URL/skill-hub/skills/upload" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -F "file=@pdf-summarizer.zip" \
  -F "version=1.0.0"
```

<SinceVersion v="1.115.0" /> 您可以從私人 GitHub 或 GitLab 儲存庫匯入。在匯入請求中包含唯讀 `access_token`。LiteLLM 只會將它用於該次下載。LiteLLM 會拒絕所選資料夾中的符號連結。

[github-api]: /docs/skills_gateway/github_import?refresh=api#refresh-from-source

讓上傳與儲存庫 ZIP 保持在 10 MiB、1,000 個項目，以及 50 MiB 解壓縮資料以內，包括所選技能以外的檔案。每個所選檔案可使用 10 MiB。`SKILL.md` 可使用 1 MiB。為產生的相容性中繼資料留出空間。所選技能最多可包含 999 個檔案，且儲存的套件必須符合解壓縮大小限制。過大的儲存套件會回傳 `422`。名稱已存在時，上傳與匯入會回傳 `409`。使用更新路由取代它。

上傳、匯入與 ZIP 取代共用**每位使用者每分鐘 10 次嘗試**的限制，涵蓋該使用者的所有金鑰。沒有使用者的管理員金鑰使用每金鑰配額。無驗證開發模式共用一個配額。配額耗盡的請求會回傳 `429` 與 `Retry-After: 60`。

使用預設 v3 速率限制器與共用 Redis 協調，以在工作者或複本之間強制執行限制。如果預設限制器無法使用，或您啟用舊版限制器，這些路由會回傳 `503`。

成員請求會回傳 `status: "pending_review"`、`action: "submitted"`、`submission_id` 與 `proposal`。管理員請求會回傳已發佈的技能。在管理員核准之前，成員提交不會改變目錄。新發佈為公開。管理員可以使用 `POST /skill-hub/skills/{name}/unpublish` 將其設為私人，同時保留授予。若要讓人們從命令列安裝公開技能，請[啟用探索索引](./discovery.md)。

## 瀏覽與下載 {#browse-and-download}

使用 LiteLLM 金鑰列出公開技能，以及授予該金鑰或其團隊的私人技能。

```bash
curl --fail-with-body "$LITELLM_URL/skill-hub/skills?query=pdf&offset=0&limit=20" \
  -H "Authorization: Bearer $LITELLM_API_KEY"

curl --fail-with-body "$LITELLM_URL/skill-hub/skills/pdf-summarizer/content" \
  -H "Authorization: Bearer $LITELLM_API_KEY"

curl --fail-with-body "$LITELLM_URL/skill-hub/skills/pdf-summarizer/archive" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -o pdf-summarizer.zip
```

清單回應包含 `skills`、`count` 與 `next_offset`。每個受管理套件提供 `download_url` 與 `content_url`。指向外部來源的項目可以出現在共用目錄中，但沒有這些 URL。內容路由回傳原始 `SKILL.md`。封存檔路由包含其支援檔案，且 `SKILL.md` 位於 ZIP 根目錄。這些路由也提供包含有效 Agent Skill 的既有受管理 Claude 上傳。外部 Git 或 URL 註冊保留其原始來源。

使用這些端點管理技能。將 `{name}` 換成技能名稱，例如 `pdf-summarizer`。

| 端點 | 驗證 | 用途 |
|----------|------|---------|
| `POST /skill-hub/skills/upload` | 可寫入的使用者 | 提交可攜式 ZIP。管理員無需審查即可發佈 |
| `POST /skill-hub/skills/import` | 可寫入的使用者 | 提交 GitHub 或 skills.sh 快照。也支援 GitLab 與私人儲存庫 <SinceVersion v="1.115.0" />。管理員直接發佈 |
| `POST /skill-hub/skills/{name}/refresh` | 具有存取權的可寫入使用者 | <SinceVersion v="1.115.0" /> 從已儲存的 Git 來源[重新整理 GitHub 技能][github-api] |
| `GET /skill-hub/skills` | LiteLLM 金鑰 | 使用 `query`、`offset` 與 `limit`（1–100）搜尋可見技能 |
| `GET /skill-hub/skills/{name}` | LiteLLM 金鑰 | 讀取可見技能中繼資料與下載 URL |
| `GET /skill-hub/skills/{name}/content` | LiteLLM 金鑰，或符合條件的公開存取 | 讀取原始 `SKILL.md` |
| `GET /skill-hub/skills/{name}/archive` | LiteLLM 金鑰，或符合條件的公開存取 | 下載可攜式 ZIP |
| `PUT /skill-hub/skills/{name}` | 具有存取權的可寫入使用者 | 取代中繼資料。成員提交以供審查 |
| `PUT /skill-hub/skills/{name}/upload` | 具有存取權的可寫入使用者 | 取代 ZIP。成員提交以供審查 |
| `POST /skill-hub/skills/{name}/publish` | 代理伺服器管理員 | 將登錄項目設為公開 |
| `POST /skill-hub/skills/{name}/unpublish` | 代理伺服器管理員 | 將它從公開探索中隱藏，同時保留授予 |
| `DELETE /skill-hub/skills/{name}` | 代理伺服器管理員 | 刪除技能與受管理封存檔 |

中繼資料 `PUT` 接受 `description`、`version`、`domain`、`namespace`、`keywords` 與 `expected_updated_at`。為相容較舊的閘道，請包含您想保留的描述欄位。省略或為 null 的 `version` 表示要求遞增修補版本。

匿名內容與封存檔請求需要公開技能、`litellm_settings.public_skills_index: true`，以及停用市集驗證。公開索引關閉時，已驗證下載仍可使用。私人技能使用既有的[金鑰與團隊授予](./access.md)。

## 版本與更新 {#versions-and-updates}

新技能預設為 `1.0.0`。發佈更新會記錄歷史記錄，並遞增修補版本，除非您提供更高的 SemVer。對於版本缺失或無效的舊版技能，請提供明確版本。發佈或取消發佈會改變可見性，但不會建立版本。

若要取代檔案，請在 `SKILL.md` 中保持相同名稱。使用 `jq` 讀取目前時間戳記，並將它作為 `expected_updated_at` 傳入，以防止過時編輯。

```bash
UPDATED_AT=$(curl --fail-with-body "$LITELLM_URL/skill-hub/skills/pdf-summarizer" \
  -H "Authorization: Bearer $LITELLM_API_KEY" | jq -r '.updated_at')

curl --fail-with-body -X PUT "$LITELLM_URL/skill-hub/skills/pdf-summarizer/upload" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -F "file=@pdf-summarizer.zip" \
  -F "version=1.1.0" \
  -F "expected_updated_at=$UPDATED_AT"

curl --fail-with-body "$LITELLM_URL/skill-hub/skills/pdf-summarizer/versions?limit=20&offset=0" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

歷史記錄回傳 `versions` 與 `next_offset`。每個項目包含 `id`、`version`、`published_at`、`published_by`、`content_kind` 與 `download_url`。在 `GET /skill-hub/skills/{name}/versions/{version_id}` 與 `GET /skill-hub/skills/{name}/versions/{version_id}/archive` 中，使用項目的 **`id`** 作為 `version_id`。SemVer 字串無法識別項目。`stored_archive` 項目包含可攜式 ZIP。`source_reference` 保留中繼資料，但不含外部檔案。使用目前具有技能存取權的金鑰。刪除技能會刪除其歷史記錄。

## 提交與核准 {#submissions-and-approval}

成員可以在 **Skills Hub > My submissions** 下追蹤其提案。代理伺服器管理員與管理員檢視者可以在 **Submissions** 下檢查所有提案。只有代理伺服器管理員可以核准或拒絕它們。

### 檢查提案檔案 {#inspect-the-proposed-files}

[設定閘道 URL](#before-you-begin)。輸入您的管理員金鑰，以及 API 回應或 GitHub Actions 記錄中的提交 ID。

```bash
read -rsp "LiteLLM administrator key: " LITELLM_MASTER_KEY
echo
read -rp "Submission ID: " SUBMISSION_ID

curl --fail-with-body "$LITELLM_URL/skill-hub/submissions/$SUBMISSION_ID" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

檢查 `submission.status` 是否為 `pending_review`。確認 `submission.submitted_by`，並將 `submission.proposal` 與 `current_skill` 比較。對於新技能，`current_skill` 為 `null`。

如果 `submission.has_archive` 為 `true`，請下載 ZIP 並檢查其內容。您也可以在核准前[掃描提交](#optional-security-scans)。

```bash
curl --fail-with-body "$LITELLM_URL/skill-hub/submissions/$SUBMISSION_ID/archive" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -o submitted-skill.zip
```

### 核准已審查的版本 {#approve-the-reviewed-version}

將 `0` 換成您審查過的 `submission.revision`。對於省略 `revision` 的較舊閘道，請不帶內文送出請求。

```bash
curl --fail-with-body -X PUT "$LITELLM_URL/skill-hub/submissions/$SUBMISSION_ID/approve" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"expected_revision":0}'
```

預期會收到 `"action": "approved"` 與已發佈的 `skill`。如果您收到 `409`，請重新載入提交，並在重試前將它與最新已發佈技能比較。

若要拒絕提案，請將 `/approve` 改為 `/reject`。您可以在 JSON 內文中包含 `reason`。預期會收到 `"action": "rejected"` 與 `"skill": null`。

### 尋找遺失的提交 ID {#find-a-missing-submission-id}

列出待審提案，並比對技能名稱與提交者。

```bash
curl --fail-with-body "$LITELLM_URL/skill-hub/submissions?status=pending_review&limit=20&offset=0" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

使用相符項目的 `id` 作為 `SUBMISSION_ID`。當 `has_more` 為 true 時，將 `offset` 增加該頁的 `count`，並重複請求。

每位成員最多可以有 20 個待審提案，以及 50 MiB 待審中繼資料與封存檔。如果您在任一限制收到 `429`，請管理員審查待審提案。既有的 `/claude-code/plugins` 寫入路由仍僅限管理員。

## 選用的安全掃描 {#optional-security-scans}

在獨立服務上部署 [SkillSpector 轉接器](https://github.com/BerriAI/litellm/tree/main/litellm/proxy/discovery_endpoints/skill_scanner_adapter)，並在閘道環境中設定其共用機密。

```yaml title="config.yaml"
general_settings:
  skill_scanner:
    endpoint: https://scanner.example.com/scan
    api_key_env: SKILL_SCANNER_API_KEY
    use_llm: false
    timeout_seconds: 180
```

使用可從閘道連到的 HTTPS 端點，或用於本機開發的 HTTP loopback。若要語意分析，請設定 `use_llm: true`，並在掃描器主機上設定提供者認證。

在審查待審提案前，代理伺服器管理員可以在審查對話框中選取 **Scan for threats**，或使用 API。

```bash
curl --fail-with-body -X POST "$LITELLM_URL/skill-hub/submissions/$SUBMISSION_ID/scan" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"

curl --fail-with-body "$LITELLM_URL/skill-hub/submissions/$SUBMISSION_ID/scan" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

兩個回應都包含 `configured` 與 `scan`。重複 GET，直到 `scan.status` 為 `completed` 或 `failed`。對於已完成的掃描，請審查發現項目、風險分數、掃描模式、限制與 `report.complete`。對於失敗，請閱讀 `scan.error`。報告需要管理員存取權。使用 POST 重試失敗或中斷的掃描。每次嘗試都會取代先前結果。缺少掃描器設定時，POST 會回傳 `503`。GET 保留已儲存的報告。

無論有無掃描，管理員都決定核准或拒絕。掃描器檢查儲存的 ZIP 位元組。遠端來源報告描述掃描時的來源。信任技能前，請審查發現項目。

## 下載次數與歷史記錄 {#download-counts-and-history}

目錄讀者可以看到下載總數。`GET /skill-hub/skills` 包含呼叫者可見技能的 `download_count`。若要擷取總數與已驗證歷史記錄，請使用代理伺服器管理員金鑰。

```bash
curl --fail-with-body "$LITELLM_URL/skill-hub/skills/pdf-summarizer/downloads?limit=25" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

回應包含 `total_downloads`、`anonymous_downloads`、`downloads` 與 `next_cursor`。將非 null 的 `next_cursor` 作為 `cursor` 傳入，以擷取下一頁。事件包含 `downloaded_at`、`version`、`digest`，以及可取得的使用者、金鑰別名與團隊識別字。此端點僅限管理員。

計數從您部署追蹤時開始，並包含透過閘道的重複可攜式、Claude 相容與保留版本 ZIP 請求。匿名請求會加入總數，但沒有個別事件。使用共用金鑰時，您可以識別金鑰擁有者，但無法區分其使用者。LiteLLM 不追蹤外部下載、已完成的安裝或執行。

## 後續步驟 {#whats-next}

- [在每次合併後同步 GitHub 技能](./github.md)。
- [管理已發佈技能的存取](./access.md)。
