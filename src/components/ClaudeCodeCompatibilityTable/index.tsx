import React from "react";
import matrix from "@site/src/data/compatibility-matrix.json";
import styles from "./styles.module.css";
import useLocaleText from "@site/src/utils/useLocaleText";

/**
 * Claude Code compatibility matrix table.
 *
 * Renders the JSON published daily by the populator
 * (`tests/claude_code/cron_vm/run_daily.sh` in BerriAI/litellm) into a
 * features-by-providers grid. Each cell shows pass / fail / not_tested /
 * not_applicable; failure cells expose the upstream error on hover.
 *
 * The JSON is bundled at build time (no fetch), so the docs page works
 * offline and the matrix value at any commit is whatever the JSON
 * checked into that commit said.
 */

type CellStatus = "pass" | "fail" | "not_tested" | "not_applicable";

interface Cell {
  status: CellStatus;
  error?: string;
  reason?: string;
}

interface Feature {
  id: string;
  name: string;
  providers: Record<string, Cell>;
}

interface Matrix {
  schema_version: string;
  generated_at: string;
  litellm_version: string;
  claude_code_version: string;
  providers: string[];
  features: Feature[];
}

const PROVIDER_LABELS: Record<string, string> = {
  anthropic: "Anthropic",
  bedrock_invoke: "Bedrock (Invoke)",
  bedrock_converse: "Bedrock (Converse)",
  vertex_ai: "Vertex AI",
  azure: "Azure (Foundry)",
  openai: "OpenAI",
  azure_openai: "Azure OpenAI",
  bedrock_mantle: "Bedrock (Mantle)",
  vertex_ai_gpt: "Vertex AI",
};

const GPT_PROVIDERS = new Set([
  "openai",
  "azure_openai",
  "bedrock_mantle",
  "vertex_ai_gpt",
]);

const STATUS_LABEL: Record<CellStatus, string> = {
  pass: "passing",
  fail: "failing",
  not_tested: "not tested",
  not_applicable: "not applicable",
};

const STATUS_GLYPH: Record<CellStatus, string> = {
  pass: "✅",
  fail: "❌",
  not_tested: "—",
  not_applicable: "n/a",
};

const FEATURE_LABELS_ZH: Record<string, string> = {
  basic_messaging_non_streaming: "基本訊息傳送（非串流）",
  basic_messaging_streaming: "基本訊息傳送（串流）",
  tool_use: "工具使用",
  prompt_caching_5m: "提示詞快取（5 分鐘 TTL）",
  vision: "視覺",
  thinking: "思考",
  tool_use_streaming: "工具使用（串流／細粒度）",
  thinking_with_tool_use: "延伸思考與工具使用",
  pdf_input: "PDF 文件輸入",
  prompt_caching_1h: "提示詞快取（1 小時 TTL）",
  web_search: "網路搜尋（伺服器工具）",
  structured_outputs: "結構化輸出",
  count_tokens: "count_tokens 端點",
  tool_search: "工具搜尋（MCP 探索）",
  long_context_1m: "長上下文（100 萬 tokens）",
};

function cellTitle(cell: Cell, t: (zhTw: string, english: string) => string): string {
  if (cell.status === "fail" && cell.error) return cell.error;
  if (cell.status === "not_applicable" && cell.reason) return cell.reason;
  if (cell.status === "not_tested") return t("此組合尚未執行測試", "no test ran for this combination");
  return t("通過", "passing");
}

function label(provider: string): string {
  return PROVIDER_LABELS[provider] ?? provider;
}

function cellFor(feature: Feature, provider: string): Cell {
  return feature.providers[provider] ?? { status: "not_tested" };
}

export default function ClaudeCodeCompatibilityTable(): JSX.Element {
  const t = useLocaleText();
  const m = matrix as Matrix;
  const groups = [
    {
      title: "Claude models",
      titleZh: "Claude 模型",
      providers: m.providers.filter((p) => !GPT_PROVIDERS.has(p)),
    },
    {
      title: "GPT models",
      titleZh: "GPT 模型",
      providers: m.providers.filter((p) => GPT_PROVIDERS.has(p)),
    },
  ]
    .filter((g) => g.providers.length > 0)
    .map((g) => {
      const tested = (f: Feature) =>
        g.providers.some((p) => cellFor(f, p).status !== "not_tested");
      return {
        ...g,
        features: m.features.filter(tested),
        untested: m.features.filter((f) => !tested(f)),
      };
    });
  const notes = groups.flatMap((group) =>
    group.features.flatMap((feature) =>
      group.providers.flatMap((p) => {
        const cell = cellFor(feature, p);
        const text = cell.status === "fail" ? cell.error : cell.reason;
        if (cell.status !== "fail" && cell.status !== "not_applicable") return [];
        if (!text) return [];
        return [
          {
            feature: feature.name,
            provider: `${label(p)} (${group.title})`,
            text,
          },
        ];
      }),
    ),
  );
  return (
    <div className={styles.wrapper}>
      <div className={styles.meta}>
        <span>
          litellm <code>{m.litellm_version}</code>
        </span>
        <span>
          claude code <code>{m.claude_code_version}</code>
        </span>
        <span>
          {t("產生時間", "generated")} <code>{m.generated_at}</code>
        </span>
      </div>
      {groups.map((group) => (
        <section key={group.title} className={styles.group}>
          <h3 className={styles.groupTitle}>{t(group.titleZh, group.title)}</h3>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.featureCol}>{t("功能", "Feature")}</th>
                {group.providers.map((p) => (
                  <th key={p}>{label(p)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {group.features.map((feature) => (
                <tr key={feature.id}>
                  <th scope="row" className={styles.featureCol}>
                    {t(FEATURE_LABELS_ZH[feature.id] ?? feature.name, feature.name)}
                  </th>
                  {group.providers.map((p) => {
                    const cell = cellFor(feature, p);
                    return (
                      <td
                        key={p}
                        className={styles[`status_${cell.status}`]}
                        title={cellTitle(cell, t)}
                        data-label={label(p)}
                      >
                        <span
                          role="img"
                          aria-label={STATUS_LABEL[cell.status]}
                        >
                          {STATUS_GLYPH[cell.status]}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {group.untested.length > 0 && (
            <p className={styles.untested}>
              {t("這些提供者尚未測試：", "Not tested on these providers yet:")}{" "}
              {group.untested.map((f) => t(FEATURE_LABELS_ZH[f.id] ?? f.name, f.name)).join(", ")}.
            </p>
          )}
        </section>
      ))}
      {notes.length > 0 && (
        <details className={styles.notes}>
          <summary>
            {t("失敗與不適用詳細資訊", "Failure and not-applicable details")} ({notes.length})
          </summary>
          <ul>
            {notes.map((n) => (
              <li key={`${n.feature}-${n.provider}`}>
                <strong>
                  {n.feature}, {n.provider}:
                </strong>{" "}
                {n.text}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
