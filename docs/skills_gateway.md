---
title: Skills Gateway
sidebar_label: 總覽
description: 在 LiteLLM Skills Hub 中分享代理程式 skills。審查上傳、從 GitHub 或 GitLab 同步變更，並控制您的團隊可安裝哪些 skills。
---

# Skills Gateway {#skills-gateway}

使用 **Skills Gateway** 在您的組織內分享代理程式 skills。一個 [skill](https://agentskills.io/specification) 將 `SKILL.md` 中的指示與代理程式所需的任何 scripts 或參考檔案結合在一起。**Skills Hub** 是您的團隊可以尋找、審查與下載這些 skills 的目錄。

## 分享 skill {#share-a-skill}

<span id="use-skills-hub-in-the-dashboard" />
<span id="upload-a-skill" />
<span id="sync-skills-from-github-or-gitlab" />
<span id="before-you-begin" />
<span id="configure-the-repository" />
<span id="require-security-checks-before-upload" />
<span id="verify-the-sync" />

選擇如何將 skill 傳送到 Skills Hub。

| 如果您想要 | 從這裡開始 |
| --- | --- |
| 一次匯入一個 GitHub skill | [UI][github-ui] 或 [API][github-api] |
| 每次合併後同步 GitHub skills | [設定 GitHub Actions](./skills_gateway/github.md) |
| 上傳 ZIP | [使用儀表板](./skills_gateway/dashboard.md#upload-a-skill) 或[呼叫 API](./skills_gateway/api.md#upload-or-import) |
| 每次合併後同步 GitLab skills | [設定 GitLab CI/CD](./skills_gateway/gitlab.md) |
| 從 script 或內部服務發布 | [使用 Skills Hub API](./skills_gateway/api.md) |

[github-ui]: /docs/skills_gateway/github_import?method=dashboard
[github-api]: /docs/skills_gateway/github_import?method=api

<span id="review-a-submission" />
<span id="optional-security-scans" />
<span id="publish-a-new-version" />
<span id="see-who-downloads-a-skill" />

Proxy 管理員在[儀表板](./skills_gateway/dashboard.md#review-a-submission)中或[透過 API](./skills_gateway/api.md#submissions-and-approval)審查成員的提交。他們可以在核准前[掃描檔案](./skills_gateway/api.md#optional-security-scans)，或直接發布自己的變更。儀表板會顯示[先前的版本](./skills_gateway/dashboard.md#publish-a-new-version)與[下載歷史](./skills_gateway/dashboard.md#see-who-downloads-a-skill)。

## 安裝 skill {#install-a-skill}

<span id="private-skills" />
<span id="how-it-works" />
<span id="quick-start" />
<span id="1-register-a-skill" />
<span id="2-publish-or-unpublish" />
<span id="3-browse-the-hub" />
<span id="4-install-in-claude-code" />
<span id="agent-skills-discovery-index" />
<span id="install-in-codex-and-claude-code" />

在 **Skills Hub** 中開啟已發布的 skill，並選擇 **Install / Share**。您也可以使用 [Claude Code marketplace](./skills_gateway/claude_code.md)，或[在 Codex 與 Claude Code 中安裝公開 skills](./skills_gateway/discovery.md)。

新的 skills 預設在 marketplace 中公開，即使來源儲存庫是私人的也一樣。在分享內部 skills 之前，請先[將存取限制給特定的 keys 或 teams](./skills_gateway/access.md)。

## 與閘道整合 {#integrate-with-the-gateway}

<span id="portable-agent-skills-api" />
<span id="upload-or-import" />
<span id="browse-and-download" />
<span id="versions-and-updates" />
<span id="submissions-and-approval" />
<span id="download-counts-and-history" />

使用 Skills Hub API 來[上傳套件](./skills_gateway/api.md#upload-or-import)、[下載檔案](./skills_gateway/api.md#browse-and-download)、[更新版本](./skills_gateway/api.md#versions-and-updates)、[審查提交](./skills_gateway/api.md#submissions-and-approval)，或[查看下載次數](./skills_gateway/api.md#download-counts-and-history)。

<span id="skill-fields" />
<span id="source-formats" />
<span id="api-reference" />

對於現有的 Claude Code 整合，請參閱[舊版 API](./skills_gateway/claude_code.md#api-reference)、[skill 欄位](./skills_gateway/claude_code.md#skill-fields)與[來源格式](./skills_gateway/claude_code.md#source-formats)。

<details>
<summary>觀看 Skills Gateway 操作示範</summary>

<iframe title="Skills Gateway 操作示範" width="840" height="500" style={{maxWidth: "100%"}} src="https://www.loom.com/embed/cb74eb79df3e4c2b83a6efae54a589f9" frameBorder="0" allowFullScreen></iframe>

</details>
