---
title: 一次性從 GitHub 匯入技能
sidebar_label: 一次性從 GitHub 匯入
description: 使用儀表板或 API，將 GitHub 技能複製到 LiteLLM Skills Hub。審查提交並驗證已發佈的版本。
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 一次性從 GitHub 匯入技能 {#import-a-skill-from-github-once}

<SinceVersion v="1.110.0" />

將 [view-usage](https://github.com/BerriAI/litellm-skills/tree/main/view-usage) 加入 [Skills Hub](../skills_gateway.md)，讓您的團隊可以詢問他們的代理程式：「上週哪個團隊在 AI 上花費最多？」

LiteLLM 會儲存快照。若要自動更新，請[在每次合併後同步技能](./github.md)。

{/* TODO: Add a Loom walkthrough of the one-time import and review. */}

## 開始之前 {#before-you-begin}

您需要 Skills Hub 的寫入權限。代理伺服器管理員會審查成員提交。管理員可直接發佈。新技能[預設為公開](./access.md)。

## 匯入技能 {#import-a-skill}

<Tabs queryString="method">
<TabItem value="dashboard" label="UI" default>

1. 開啟 **Skills Hub** > **+ Register your skill** > **Add from URL**。在 v1.110.x 與 v1.111.x 上，請改選 **Import URL**。
2. 將 `https://github.com/BerriAI/litellm-skills` 貼到 **Source URL** 中。
3. 選取 **Store a copy in LiteLLM**，並在 **Skill selector** 中輸入 `view-usage`。
4. 選取 **Submit for approval**。如果您是代理伺服器管理員，請選取 **Register skill**。

![註冊表單，已選取 LiteLLM 技能儲存庫與 view-usage。](../../img/skills_gateway/github-import.png)

在 **My submissions** 中追蹤您的請求。發佈後，開啟 **Published skills** > **view-usage** > **Install / Share**。

<details id="approve-a-skill">
<summary>以代理伺服器管理員身分核准或拒絕提交</summary>

開啟 **Skills Hub** > **Submissions**。選取 `view-usage` 旁的 **Review**。

![待審的 view-usage 提交及其 Review 按鈕。](../../img/skills_gateway/github-submissions.png)

選取 **Download submitted ZIP** 並檢查檔案。選擇 **Approve and publish** 或 **Reject**。

</details>

</TabItem>
<TabItem value="api" label="API">

在 Bash 中，將 `https://litellm.example.com` 換成您的閘道 URL。在提示處輸入您的[虛擬金鑰](../proxy/virtual_keys.md)。

```bash
LITELLM_URL="https://litellm.example.com"
read -rsp "LiteLLM key: " LITELLM_API_KEY
echo

curl --fail-with-body "$LITELLM_URL/skill-hub/skills/import" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://github.com/BerriAI/litellm-skills",
    "skill": "view-usage"
  }'
```

若是其他技能，請將 `url` 換成儲存庫 URL，並將 `skill` 換成 `SKILL.md` 中的名稱。

如果您看到 `pending_review`，請將 `submission_id` 送給代理伺服器管理員。管理員會取得已發佈的技能。如果您收到 `409`，請在重新整理前檢查既有技能的來源。

<details>
<summary>以代理伺服器管理員身分核准或拒絕提交</summary>

使用與上方相同的 `LITELLM_URL`。輸入您的管理員金鑰與提交 ID。

```bash
read -rsp "Admin key: " LITELLM_MASTER_KEY
echo
read -rp "Submission ID: " SUBMISSION_ID
SUBMISSION="$LITELLM_URL/skill-hub/submissions/$SUBMISSION_ID"

curl --fail-with-body "$SUBMISSION" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
curl --fail-with-body "$SUBMISSION/archive" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -o submitted-skill.zip
```

檢查 `submission.status` 是否為 `pending_review`，並檢查 ZIP。在 v1.111.0 或更新版本上，將 `0` 換成您審查過的 `submission.revision`。在 v1.110.x 上，省略 `-d` 及其值，以不帶內文送出請求。若要拒絕提交，請將 `/approve` 改為 `/reject`。

```bash
curl --fail-with-body -X PUT "$SUBMISSION/approve" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"expected_revision":0}'
```

預期會收到 `"action": "approved"` 或 `"action": "rejected"`。如果您收到 `409`，請[審查最新提交](./api.md#submissions-and-approval)。

</details>

<details>
<summary>驗證已發佈的版本</summary>

```bash
curl --fail-with-body "$LITELLM_URL/skill-hub/skills/view-usage" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

對於新技能，預期會收到 `"name": "view-usage"` 與 `"version": "1.0.0"`。若要安裝它，請[下載 ZIP](./api.md#browse-and-download)。

</details>

</TabItem>
</Tabs>

<details open id="refresh-from-source">
<summary>從 GitHub 重新整理已發佈的技能</summary>

<SinceVersion v="1.115.0-dev.2" />

重新整理 `view-usage`，以檢查是否有變更，無需再次匯入。

<Tabs queryString="refresh">
<TabItem value="dashboard" label="UI" default>

開啟 **Skills Hub** > **Published skills** > **view-usage**。選取 **Refresh from source**。

![view-usage 頁面上 Install / Share 旁的 Refresh from source。](../../img/skills_gateway/github-refresh-button.png)

檢查 **Stored source**。將 **Git ref** 留空，以重複使用已儲存的分支、標籤或 commit。對於此公開儲存庫，將 **Access token** 留空。選取 **Refresh**。

![從來源重新整理技能對話框，包含 LiteLLM 技能儲存庫，以及選用的 Git ref 與存取權杖欄位。](../../img/skills_gateway/github-refresh-dialog.png)

</TabItem>
<TabItem value="api" label="API">

不帶請求內文送出 `POST /skill-hub/skills/view-usage/refresh`，以重複使用已儲存的 Git ref。在 Bash 中，將 `https://litellm.example.com` 換成您的閘道 URL。在提示處輸入具有 Skills Hub 寫入權限的[虛擬金鑰](../proxy/virtual_keys.md)。

```bash
LITELLM_URL="https://litellm.example.com"
read -rsp "LiteLLM key: " LITELLM_API_KEY
echo

curl --fail-with-body -X POST \
  "$LITELLM_URL/skill-hub/skills/view-usage/refresh" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

</TabItem>
</Tabs>

如果檔案相符，LiteLLM 會保留目前版本。如果檔案不同，代理伺服器管理員可直接發佈新版本。成員則提交變更以供[管理員核准](./dashboard.md#review-a-submission)。

</details>

<details>
<summary>從私人儲存庫重新整理</summary>

在 **Access token** 中輸入唯讀 GitHub 權杖。對於 API，請在 JSON 請求內文的 `access_token` 欄位中送出權杖。LiteLLM 只會將權杖用於這次重新整理。每次重新整理時請再次提供。

</details>

## 後續步驟 {#whats-next}

- [選擇誰可以安裝技能](./access.md)。
- [在您的代理程式中安裝技能](../skills_gateway.md#install-a-skill)。
