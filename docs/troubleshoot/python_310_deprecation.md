---
title: Python 3.10 淘汰
description: LiteLLM 將於 2027 年 2 月 1 日停止支援 Python 3.10。該日期之後發佈的所有版本都需要 Python 3.11 或更新版本，1.108 LTS 發行線上的修補版本除外。
---

# Python 3.10 淘汰 {/* keep-python-version */} {/* keep-version-note */} {#python-310-deprecation--keep-python-version---keep-version-note-}

LiteLLM 將於 2027 年 2 月 1 日停止支援 Python 3.10。該日期之後發佈的所有版本都需要 Python 3.11 或更新版本，[1.108 LTS 發行線](/docs/enterprise/lts_pilot)上的修補版本除外。{/* keep-python-version */}

## 原因 {#why}

Python 3.10 已於 2026 年 10 月結束生命週期，不再收到安全性修復。LiteLLM 的多個相依套件（`tornado`、`dnspython`、`Pillow` 與 `filelock`）現在只為 Python 3.11 以上版本提供安全性修復，代表 Python 3.10 的安裝將停留在具有已知 CVE 的版本上。{/* keep-python-version */}

## 誰會受到影響 {#who-is-affected}

若您使用 `pip` 或 `uv` 將 LiteLLM 安裝到 Python 3.10 環境中（無論是作為 SDK 還是 proxy），您就會受到影響。請用以下指令檢查：{/* keep-python-version */}

```shell
python --version
```

若您執行的是 LiteLLM Docker 映像檔（它附帶自己較新的 Python），或已經在使用 Python 3.11 以上版本，則不受影響。{/* keep-python-version */}

從第一個帶有此通知的版本開始，在 Python 3.10 上執行 `import litellm` 會印出帶有移除日期的 `FutureWarning`。在移除之前，其他一切都不會改變。{/* keep-python-version */}

## 2027 年 2 月 1 日之後會發生什麼事 {#what-happens-after-february-1-2027}

既有的安裝會繼續運作。在 Python 3.10 上，`pip install --upgrade litellm` 與 `uv add litellm` 完全不會失敗，它們只會解析到最後一個仍支援 Python 3.10 的版本並停留在那裡（不會出現錯誤）。這代表在您升級 Python 之前，不會有新模型、新功能，也不會有安全性修復，除非您釘選 1.108 LTS 發行線。1.108 LTS 發行線將持續支援 Python 3.10，直到其支援期間結束為止，除非安全性問題要求提早放棄支援。{/* keep-python-version */}

## 如何遷移 {#how-to-migrate}

將環境移至 Python {{python_version}}（LiteLLM 建議的版本）或任何 3.11 以上版本，然後重新安裝 LiteLLM。{/* keep-python-version */}

使用 uv 時，在新的直譯器上重新建立虛擬環境並同步：

```shell
uv venv --python {{python_version}}
uv sync
```

對於以 uv 工具方式安裝的 proxy，請在新的直譯器上重新安裝它：

```shell
uv tool install --python {{python_version}} --force 'litellm[proxy]'
```

使用 pip 時，從新的直譯器建立新的虛擬環境並安裝到其中：

```shell
python{{python_version}} -m venv .venv
source .venv/bin/activate
pip install 'litellm[proxy]'
```

若 proxy 使用資料庫，請依照[升級 LiteLLM Proxy（uv/venv）](./pip_venv_upgrade.md)在新環境中重新產生 Prisma 用戶端，因為產生的用戶端存在於舊環境中。

若您已將專案釘選到特定的直譯器，您也需要更新該釘選：`pyproject.toml` 中的 `requires-python`、`.python-version`、Dockerfile 中的基礎映像檔，以及 CI 矩陣中的 Python 版本。

## 若您還無法升級 Python {#if-you-cannot-upgrade-python-yet}

將 LiteLLM 釘選到 2027 年 2 月 1 日之前的版本，並規劃 Python 升級。請將這視為暫時措施，因為該版本將不會再收到任何修復。若您目前需要 Python 3.10，請在規劃 Python 升級的同時，持續更新到最新的 1.108.x 修補版本。{/* keep-python-version */}
