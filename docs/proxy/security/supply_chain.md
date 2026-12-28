---
title: 供應鏈安全性
sidebar_label: 供應鏈安全性
description: LiteLLM 如何建置、簽署並證明 PyPI 套件、Docker 映像與 Helm charts，每項檢查能證明什麼，以及如何在升級前驗證版本。
---

# 供應鏈安全性 {#supply-chain-security}

{/* keep-version-note */}

本頁說明 LiteLLM 如何跨 PyPI、GHCR、Docker Hub 與 Helm 建置、簽署並發佈版本，每個驗證步驟能證明與不能證明什麼，以及如何在部署或升級前驗證成品。

## 每項檢查能證明與不能證明什麼 {#what-each-check-proves-and-does-not-prove}

有效的 PyPI 證明或 cosign 簽章，能證明某個特定的版本發佈工作流程發佈了某個成品摘要（digest）。它不能證明原始碼樹或建置環境未被入侵。在 [2026 年 10 月 21 日事件](/blog/security-incident-oct-21-2026-attack-chain)中，LiteLLM 在 `main` 上經授權的版本發佈工作流程，從攻擊者控制的 fork 建置了惡意的 `1.107.0` 版本，因此 `1.107.0` 帶有有效的 PyPI Trusted Publishing 來源證明，以及當時 cosign 金鑰的有效簽章。

發佈者身分檢查（PEP 740 與無金鑰 cosign）能阻擋在版本發佈管線之外以竊取的權杖上傳，這正是 [2026 年 3 月的攻擊類別](/blog/security-update-march-2026)。把 wheel 內容與 `BerriAI/litellm` 中經獨立審查的公開 commit 比對，則新增了一項獨立的原始碼完整性檢查，針對 10 月那種原始碼遭污染的建置，惟須受下方記載的排除範圍限制。

在正式環境升級前，請檢視安全性公告、只解析一次成品摘要、驗證該確切摘要，並將其固定在部署 manifests 中。如果驗證失敗或缺少預期的證明，請停止升級，在安全的前提下保留上一個核准版本，保存成品參照、摘要、工具版本與驗證輸出，並透過下方的漏洞揭露計畫回報疑似竄改。

## 版本發佈架構 {#release-architecture}

驗證與發佈在不同的 repo 中執行。Pull requests 與單元測試在 `BerriAI/litellm` 中於沒有版本發佈憑證的隔離環境執行。正式版本從私有的版本發佈 repo `BerriAI/project-releaser` 執行，該 repo 會 checkout 寫死的 `BerriAI/litellm` repo，驗證目標 commit 位於 `BerriAI/litellm` 的分支上且必要的 `main` 檢查已通過，建置 wheels、sdist、容器映像與 Helm charts，並使用短效的 OIDC 身分發佈，而非儲存的版本發佈金鑰。

已發佈的版本 tag（`vX.Y.Z`）應保持不可變；`latest`、`main-latest` 與 `main-stable` 等滾動容器 tag 是可變的，不得部署到正式環境。請以不可變的 `@sha256:<digest>` 固定容器映像。

