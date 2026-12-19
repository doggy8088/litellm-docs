---
title: "提供者錯誤指南"
description: "以 LiteLLM 重試、冷卻與自動備援，疑難排解來自 AWS Bedrock、OpenAI、Anthropic、Azure OpenAI 與 Vertex AI 的常見 LLM 提供者錯誤。"
sidebar_label: "提供者錯誤指南"
slug: /errors
keywords:
  [
    llm error codes,
    provider errors,
    litellm troubleshooting,
    rate limit fallback,
    automatic failover,
  ]
---

{/* keep-version-note */}

# 提供者錯誤指南 {#provider-error-guides}

當上游 LLM 提供者拒絕請求時，LiteLLM 會將失敗正規化為與 OpenAI 相容的例外類別，並在 `error.message` 中保留提供者名稱（`<Provider>Exception`）。這些指南說明如何診斷特定的提供者錯誤、區分上游失敗與閘道限制，並在 LiteLLM AI Gateway（`config.yaml`）與 Python SDK（`Router`）中設定自動重試、部署冷卻與跨提供者備援。

如果您不確定錯誤來自 LiteLLM 還是上游提供者，請先看[診斷錯誤](/docs/proxy/error_diagnosis)。完整的 HTTP 負載結構、回應標頭與串流錯誤行為，請參閱[錯誤參考](/docs/proxy/error_reference)與[例外對應](/docs/exception_mapping)。

## AWS Bedrock {#aws-bedrock}

| 錯誤 | 狀態 | LiteLLM 例外 | 指南 |
|---|---|---|---|
| `ThrottlingException` | 429 | `litellm.RateLimitError` | [AWS Bedrock ThrottlingException](/docs/errors/bedrock/throttling-exception) |
| `AccessDeniedException` | 403 | `litellm.PermissionDeniedError` | [AWS Bedrock AccessDeniedException](/docs/errors/bedrock/access-denied-exception) |
| `ValidationException` | 400 | `litellm.BadRequestError` / `ContextWindowExceededError` | [AWS Bedrock ValidationException](/docs/errors/bedrock/validation-exception) |
| `ServiceUnavailableException` / `ModelTimeoutException` | 503 / 408 | `litellm.ServiceUnavailableError` / `Timeout` | [AWS Bedrock ServiceUnavailable 與逾時](/docs/errors/bedrock/service-unavailable-timeout) |

## OpenAI {#openai}

| 錯誤 | 狀態 | LiteLLM 例外 | 指南 |
|---|---|---|---|
| `RateLimitError` / `insufficient_quota` | 429 | `litellm.RateLimitError` | [OpenAI 429 RateLimitError](/docs/errors/openai/rate-limit-error) |
| `context_length_exceeded` | 400 | `litellm.ContextWindowExceededError` | [OpenAI context_length_exceeded](/docs/errors/openai/context-length-exceeded) |
| `invalid_api_key` | 401 | `litellm.AuthenticationError` | [OpenAI 401 invalid_api_key](/docs/errors/openai/invalid-api-key) |
| `content_policy_violation` | 400 | `litellm.ContentPolicyViolationError` | [OpenAI content_policy_violation](/docs/errors/openai/content-policy-violation) |
| `server_error` / `server_is_overloaded` | 500 / 503 | `litellm.InternalServerError` / `ServiceUnavailableError` | [OpenAI 500 與 503 伺服器錯誤](/docs/errors/openai/server-error) |

## Anthropic {#anthropic}

| 錯誤 | 狀態 | LiteLLM 例外 | 指南 |
|---|---|---|---|
| `overloaded_error` | 529 | `litellm.InternalServerError` | [Anthropic 529 overloaded_error](/docs/errors/anthropic/overloaded-error) |
| `rate_limit_error` | 429 | `litellm.RateLimitError` | [Anthropic 429 rate_limit_error](/docs/errors/anthropic/rate-limit-error) |
| `invalid_request_error` | 400 | `litellm.BadRequestError` / `ContextWindowExceededError` | [Anthropic 400 invalid_request_error](/docs/errors/anthropic/invalid-request-error) |
| `authentication_error` / `permission_error` | 401 / 403 | `litellm.AuthenticationError` / `PermissionDeniedError` | [Anthropic 401 與 403 驗證錯誤](/docs/errors/anthropic/authentication-error) |
| `content filtering policy` | 400 | `litellm.ContentPolicyViolationError` | [Anthropic 內容篩選政策](/docs/errors/anthropic/content-filtering-policy) |

## Azure OpenAI {#azure-openai}

| 錯誤 | 狀態 | LiteLLM 例外 | 指南 |
|---|---|---|---|
| `ResponsibleAIPolicyViolation` / `content_filter` | 400 | `litellm.ContentPolicyViolationError` | [Azure OpenAI 內容篩選錯誤](/docs/errors/azure/content-filter) |
| `DeploymentNotFound` | 404 | `litellm.NotFoundError` | [Azure OpenAI 404 DeploymentNotFound](/docs/errors/azure/deployment-not-found) |
| `RateLimitError`（PTU 與 PayGo） | 429 | `litellm.RateLimitError` | [Azure OpenAI 429 RateLimitError](/docs/errors/azure/rate-limit-error) |
| `Unauthorized` / RBAC 錯誤 | 401 / 403 | `litellm.AuthenticationError` / `APIError` (403) | [Azure OpenAI 401 與 403 驗證錯誤](/docs/errors/azure/authentication-error) |

## Google Vertex AI 與 Gemini {#google-vertex-ai--gemini}

| 錯誤 | 狀態 | LiteLLM 例外 | 指南 |
|---|---|---|---|
| `RESOURCE_EXHAUSTED` | 429 | `litellm.RateLimitError` | [Vertex AI 429 RESOURCE_EXHAUSTED](/docs/errors/vertex-ai/resource-exhausted) |
| `PERMISSION_DENIED` / `UNAUTHENTICATED` | 403 / 401 | `litellm.BadRequestError` / `PermissionDeniedError` / `AuthenticationError` | [Vertex AI 403 PERMISSION_DENIED 與驗證](/docs/errors/vertex-ai/permission-denied) |
| `INVALID_ARGUMENT` | 400 | `litellm.BadRequestError` / `ContextWindowExceededError` | [Vertex AI 400 INVALID_ARGUMENT](/docs/errors/vertex-ai/invalid-argument) |
| `NOT_FOUND` | 404 | `litellm.NotFoundError` | [Vertex AI 404 NOT_FOUND](/docs/errors/vertex-ai/not-found) |
