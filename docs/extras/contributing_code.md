import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 貢獻程式碼 {#contributing-code}

## 提交 PR 前的檢查清單 {#checklist-before-submitting-a-pr}

以下是提交至 LiteLLM 的任何 PR 之核心需求：

- [ ] 簽署 [Contributor License Agreement (CLA)](#contributor-license-agreement-cla)
- [ ] 盡可能將範圍保持獨立；您的變更應一次只處理 **一個特定問題**
- [ ] 遵循 [Commit and Branch Conventions](#commit-and-branch-conventions)；PR 標題會受 CI 驗證

### Proxy（後端）PR {#proxy-backend-prs}

- [ ] 新增測試。**至少 1 個測試是硬性要求**（[詳細資訊](#2-adding-tests)）
- [ ] 確保您的 PR 通過：
  - [ ] [Unit Tests](#3-running-unit-tests)：`make test-unit`
  - [ ] [Formatting / Linting Tests](#4-running-linting-tests)：`make lint`

### UI PR {#ui-prs}

- [ ] 確保 UI 成功建置：`npm run build`
- [ ] 確保所有 UI 單元測試通過：`npm run test`
- [ ] 如果您要新增 **新元件** 或 **新邏輯**，請加入對應的測試

## 貢獻者授權協議（CLA） {#contributor-license-agreement-cla}

在向 LiteLLM 提交程式碼之前，您必須先簽署我們的 [Contributor License Agreement (CLA)](https://cla-assistant.io/BerriAI/litellm)。這是所有貢獻要合併到主儲存庫的法律要求。CLA 透過清楚定義您貢獻內容的提供條款，來同時保護您與本專案。

**重要：** 我們強烈建議您在開始進行貢獻之前就先簽署 CLA，以避免審查流程延誤。您可以在[這裡](https://cla-assistant.io/BerriAI/litellm)找到並簽署 CLA。

---

## Commit 與分支慣例 {#commit-and-branch-conventions}

Commit 主旨遵循 [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/)。其強制執行方式為可選用的本機 `commit-msg` hook，以及 PR 標題上的必要 CI 檢查，因為 squash-merge 會使用 PR 標題作為 commit subject。

### Commit 訊息格式 {#commit-message-format}

```
<type>(<optional scope>)!: <description>

<optional body>

<optional footer>
```

- `<type>` 為以下之一：`feat`、`fix`、`docs`、`style`、`refactor`、`perf`、`test`、`build`、`ci`、`chore`、`revert`。
- `<scope>` 是可選的且為小寫。
- `!` 在 `:` 之前表示破壞性變更。
- `<description>` 為必填，且**必須以小寫字母開頭**（數字與符號也可以；只有 `A–Z` 會被拒絕）。

範例：

```text keep-python-version
feat(router): add weighted round-robin strategy
fix(bedrock): decouple STS region from aws_region_name
chore(deps): bump ruff to 0.15.0
refactor!: drop Python 3.8 support
```

PR 標題必須遵循相同格式，因為 squash-merge 會使用 PR 標題作為 commit subject，而 **Conventional PR Title** workflow 會驗證它。

### 分支命名 {#branch-naming}

內部貢獻者會從 `main` 建立分支，名稱以 `litellm_` 為前綴且不含 `/`，例如 `litellm_weighted_round_robin`。Fork 的分支可以任意命名。

### 安裝 hooks {#installing-the-hooks}

這些 hooks 位於 `.githooks/`，且為 opt-in。每個 clone 只需執行一次：

```shell
make install-hooks
```

這會為本機儲存庫設定 `core.hooksPath=.githooks`。之後，`git commit` 會執行 `commit-msg`，用來驗證 subject line。

在極少數緊急情況下，您可以針對單一指令略過 commit hook：

```shell
git commit --no-verify -m "..."
```

解除安裝：`git config --unset core.hooksPath`。

---

## Proxy（後端） {#proxy-backend}

### 1. 建立您的本機開發環境 {#1-setting-up-your-local-dev-environment}

步驟 1：複製 repo

```shell
git clone https://github.com/BerriAI/litellm.git
```

步驟 2：安裝開發相依套件

```shell
uv sync --group dev --extra proxy
```

### 2. 新增測試 {#2-adding-tests}

- 將測試加入 [`tests/unit/` 目錄](https://github.com/BerriAI/litellm/tree/main/tests/unit)。
- 此目錄與 `litellm/` 目錄 1:1 對應，且應**只**包含 mocked tests。
- **請勿**在此目錄中加入真實的 LLM API 請求。

#### `tests/test_litellm/` 的檔案命名慣例 {#file-naming-convention-for-teststest_litellm}

測試目錄的結構與 `litellm/` 相同：

- `test_{filename}.py` 對應至 `litellm/{filename}.py`
- `litellm/proxy/test_caching_routes.py` 對應至 `litellm/proxy/caching_routes.py`

### 3. 執行單元測試 {#3-running-unit-tests}

從 `litellm` 目錄的根目錄執行下列指令：

```shell
make test-unit
```

### 4. 執行 linting 測試 {#4-running-linting-tests}

從 `litellm` 目錄的根目錄執行下列指令：

```shell
make lint
```

LiteLLM 使用 `basedpyright` 進行型別檢查。CI 也會執行 `ruff format --check` 進行格式化；請執行 `make format` 以在本機修正格式。

### 5. 提交 PR {#5-submit-a-pr}

- 將您的變更推送到 GitHub 上的 fork
- 從您的 fork 開啟 Pull Request

---

## UI {#ui}

### 1. 建立您的本機開發環境 {#1-setting-up-your-local-dev-environment-1}

步驟 1：複製 repo

```shell
git clone https://github.com/BerriAI/litellm.git
```

步驟 2：前往 UI 儀表板目錄

```shell
cd litellm/litellm/ui/litellm-dashboard
```

步驟 3：安裝相依套件

```shell
npm install
```

步驟 4：啟動開發伺服器

```shell
npm run dev
```

### 2. 新增測試 {#2-adding-tests-1}

如果您要新增**新元件**或**新邏輯**，您必須新增對應的測試。

### 3. 執行 UI 單元測試 {#3-running-ui-unit-tests}

```shell
npm run test
```

### 4. 建置 UI {#4-building-the-ui}

在提交您的 PR 之前，請確保 UI 可成功建置：

```shell
npm run build
```

### 5. 提交 PR {#5-submit-a-pr-1}

- 將您的變更推送到您在 GitHub 的 fork
- 從您的 fork 開啟 Pull Request

---

## 進階 {#advanced}

### 建置 LiteLLM Docker 映像檔 {#building-the-litellm-docker-image}

如果您想自行建置並執行 LiteLLM Docker image，請遵循這些指示。

步驟 1：複製 repo

```shell
git clone https://github.com/BerriAI/litellm.git
cd litellm
```

步驟 2：建置 Docker image

請簽出您要建置的版本，再從 repository 根目錄執行該版本的命令。已發佈的映像請參閱[依版本的非 root 映像選擇](../proxy/docker_quick_start.md#non-root-docker-image)。

<Tabs>
<TabItem value="before-v1-111-0" label="v1.111.0 之前">

請使用獨立的非 root Dockerfile（若有提供）。它以 `nobody`（UID／GID `65534:65534`）執行。

```shell
docker build -f docker/Dockerfile.non_root -t litellm_test_image .
```

</TabItem>
<TabItem value="v1-111-0-and-later" label="v1.111.0 及之後" default>

請使用標準 Dockerfile。它以 `nonroot`（UID／GID `65532:65532`）執行。

```shell
docker build -f litellm/deploy/docker/Dockerfile -t litellm_test_image .
```

</TabItem>
</Tabs>

步驟 3：執行 Docker image

請確認 `config.yaml` 存在於根目錄中。這是您的 LiteLLM proxy 設定檔。

```shell
docker run \
    -v $(pwd)/proxy_config.yaml:/app/config.yaml \
    -e DATABASE_URL="postgresql://xxxxxxxx" \
    -e LITELLM_MASTER_KEY="sk-<paste-a-long-random-key>" \
    -p 4000:4000 \
    litellm_test_image \
    --config /app/config.yaml --detailed_debug
```

### 在本機執行 LiteLLM Proxy {#running-the-litellm-proxy-locally}

1. 前往 `proxy/` 目錄：

```shell
cd litellm/litellm/proxy
```

2. 執行 proxy：

```shell
python3 proxy_cli.py --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```
