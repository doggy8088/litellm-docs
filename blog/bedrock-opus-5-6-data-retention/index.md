---
slug: bedrock-opus-5-6-data-retention
title: "如何修復 Claude Opus 5.6 的 Bedrock 資料保留錯誤"
date: 2026-12-23T18:00:00
authors:
  - krrish
description: "Amazon Bedrock 上的 Claude Opus 5.6 會回傳 400，直到您將 AWS 資料保留模式設為 aws_review。以下是要執行的命令，以及它對您的資料代表什麼。"
tags: [bedrock, anthropic, claude, opus 5.6, troubleshooting]
hide_table_of_contents: false
---

如果 Amazon Bedrock 上的 Claude Opus 5.6 回傳以下錯誤，請在 LiteLLM 呼叫的區域中，將您的 AWS 帳戶資料保留模式設為 `aws_review`。AWS 要求先完成這項設定才會提供該模型，因此您不需要變更 LiteLLM 設定或升級。

```text
API Error: 400 litellm.BadRequestError: BedrockException - {"message":"data retention mode 'default' is not available for this model"}
```

這項設定允許 AWS 將您的 Opus 5.6 提示與回應保留最多 30 天，因此請先確認您的組織允許這樣做。

{/* truncate */}

## 設定保留模式 {#set-the-retention-mode}

使用具有 `bedrock:PutAccountDataRetention` 權限的 AWS 憑證執行以下命令。將 `us-east-1` 換成 LiteLLM 呼叫的區域：

```bash
aws bedrock put-account-data-retention --mode aws_review --region us-east-1
```

若要查看目前的模式，需要 `bedrock:GetAccountDataRetention` 權限：

```bash
aws bedrock get-account-data-retention --region us-east-1
```

如果 AWS CLI 表示 `put-account-data-retention` 是無效的選項，表示您的 CLI 版本早於這個命令，需要更新。

接著透過 LiteLLM 傳送請求，使用您設定中的模型名稱：

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "claude-opus-5-6",
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

## 在您使用的每個區域都設定 {#set-it-in-every-region-you-use}

此模式只適用於您設定它的區域。如果您在多個區域之間對 Opus 5.6 做負載平衡，請為設定中的每個 `aws_region_name` 各執行一次命令。在這個範例中，`us-east-1` 和 `us-west-2` 都需要設定：

```yaml
model_list:
  - model_name: claude-opus-5-6
    litellm_params:
      model: bedrock/us.anthropic.claude-opus-5-6
      aws_region_name: us-east-1
  - model_name: claude-opus-5-6
    litellm_params:
      model: bedrock/us.anthropic.claude-opus-5-6
      aws_region_name: us-west-2
```

如果您只設定其中一個，LiteLLM 路由到另一個區域的請求仍會失敗。使用不同 AWS 帳戶的部署也一樣：每個帳戶都需要自己的設定。

Bedrock 專案也可以有自己的模式，其優先順序高於帳戶的模式。如果設定帳戶模式後錯誤仍持續，請檢查您的請求是否在模式不同的專案中執行。

## 為什麼 Bedrock 會回傳這個錯誤 {#why-bedrock-returns-this-error}

每個 Bedrock 模型都會宣告它接受哪些保留模式。Opus 5.6 接受 `aws_review` 和較舊的模式 `provider_data_share`。從未選擇模式的帳戶會退回 `default`，而 Opus 5.6 會拒絕它。

LiteLLM 會將 Bedrock 錯誤以 `BadRequestError` 傳遞。視請求使用哪個 Bedrock API 而定，訊息可能以 `The model returned the following errors:` 開頭。原因和修復方式都相同。

AWS 對 Claude Fable 5、5.1 和 5.2 也列出相同的要求。Claude Sonnet 5.6 不需要這項設定。

## `aws_review` 對您的資料代表什麼 {#what-aws_review-means-for-your-data}

AWS 會將所有 Opus 5.6 輸入和輸出保留最多 30 天，以偵測濫用行為，AWS 的人員可能會審查其分類器標記的流量。內容會留在 AWS 內，不會與 Anthropic 分享，[根據 AWS 的說明](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html)。

帳戶設定不會讓 AWS 為不需要保留即可運作的模型保留資料，例如 Claude Opus 4.8。

如果您的帳戶已經使用 `provider_data_share`，Opus 5.6 無需變更即可運作。AWS 現在將該模式視為舊版模式，並建議改用 `aws_review`。

## 如果您需要零資料保留 {#if-you-need-zero-data-retention}

請詢問您的 AWS 帳戶經理，您的帳戶是否符合 Opus 5.6 零資料保留的資格。AWS 會依帳戶和模型逐一核准。核准後，您就可以在模式設為 `none` 或 `default` 的情況下使用 Opus 5.6。

在此之前，請保留目前的模式，並路由到不需要保留的模型。如需 Opus 5.6 的定價和設定，請參閱我們的 [Claude Opus 5.6 和 Sonnet 5.6 文章](/blog/claude-opus-sonnet-5-6)以及 [Bedrock 提供者文件](/docs/providers/bedrock)。
