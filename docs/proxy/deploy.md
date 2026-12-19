---
keywords: [閘道部署, 閘道部署選項, 部署 litellm]
title: 部署 LiteLLM
sidebar_label: 總覽
hide_table_of_contents: true
description: Helm、Terraform、規模規劃、參考架構、生產就緒、升級與健康檢查的部署指南。
---

import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# 部署 LiteLLM {#deploy-litellm}

使用 Helm 在 Kubernetes 上部署 LiteLLM，或使用 Terraform 在 AWS 與 GCP 上部署。這些指南涵蓋容量、網路設計與生產維運。

<GitHubSourceCard
  items={[
    {
      title: '部署資訊清單',
      path: 'litellm/deploy',
      description: '在 GitHub 上瀏覽 Docker Compose、Kubernetes 與雲端部署檔案。',
      href: 'https://github.com/BerriAI/litellm/tree/main/litellm/deploy',
    },
    {
      title: 'Helm values.yaml',
      path: 'litellm/deploy/helm/litellm/values.yaml',
      description: '查看 Helm chart 中副本、ingress、資料庫與 Redis 的每一項預設值。',
      href: 'https://github.com/BerriAI/litellm/blob/main/litellm/deploy/helm/litellm/values.yaml',
    },
  ]}
/>

| 主題 | 頁面 |
| --- | --- |
| [Docker](./docker_quick_start.md) | [非 root 映像](./docker_quick_start.md#non-root-docker-image)：v1.111.0 之前在有提供時使用 `litellm-non_root`；自 v1.111.0 起使用標準 `litellm` |
| [Helm](./deploy/helm.md) | 使用 `values.yaml` 在 Kubernetes 上部署 |
| [Terraform](./deploy/terraform.md) | [AWS](./deploy/terraform.md#aws), [GCP](./deploy/terraform.md#gcp) |
| [規模與擴展](./deploy/sizing.md) | [自動擴展](./deploy/autoscaling.md), [PostgreSQL](./db_sizing.md), [Redis](./redis_sizing.md), [伺服器調校](./server_tuning.md) |
| [參考架構](./deploy/architecture.md) | [雲端部署](./deploy/cloud/overview.md), [Identity-Aware Proxy](./deploy/iap/overview.md), [mTLS](./deploy/mtls.md), [高可用性](./deploy/ha/overview.md), [多區域](./multi_region.md), [全域控制平面](./global_control_plane.md) |
| [生產環境最佳實踐](./prod.md) | 生產設定與就緒 |
| [升級指南](./upgrade_guide.md) | 零停機升級與回復 |
| [健康檢查](./health.md) | 就緒與存活探針 |
