---
title: 從 GitLab 同步技能
sidebar_label: 從 GitLab 同步
description: 使用 GitLab CI/CD 在每次合併前檢查技能檔案，並自動將新增與變更的技能送到 LiteLLM Skills Hub。
---

import SyncScript from './_sync_script.mdx';

# 從 GitLab 同步技能 {#sync-skills-from-gitlab}

<SinceVersion v="1.110.0" />

使用 GitLab CI/CD，在每次合併到 `main` 後自動將技能同步到 [LiteLLM Skills Hub](../skills_gateway.md)。工作流程會檢查每個合併請求。合併後，它會重複檢查，並為每個新增或變更的技能上傳 ZIP。

您的儲存庫可以保持私人。執行器會透過 HTTPS 將檔案送到 LiteLLM。LiteLLM 不會輪詢您的儲存庫，也不需要 Git 認證。若要從公開 GitHub 儲存庫一次性匯入，請使用 [Import URL](./dashboard.md#upload-a-skill)。

:::warning 技能可見性

即使儲存庫是私人的，新技能在市集中預設仍為公開。在第一次同步前，請[檢查誰可以存取您的技能](./access.md)。

:::

## 開始之前 {#before-you-begin}

使用具有 `main` 分支的專案。您需要保護分支、設定合併檢查，以及管理 CI/CD 變數的權限。使用支援容器映像檔的 GitLab 執行器。Python 映像檔包含 Git 與 Python {{python_min_version}} 或更新版本。上傳執行器必須能透過 HTTPS 連到您的閘道。

請您的 LiteLLM 管理員確認 Skills Hub 資料庫遷移已完成。取得具有您想更新之技能寫入權限的專用成員金鑰。成員金鑰會將變更送交[管理員核准](./dashboard.md#review-a-submission)。

## 準備儲存庫 {#prepare-the-repository}

將 Python 同步腳本儲存為 `ci/sync_skills.py`。

<details>
<summary>複製 Python 同步腳本</summary>

<SyncScript />

[在 GitHub 上查看原始碼](https://github.com/BerriAI/litellm-docs/blob/main/static/examples/skills-gateway/sync_skills.py)

</details>

將每個技能放在 `skills/` 下的獨立目錄中。包含其腳本與參考檔案。

例如，將此檔案儲存為 `skills/pdf-summarizer/SKILL.md`。保留四行標頭，使 `name` 與目錄名稱相符，並使用一行說明。

```markdown
---
name: pdf-summarizer
description: Summarize PDFs with page citations.
---
Read the PDF and cite page numbers in the summary.
```

檢查 Skills Hub 是否已有同名技能。如果檔案不同，工作流程會更新該技能。選擇不同名稱即可建立獨立的技能。

## 設定上傳作業 {#configure-the-upload-job}

1. 開啟 **Settings > Repository > Branch rules**。[保護 `main`](https://docs.gitlab.com/user/project/repository/branches/protected/)。將 **Allowed to push and merge** 設定為 **No one**，並將 **Allowed to merge** 設定為 **Maintainers**。
2. 開啟 **Settings > CI/CD > Variables**。[新增兩個受保護變數](https://docs.gitlab.com/ci/variables/)。將每個變數的環境範圍設定為 `skills`。只有 `skills-sync` 使用此環境。
3. 將 `LITELLM_URL` 設定為閘道基礎 URL，例如 `https://litellm.example.com`。省略 `/v1` 與 `/skill-hub`。
4. 將 `LITELLM_API_KEY` 設定為成員金鑰。遮罩金鑰。停用管線變數覆寫，並讓受保護變數不要進入合併請求管線。

## 加入管線 {#add-the-pipeline}

將此管線儲存為 `.gitlab-ci.yml`。如果您已有管線，請保留其作業與階段。在 `sync` 之前包含 `review` 階段，並確保您的工作流程規則允許合併請求與 `main` 管線。

`skills-scan` 作業會執行 [Gitleaks](https://github.com/gitleaks/gitleaks) 以偵測機密。將您自己的掃描器作為 `review` 中的作業加入，並設定 `allow_failure: false`。掃描 `skills/` 下的每個檔案，如果任何檢查失敗或無法完成，就讓作業失敗。

```yaml title=".gitlab-ci.yml"
# Complete pipeline for a dedicated skills repository.
workflow:
  rules:
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
    - if: '$CI_COMMIT_BRANCH == "main" && $CI_PIPELINE_SOURCE =~ /^(push|schedule|web)$/'

stages: [review, sync]

skills-check:
  stage: review
  rules:
    - when: on_success
  image: python:{{python_version}}-bookworm
  script:
    - python3 -I ci/sync_skills.py check

skills-scan:
  stage: review
  rules:
    - when: on_success
  image:
    name: ghcr.io/gitleaks/gitleaks@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f
    entrypoint: [""]
  script:
    - if [ ! -d "$CI_PROJECT_DIR/skills" ]; then exit 0; fi
    - cd /tmp
    - gitleaks dir "$CI_PROJECT_DIR/skills" --redact --ignore-gitleaks-allow --exit-code 1
    # Add your scanner as another job in the review stage.

skills-sync:
  stage: sync
  image: python:{{python_version}}-bookworm
  environment: skills
  resource_group: litellm-skills
  rules:
    - if: '$CI_COMMIT_BRANCH == "main" && $CI_COMMIT_REF_PROTECTED == "true" && $CI_PIPELINE_SOURCE =~ /^(push|schedule|web)$/'
  script:
    - |
      tip=$(git ls-remote --exit-code origin refs/heads/main | cut -f1)
      test "$tip" = "$CI_COMMIT_SHA" || { echo "Run the newest main commit."; exit 1; }
    - python3 -I ci/sync_skills.py apply
```

若要在檢查通過後立即發佈，請使用代理伺服器管理員金鑰，並將上傳指令改為 `python3 -I ci/sync_skills.py apply --admin-publish`。此旗標會略過共用提交佇列。只有代理伺服器管理員金鑰可以直接發佈。

儲存庫檢查涵蓋此工作流程。若要要求每個技能都經過 Git 審查，請限制直接發佈、審查工作流程本身的變更，並且只核准來自工作流程帳號的提交。

## 要求每次合併前審查 {#require-review-before-each-merge}

1. 開啟 **Settings > Merge requests**。選取 **Pipelines must succeed**。如果您的方案支援核准規則，請要求核准。
2. 開啟包含管線、同步腳本與技能檔案的合併請求。確認 `skills-check` 與 `skills-scan` 通過。合併請求管線會省略 `skills-sync`。
3. 審查管線與技能檔案。檢查通過後合併請求。

## 驗證同步 {#verify-the-sync}

開啟 **Build > Pipelines**。選取 `main` 上最新 commit 的管線，並開啟 `skills-sync`。如果作業不存在，請檢查 `main` 是否受保護。對於使用成員金鑰的第一次上傳，請尋找 `SUBMITTED pdf-summarizer for LiteLLM approval`，後面接著提交 ID。

請代理伺服器管理員[核准提交](./dashboard.md#review-a-submission)。在 **Skills Hub** 中開啟 `pdf-summarizer`，並檢查 **Version** 是否顯示 `1.0.0`。在相同 commit 上再次執行作業。預期會看到 `UNCHANGED pdf-summarizer`。

使用作業記錄檢查後續執行。

| 記錄項目 | 處理方式 |
| --- | --- |
| `PENDING` | 先審查既有提案。如果提案已過時，請管理員拒絕它並再次執行作業。 |
| `PUBLISHED` | 管理員金鑰已發佈技能。在 Skills Hub 中檢查回報的版本。 |
| `UNCHANGED` | 已發佈檔案與 commit 相符。無需上傳。 |
| `CHECKED 0 skill(s)` | commit 不包含技能。腳本會結束，不聯絡 LiteLLM。 |
| `HTTP 409` | 重試前，先比較 Skills Hub 中的目前版本與 Git 變更。 |

腳本會將已 commit 的檔案與[已發佈 ZIP](./api.md#browse-and-download)比較。每次比較都計為一次下載。刪除資料夾會讓已發佈技能保留原處。重新命名資料夾及其技能會建立獨立項目。若要將原始技能從公開探索中移除，請[取消發佈它](./access.md#make-a-skill-private)。

## 預覽變更或依排程重試 {#preview-changes-or-retry-on-a-schedule}

若要預覽變更，請將上傳指令中的 `apply` 換成 `plan`。如果您使用代理伺服器管理員金鑰，請保留 `--admin-publish`。尋找 `WOULD CREATE pdf-summarizer` 或 `WOULD UPDATE pdf-summarizer`。還原 `apply` 即可在每次合併後恢復上傳。

排程執行可以在中斷後重試同步。在 **Build > Pipeline schedules** 中，[為 `main` 建立排程](https://docs.gitlab.com/ci/pipelines/schedules/)。使用 `17 * * * *` 每小時檢查一次。

## 後續步驟 {#whats-next}

- [在 Skills Hub 中審查提交](./dashboard.md#review-a-submission)。
- [查看版本歷史記錄與下載](./dashboard.md#publish-a-new-version)。
