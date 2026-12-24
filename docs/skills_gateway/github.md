---
title: 從 GitHub 同步技能
sidebar_label: 合併時從 GitHub 同步
description: 使用 GitHub Actions 在 pull request 中檢查技能，並在每次合併到 main 時將新增或變更的技能提交到 LiteLLM Skills Hub。
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import SyncScript from './_sync_script.mdx';

# 從 GitHub 同步技能 {#sync-skills-from-github}

<SinceVersion v="1.110.0" />

使用 GitHub Actions 將儲存庫與 [Skills Hub](../skills_gateway.md) 同步。每次合併到 `main` 都會提交新增或變更的技能以供審查。

<SinceVersion v="1.115.0" /> 使用[儀表板中的 Refresh from source](./github_import.md#refresh-from-source)，或[排程重新整理 API 呼叫][refresh-api]，即可更新單一已匯入技能。

[refresh-api]: /docs/skills_gateway/github_import?refresh=api#refresh-from-source

{/* TODO: Add a Loom walkthrough of the GitHub environment and the first sync. */}

## 開始之前 {#before-you-begin}

使用以 `main` 為預設分支的儲存庫。您需要管理 GitHub Actions、環境與規則集的權限。對於私人儲存庫，規則集需要付費方案，例如 GitHub Pro 或 GitHub Team。您的執行器必須能透過 HTTPS 連到 LiteLLM。

取得具有 Skills Hub 寫入權限的專用[成員金鑰](../proxy/virtual_keys.md)。即使您的儲存庫是私人的，新技能仍[預設為公開](./access.md)。

## 設定上傳作業 {#configure-the-upload-job}

選擇如何在 GitHub 中建立 `skills` 環境。如果它已存在，請檢查是否只有 `main` 可以部署到它，並更新變數與機密。使用不含 `/v1` 或 `/skill-hub` 的閘道 URL。

<Tabs queryString="setup">
<TabItem value="ui" label="GitHub UI" default>

1. 開啟 **Settings** > **Environments** > **New environment**。將它命名為 `skills`。
2. 在 **Deployment branches and tags** 下，選擇 **Selected branches and tags**。為 `main` 加入分支規則。
3. 在 **Environment variables** 下加入 `LITELLM_URL`，並將它設定為您的閘道 URL。
4. 在 **Environment secrets** 下加入 `LITELLM_API_KEY`，並貼上成員金鑰。

![skills 環境將部署限制為 main，並分別儲存 URL 與金鑰。](../../img/skills_gateway/github-environment.svg)

</TabItem>
<TabItem value="cli" label="GitHub CLI">

使用 [GitHub CLI](https://cli.github.com/)，以 `gh auth login` 登入。在您的技能儲存庫中以 Bash 執行這些指令。GitHub CLI 會填入 `{owner}` 與 `{repo}`。

```bash
environment='repos/{owner}/{repo}/environments/skills'
gh api --method PUT "$environment" --silent \
  -F 'deployment_branch_policy[protected_branches]=false' \
  -F 'deployment_branch_policy[custom_branch_policies]=true' &&
gh api --method POST "$environment/deployment-branch-policies" \
  -f name=main -f type=branch --jq .name
```

預期會看到 `main`。將 `https://litellm.example.com` 換成您的閘道 URL。在提示時輸入成員金鑰。

```bash
gh variable set LITELLM_URL --env skills --body https://litellm.example.com
gh secret set LITELLM_API_KEY --env skills
```

若要無人值守設定，請使用 `GH_TOKEN` 驗證 GitHub CLI。將成員金鑰從您的機密管理員透過管道傳入 `gh secret set LITELLM_API_KEY --env skills`。

</TabItem>
<TabItem value="terraform" label="Terraform">

使用 [Terraform](https://developer.hashicorp.com/terraform/install)，並使用 [GitHub CLI](https://cli.github.com/) 以 `gh auth login` 登入。在空目錄中開始。

<details>
<summary>複製 Terraform 設定</summary>

將此儲存為 `main.tf`。將 `https://litellm.example.com` 換成您的閘道 URL。

```hcl title="main.tf"
terraform {
  required_providers {
    github = {
      source  = "integrations/github"
      version = "~> 6.13.0"
    }
  }
}

variable "repository" {
  type = string
}

resource "github_repository_environment" "skills" {
  repository  = var.repository
  environment = "skills"

  deployment_branch_policy {
    protected_branches     = false
    custom_branch_policies = true
  }
}

resource "github_repository_environment_deployment_policy" "main" {
  repository     = var.repository
  environment    = github_repository_environment.skills.environment
  branch_pattern = "main"
}

resource "github_actions_environment_variable" "url" {
  repository    = var.repository
  environment   = github_repository_environment.skills.environment
  variable_name = "LITELLM_URL"
  value         = "https://litellm.example.com"
}
```

</details>

將 `your-org` 與 `your-repo` 換成 GitHub 擁有者與儲存庫名稱。確認前，先審查三個新資源的計畫。

```bash
export GITHUB_OWNER=your-org
export TF_VAR_repository=your-repo
terraform init
terraform apply
```

Terraform 回報 `3 added` 後，在 GitHub CLI 提示處輸入成員金鑰。這可讓金鑰不進入 Terraform 狀態。

```bash
gh secret set LITELLM_API_KEY --env skills \
  --repo "$GITHUB_OWNER/$TF_VAR_repository"
```

若也要在 Terraform 中管理機密，請使用 [github_actions_environment_secret](https://registry.terraform.io/providers/integrations/github/latest/docs/resources/actions_environment_secret)，並提供 `value_encrypted` 與 `key_id`。

</TabItem>
</Tabs>

## 準備儲存庫 {#prepare-the-repository}

將 Python 同步腳本儲存為 `ci/sync_skills.py`。

<details>
<summary>複製 Python 同步腳本</summary>

<SyncScript />

[在 GitHub 上查看原始碼](https://github.com/BerriAI/litellm-docs/blob/main/static/examples/skills-gateway/sync_skills.py)

</details>

將每個技能放在 `skills/` 下的獨立資料夾中。將此範例儲存為 `skills/weekly-usage/SKILL.md`。使名稱與資料夾相符，並保留四行標頭。

```markdown
---
name: weekly-usage
description: Summarize a weekly usage report by team.
---
Rank teams by spend and highlight the largest change from last week.
```

將資料夾與任何腳本及參考資料一起 commit。從儲存庫根目錄，使用 Python {{python_min_version}} 或更新版本執行檢查。

```bash
python3 -I ci/sync_skills.py check
```

對於一個已 commit 的技能，預期會看到 `CHECKED 1 skill(s)`。名稱相符時會更新既有技能。

## 加入工作流程 {#add-the-workflow}

將下列 YAML 儲存為 `.github/workflows/skills.yml`。GitHub 會檢查 pull request，並在每次合併後上傳變更。

<details>
<summary>複製 GitHub Actions 工作流程</summary>

```yaml title=".github/workflows/skills.yml"
name: LiteLLM skills
on:
  pull_request:
    branches: [main]
  push:
    branches: [main]
  workflow_dispatch:
  # To check hourly as well, uncomment the next two lines.
  # schedule:
  #   - cron: '17 * * * *'

permissions:
  contents: read

jobs:
  review:
    name: skills-review
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@de0fac2e4500dabe0009e67214ff5f5447ce83dd # v6.0.2
        with:
          persist-credentials: false
      - run: python3 -I ci/sync_skills.py check
      - name: Scan all skills for secrets
        run: |
          if [ ! -d skills ]; then exit 0; fi
          docker run --rm --network none -v "$PWD/skills:/skills:ro" \
            ghcr.io/gitleaks/gitleaks@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f \
            dir /skills --redact --ignore-gitleaks-allow --exit-code 1
      # Add your security scanner here. Fail the job if a check fails.

  sync:
    needs: review
    if: github.ref == 'refs/heads/main' && github.event_name != 'pull_request'
    environment: skills
    concurrency: litellm-skills
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@de0fac2e4500dabe0009e67214ff5f5447ce83dd # v6.0.2
        with:
          persist-credentials: false
      - name: Stop if main has moved
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          tip=$(gh api "repos/$GITHUB_REPOSITORY/commits/main" --jq .sha)
          test "$tip" = "$GITHUB_SHA" || { echo "Run the newest main commit."; exit 1; }
      - name: Sync reviewed skills
        env:
          LITELLM_URL: ${{ vars.LITELLM_URL }}
          LITELLM_API_KEY: ${{ secrets.LITELLM_API_KEY }}
        run: python3 -I ci/sync_skills.py apply
```

</details>

## 要求每次合併前審查 {#require-review-before-each-merge}

開啟包含工作流程、腳本與技能資料夾的 pull request。在 **Checks** 下，確認 `skills-review` 通過，且 GitHub 略過 `sync`。

在 **Settings** > **Rules** > **Rulesets** 中，要求 `main` 上的 pull request、一次核准與 `skills-review`。檔案變更時，撤銷過時的核准。合併前審查工作流程與技能檔案。

## 驗證同步 {#verify-the-sync}

開啟 **Actions** > **LiteLLM skills**。選取 `main` 上的最新執行，並開啟 **sync** > **Sync reviewed skills**。

尋找 `SUBMITTED weekly-usage`。將提交 ID 送給代理伺服器管理員，以在 [UI](./dashboard.md#review-a-submission) 或 [API](./api.md#submissions-and-approval) 中核准。核准後，在相同 commit 上重新執行作業。預期會看到 `UNCHANGED weekly-usage`。

<details>
<summary>閱讀同步記錄</summary>

| 記錄項目 | 下一步 |
| --- | --- |
| `SUBMITTED` | 將提交 ID 送給代理伺服器管理員審查。 |
| `PENDING` | 審查開啟中的提交。如果已過時，請拒絕它並重新執行作業。 |
| `UNCHANGED` | 已發佈檔案與 commit 相符。 |
| `PUBLISHED` | 在 Skills Hub 中檢查新版本。 |
| `CHECKED 0 skill(s)` | 將技能資料夾 commit 到 `skills/` 下。 |
| `HTTP 409` | 重試前，先比較已發佈版本與 commit。 |

重新命名技能會建立新項目。刪除資料夾會讓已發佈技能保持可用，直到管理員[取消發佈它](./access.md#make-a-skill-private)。

每次比較都會下載已發佈 ZIP，並計入[下載總數](./api.md#download-counts-and-history)。

</details>

<details id="preview-changes-or-retry-on-a-schedule">
<summary>預覽變更、排程重試或直接發佈</summary>

若要預覽變更，請將工作流程中的 `apply` 換成 `plan`。尋找 `WOULD CREATE` 或 `WOULD UPDATE`。還原 `apply` 即可恢復上傳。

若要每小時重試，請取消註解兩行 `schedule`。將 `main` 設定為預設分支。

若要直接發佈，請使用代理伺服器管理員金鑰，並執行 `python3 -I ci/sync_skills.py apply --admin-publish`。此旗標會略過待審提交檢查。管理員金鑰讓工作流程無需審查即可發佈。

</details>

## 後續步驟 {#whats-next}

- [選擇誰可以安裝技能](./access.md)。
- [查看版本歷史記錄](./api.md#versions-and-updates)。