正式環境版本核准設定為綁定實體裝置的專用帳號，沒有日常工程帳號持有 GitHub 組織擁有權，組織稽核記錄會串流到 Splunk，並對擁有者活動、政策覆寫與憑證外洩發出警示。Enterprise 層級的不可繞過 rulesets 仍是 [10 月 21 日後承諾追蹤表](/blog/security-changes-after-oct-21-2026#commitments-and-dates)上未結案的里程碑。

## 成品驗證摘要 {#artifact-verification-summary}

| 成品 | 支援範圍 | 簽署／證明 | CLI 強制執行的身分 | 驗證工具 |
| --- | --- | --- | --- | --- |
| PyPI wheels 與 sdist | 以 Trusted Publishing 發佈的版本 | PEP 740 證明（Sigstore + Rekor）；PyPI Trusted Publisher 綁定 `release.yml` / `pypi-publish` | Repo `https://github.com/BerriAI/project-releaser` | `pypi-attestations` |
| GHCR 與 Docker Hub 映像 | `v1.111.0-dev.3` 及之後的版本（自 2026 年 11 月 15 日起，包括 `v1.108.10+` 等回溯移植） | 無金鑰 Cosign 簽章（Sigstore + Rekor）；Docker Buildx 附上 `provenance: mode=max` 與 `sbom: true` | `https://github.com/BerriAI/project-releaser/.github/workflows/release.yml@refs/heads/main` | `cosign verify` |
| Helm chart（`ghcr.io/berriai/litellm/chart/litellm`） | 自 2026 年 11 月 15 日起發佈的版本 | 僅無金鑰 Cosign 簽章（Sigstore + Rekor）；沒有 Buildx provenance 或 SBOM | `https://github.com/BerriAI/project-releaser/.github/workflows/release.yml@refs/heads/main` | `cosign verify` |

## 驗證 PyPI 套件 {#verify-pypi-packages}

LiteLLM 使用 [PyPI Trusted Publishing](https://docs.pypi.org/trusted-publishers/) 與 [PEP 740](https://peps.python.org/pep-0740/) 數位證明發佈 PyPI wheels 與原始碼發行版。PyPI 的 Trusted Publisher 設定把發佈綁定到 `BerriAI/project-releaser`、工作流程 `release.yml` 與環境 `pypi-publish`，PyPI 會在 `https://pypi.org/integrity/litellm/<version>/<filename>/provenance` 提供每個檔案的證明組合。

### 驗證 PEP 740 發佈者來源證明 {#verify-pep-740-publisher-provenance}

下載您打算安裝的 wheel 或 sdist，然後以固定版本的 [`pypi-attestations`](https://github.com/pypi/pypi-attestations) 驗證其證明（需要 `uv` / `uvx`，或在 CI 中安裝固定版本的套件）：

```bash
uvx pypi-attestations==0.0.32 verify pypi \
  --repository https://github.com/BerriAI/project-releaser \
  litellm-1.115.1-cp310-abi3-manylinux_2_28_x86_64.whl
```

有效的成品會印出 `OK: <filename>` 並以 `0` 結束。請把檔名換成目標版本的確切 wheel 或 sdist（例如 `litellm-1.115.1.tar.gz`）。證明缺失或無效應視為硬性失敗，不要安裝該檔案。請注意，`--repository` 檢查的是發佈的 GitHub repo，而不是特定的工作流程檔名、commit SHA 或原始碼 repo。

### 把選定的 wheel 檔案與公開 Git tag 比對 {#compare-selected-wheel-files-against-the-public-git-tag}

下游維護者在調高相依性固定版本前稽核版本時，可以執行下方腳本，驗證 sdist 與 wheels 的 PyPI SHA-256 摘要與 PEP 740 來源證明，檢查 wheels 是否有 `.pth` 啟動檔案，並把涵蓋範圍內的 wheel 原始碼檔案與公開的 `BerriAI/litellm` tag 比對。

在依賴一次通過的執行之前，請注意腳本的確切範圍與排除項目。它會驗證 sdist 與每個選定 wheel 的 SHA-256 與 PEP 740 來源證明，然後把每個 wheel 與下載的 GitHub tag tarball 逐一比對（在驗證時擷取；傳入 `--tag` 或與本機審查過的 commit SHA 比對，可獲得更高保證）。它會略過並計數四個此腳本未驗證的類別：位於確切預期路徑的已編譯 Rust 二進位檔（`litellm/rust_bridge/_rust.abi3.so`、`litellm/rust_bridge/_rust.pyd`，以及 musllinux 上內附的 `litellm.libs/libgcc_s-*.so.*`）、`litellm/proxy/_experimental/out/` 底下建置好的 Admin UI 靜態匯出、`.dist-info/` wheel 中繼資料，以及 sdist 內容（sdist 只接受 SHA-256 與 PEP 740 檢查，不做原始碼 diff）。任何位於這些確切路徑之外的原生二進位檔都會使檢查失敗。

<details>
<summary>顯示驗證腳本（<code>verify_litellm_release.py</code>）</summary>

```python
#!/usr/bin/env python3
"""Verify LiteLLM PyPI PEP 740 provenance and compare covered wheel files with a Git tag.

Prerequisites: Python 3, uv (providing `uvx`).
Usage: python3 verify_litellm_release.py 1.115.1 [--wheel-pattern arm64] [--tag v1.115.1]
"""

import argparse
import hashlib
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
import zipfile

EXPECTED_PUBLISHER_REPO = "https://github.com/BerriAI/project-releaser"
PYPI_ATTESTATIONS_SPEC = "pypi-attestations==0.0.32"
GITHUB_ARCHIVE_URL = "https://github.com/BerriAI/litellm/archive/refs/tags/{tag}.tar.gz"
ALLOWED_UI_PREFIX = "litellm/proxy/_experimental/out/"
ALLOWED_NATIVE_PATHS = {
    "litellm/rust_bridge/_rust.abi3.so",
    "litellm/rust_bridge/_rust.pyd",
    "litellm/rust_bridge/_native.abi3.so",
    "litellm/rust_bridge/_native.pyd",
}
ALLOWED_MUSL_LIB_RE = re.compile(r"litellm\.libs/libgcc_s-[0-9a-f]+\.so\.\d+")
KNOWN_PATH_MAPPINGS = {
    "litellm_cli/__init__.py": "litellm/cli/__init__.py",
    "litellm_cli/main.py": "litellm/cli/main.py",
}


def github_tag_for_version(version: str) -> str:
    m = re.fullmatch(r"(\d+\.\d+\.\d+)\.?(dev|rc|a|b)(\d+)", version)
    if m:
        return f"v{m.group(1)}-{m.group(2)}.{m.group(3)}"
    return f"v{version}"


def is_expected_native_binary(rel: str) -> bool:
    return rel in ALLOWED_NATIVE_PATHS or bool(ALLOWED_MUSL_LIB_RE.fullmatch(rel))


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("version", help="LiteLLM version without leading 'v', e.g. 1.115.1 or 1.115.0rc2")
    parser.add_argument("--tag", help="Override GitHub git tag name (default: derived from version)")
    parser.add_argument("--wheel-pattern", help="Optional substring to filter wheel filenames, e.g. arm64 or win_amd64")
    args = parser.parse_args()

    if not shutil.which("uvx"):
        print("ERROR: `uvx` (from uv) is required to run pinned pypi-attestations.", file=sys.stderr)
        return 1

    version = args.version.lstrip("v")
    tag = args.tag or github_tag_for_version(version)

    with urllib.request.urlopen(f"https://pypi.org/pypi/litellm/{version}/json", timeout=20) as resp:
        urls = json.loads(resp.read().decode("utf-8")).get("urls", [])

    sdist = next((u for u in urls if u["packagetype"] == "sdist"), None)
    wheels = [u for u in urls if u["packagetype"] == "bdist_wheel"]
    if args.wheel_pattern:
        wheels = [u for u in wheels if args.wheel_pattern in u["filename"]]
    if not sdist or not wheels:
        print(f"ERROR: Could not locate sdist and matching wheel(s) for litellm=={version}", file=sys.stderr)
        return 1

    with tempfile.TemporaryDirectory() as tmp:
        tp = pathlib.Path(tmp)
        for label, item in [("sdist", sdist)] + [("wheel", w) for w in wheels]:
            dest = tp / item["filename"]
            urllib.request.urlretrieve(item["url"], dest)
            actual = hashlib.sha256(dest.read_bytes()).hexdigest()
            if actual != item["digests"]["sha256"]:
                raise RuntimeError(f"SHA-256 mismatch for {dest.name}")
            res = subprocess.run(
                ["uvx", "--quiet", PYPI_ATTESTATIONS_SPEC, "verify", "pypi", "--repository", EXPECTED_PUBLISHER_REPO, str(dest)],
                capture_output=True,
                text=True,
            )
            if res.returncode != 0:
                raise RuntimeError(f"PEP 740 verification failed for {dest.name}:\n{res.stdout}\n{res.stderr}")
            print(f"[PASS]      {label} PEP 740 + registry SHA-256: {item['filename']}")

        tag_tar = tp / f"{tag}.tar.gz"
        urllib.request.urlretrieve(GITHUB_ARCHIVE_URL.format(tag=tag), tag_tar)
        git_dir = tp / "git"
        with tarfile.open(tag_tar) as tf:
            tf.extractall(git_dir, filter="data")
        git_root = next(git_dir.iterdir())

        for idx, wheel in enumerate(wheels):
            whl_dir = tp / f"whl_{idx}"
            with zipfile.ZipFile(tp / wheel["filename"]) as zf:
                zf.extractall(whl_dir)

            pth_files, unexpected, diffs = [], [], []
            matched = native_skipped = ui_skipped = dist_info_skipped = 0
            for p in sorted(whl_dir.rglob("*")):
                if not p.is_file():
                    continue
                rel = p.relative_to(whl_dir).as_posix()
                if ".dist-info/" in rel:
                    dist_info_skipped += 1
                    continue
                if rel.endswith(".pth"):
                    pth_files.append(rel)
                    continue
                if is_expected_native_binary(rel):
                    native_skipped += 1
                    continue
                if rel.startswith(ALLOWED_UI_PREFIX):
                    ui_skipped += 1
                    continue
                gpath = git_root / rel
                if not gpath.exists() and rel in KNOWN_PATH_MAPPINGS:
                    gpath = git_root / KNOWN_PATH_MAPPINGS[rel]
                if not gpath.exists():
                    unexpected.append(rel)
                elif p.read_bytes().replace(b"\r\n", b"\n") != gpath.read_bytes().replace(b"\r\n", b"\n"):
                    diffs.append(rel)
                else:
                    matched += 1

            if pth_files or unexpected or diffs:
                print(f"[FAIL]      {wheel['filename']} vs tag {tag}: pth={pth_files} unexpected={unexpected[:10]} diffs={diffs[:10]}")
                return 1
            print(f"[PASS]      {wheel['filename']} vs tag {tag}: {matched} covered files match (CRLF normalized), 0 .pth files")
            print(f"[SKIPPED]   {wheel['filename']}: {native_skipped} expected native bin(s), {ui_skipped} generated UI files, {dist_info_skipped} .dist-info files")
        print("[UNCHECKED] sdist file contents, package completeness, and transitive dependencies")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

</details>

## 驗證 Docker 映像與 Helm charts {#verify-docker-images-and-helm-charts}

自 2026 年 11 月 15 日的 `v1.111.0-dev.3` 起發佈的容器映像（包括 `v1.108.10` 及之後的回溯移植），以無金鑰 [cosign](https://docs.sigstore.dev/cosign/) 簽署，並以 Docker Buildx 的 `provenance: mode=max` 與 `sbom: true` 建置。位於 `ghcr.io/berriai/litellm/chart/litellm` 的 OCI Helm charts 僅以無金鑰 cosign 簽署，不帶 Buildx provenance 或 SBOM 附件。

只解析一次映像摘要，驗證該不可變摘要，並部署已驗證的摘要，而非 tag：

```bash
cosign verify \
  --certificate-identity https://github.com/BerriAI/project-releaser/.github/workflows/release.yml@refs/heads/main \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  ghcr.io/berriai/litellm@sha256:<digest>
```

對於 Helm charts，請驗證位於 `ghcr.io/berriai/litellm/chart/litellm` 的 chart（版本 tag 省略開頭的 `v`，或以 `@sha256:<digest>` 固定），並另外驗證 chart 所參照的容器映像摘要：

```bash
cosign verify \
  --certificate-identity https://github.com/BerriAI/project-releaser/.github/workflows/release.yml@refs/heads/main \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  ghcr.io/berriai/litellm/chart/litellm:1.115.1
```

請注意，`cosign verify` 是依版本發佈工作流程身分與 OIDC 發行者檢查 Sigstore 簽章；它不會評估 Buildx provenance predicates，也不會檢視 SBOM，而 Buildx `mode=max` 本身並不構成正式的 SLSA 保證等級。

:::warning[2026 年 11 月 15 日之前發佈的版本]
較舊的版本使用以金鑰為基礎的 cosign 簽章，而非無金鑰驗證。2026 年 10 月 24 日至 11 月 15 日的版本使用 commit `e82a3c6` 的輪替後金鑰。較早的輪替前金鑰（`0112e53`）簽章，僅應信任於 2026 年 10 月 21 日 11:46 UTC 之前、`v1.107.0` 之前發佈的映像。舊金鑰指紋、Kubernetes Sigstore Policy Controller manifests 與 CI/CD 准入閘門，請參閱 [Docker 映像安全性指南](../docker_image_security.md)。
:::

## 已知的遭入侵版本 {#known-compromised-releases}

切勿安裝或部署下列版本：

| 版本 | 通道 | 遭入侵的成品與說明 | 公告 |
| --- | --- | --- | --- |
| `1.82.7`、`1.82.8` | PyPI | 以竊取的維護者 PyPI 憑證上傳（`1.82.8` 注入 `litellm_init.pth`；`1.82.7` 修改 `proxy_server.py`）。 | [2026 年 3 月公告](/blog/security-update-march-2026) |
| `1.107.0` | PyPI、Docker | 由經授權的版本發佈工作流程從仿冒 fork 建置；Docker index 摘要 `sha256:1bbcb1443bc962e45f5aad53fe3d2c30600e0379715fb6c664cdd3ac126c339e`。滾動 tag `latest`、`main-latest` 與 `main-stable` 在暴露期間（2026-10-21 11:39 至 14:20 UTC）也被重新指向。 | [10 月 21 日攻擊鏈文章](/blog/security-incident-oct-21-2026-attack-chain) |

## 強化計畫與即時狀態 {#hardening-program-and-live-status}

在 2026 年 3 月與 10 月事件之後，LiteLLM 發佈了一項 25 個項目的安全性強化計畫，涵蓋身分分離、憑證控制、組織層級稽核警示、外部的發佈後驗證，以及與 Trail of Bits 合作的獨立應用程式強化。與其在此複製會隨里程碑結案而變動的狀態，不如查看[10 月 21 日後我們正在改變什麼](/blog/security-changes-after-oct-21-2026#commitments-and-dates)中的即時表格（截至 2026 年 12 月 27 日，25 個項目中有 16 個標記為完成）。

## 漏洞回報與安全性公告 {#vulnerability-reporting-and-security-advisories}

請透過 [LiteLLM 漏洞揭露計畫](https://security.litellm.ai/vdp/)回報漏洞，由 HackerOne 分流（不需帳號）。供應鏈攻擊（P0）與未驗證的 proxy 存取（P1）符合 bug bounty 資格；嚴重程度分級與範圍請參閱 [SECURITY.md](https://github.com/BerriAI/litellm/blob/main/.github/SECURITY.md)。

若要盡力在嚴重漏洞公開修復前收到預先通知，請訂閱 [LiteLLM 安全性公告郵件清單](https://security.litellm.ai/mailinglist/)。如需直接的安全性聯絡，請寫信至 `security@berri.ai`。

## 延伸閱讀 {#further-reading}

Kubernetes 與 CI/CD 簽章強制執行請參閱 [Docker 映像安全性指南](../docker_image_security.md)，簽署基礎架構請參閱 [CI/CD v2 公告](/blog/ci-cd-v2-improvements)，即時承諾追蹤表請參閱 [10 月 21 日後我們正在改變什麼](/blog/security-changes-after-oct-21-2026)，歷史簽署金鑰請參閱[映像簽署討論 #48242](https://github.com/BerriAI/litellm/discussions/48242)。
