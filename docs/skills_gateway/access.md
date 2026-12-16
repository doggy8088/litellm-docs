---
title: 控制 skills 的存取
sidebar_label: 控制存取
description: 將 skill 設為私人、授權存取給選定的 LiteLLM keys 與 teams，並查看成員可以使用哪些 skills。
---

# 控制 skills 的存取 {#control-access-to-skills}

新的 skills 在您發布時即在 marketplace 中公開。私人 Git 儲存庫不會限制已發布 skill 的存取。

## 開始之前 {#before-you-begin}

將 proxy 管理員金鑰用於 `LITELLM_MASTER_KEY`。將 `https://your-proxy` 取代為您的閘道 URL，並將 `internal-runbook` 取代為現有的 skill 名稱。

## 將 skill 設為私人 {#make-a-skill-private}

<SinceVersion v="1.110.0" />

取消發布該 skill，將其從公開目錄與匿名 Claude Code marketplace 中移除。LiteLLM 會保留該 skill 及其存取授權。

```bash
curl --fail-with-body -X POST https://your-proxy/skill-hub/skills/internal-runbook/unpublish \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

若要再次將 skill 公開，請將 `unpublish` 取代為 `publish`。可見性的變更會保留目前的版本。

## 授權存取給 key 或 team {#grant-access-to-a-key-or-team}

在儀表板中開啟該 key 或 team。在 **Allowed Skills** 下，選擇私人 skill 並儲存變更。

若要透過 API 建立可存取 `internal-runbook` 的 key，請設定 `object_permission.skills`。

```bash
curl -X POST https://your-proxy/key/generate \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"object_permission": {"skills": ["internal-runbook"]}}'
```

如果 key 與其 team 都指定了 skills，LiteLLM 只授權同時出現在兩個清單中的 skills。如果只有一個清單存在，LiteLLM 會使用該清單。

## 驗證存取 {#verify-access}

將 `LITELLM_API_KEY` 設定為您授權存取的 key。用該 key 請求該 skill。

```bash
curl --fail-with-body https://your-proxy/skill-hub/skills/internal-runbook   -H "Authorization: Bearer $LITELLM_API_KEY"
```

在回應中尋找 `"name": "internal-runbook"`。如果請求失敗，請檢查 key 與 team 兩邊的 **Allowed Skills**。Proxy 管理員可以看到每一個 skill，因此請使用成員 key 進行這項檢查。

## 接下來呢？ {#whats-next}

- [使用 LiteLLM key 下載私人 skill](./api.md#browse-and-download)。
- [在 Claude Code 中使用私人 skill](./claude_code.md#use-private-skills)。
