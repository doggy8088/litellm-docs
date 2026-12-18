import React, {useState} from 'react';
import CodeBlock from '@theme/CodeBlock';
import {Search} from 'lucide-react';
import listings from '@site/src/data/providerPlugins.json';
import useLocaleText from '@site/src/utils/useLocaleText';
import styles from './styles.module.css';

function Listing({plugin}) {
  const t = useLocaleText();
  const {name, prefix, distribution, version, maintainer, source, features, models, setup, litellm, logo} = plugin;
  return (
    <article className={styles.listing}>
      <h3><img src={logo} width="32" height="32" alt="" />{name}</h3>
      <p>{t('維護者', 'By')} {maintainer} · <a href={source}>{t('原始碼', 'Source')}</a> · <a href={`https://pypi.org/project/${distribution}/${version}/`}>{distribution} {version}</a></p>
      <p>{t('已以 LiteLLM 測試', 'Tested with LiteLLM')} {litellm} · {features.join(', ')}</p>
      <p>{t('模型：', 'Models:')} {models.map(model => `${prefix}/${model}`).join(', ')}</p>
      <p>{setup}</p>
      <details>
        <summary>{t('安裝並啟用', 'Install and enable')} {name}</summary>
        <p>{t('在執行 LiteLLM 的環境中安裝指定版本。', 'Install the pinned release in the environment that runs LiteLLM.')}</p>
        <CodeBlock language="bash">{`python -m pip install ${distribution}==${version}`}</CodeBlock>
        <p>{t('若使用閘道，請把此項目加入設定並重新啟動每個執行個體。在 Add Model 中選取', 'For the gateway, add this entry to your config and restart each instance. In Add Model, select')} {name}{t('。', '.')}</p>
        <CodeBlock language="yaml">{`litellm_settings:
  custom_provider_map:
    - provider: ${prefix}
      custom_handler: plugin:${distribution}`}</CodeBlock>
        <p>{t('若使用 Python SDK，請在第一個請求前註冊套件。', 'For the Python SDK, register the package before your first request.')}</p>
        <CodeBlock language="python">{`from litellm.provider_plugins import register_provider_plugin

register_provider_plugin("${prefix}", "${distribution}")`}</CodeBlock>
      </details>
    </article>
  );
}

export default function ProviderDirectory() {
  const t = useLocaleText();
  const [query, setQuery] = useState('');
  const terms = query.toLowerCase().trim().split(/\s+/);
  const matches = listings.filter(plugin => {
    const {name, maintainer, distribution, prefix, models, features} = plugin;
    const text = [name, maintainer, distribution, prefix, ...models.map(model => `${prefix}/${model}`), ...features].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
  return (
    <section aria-label={t('社群外掛程式', 'Community plugins')}>
      <div className={styles.search}>
        <Search size={18} aria-hidden="true" />
        <input type="search" aria-label={t('搜尋提供者外掛程式', 'Search provider plugins')} placeholder={t('依提供者、模型或功能搜尋', 'Search by provider, model or feature')}
          value={query} onChange={event => setQuery(event.target.value)} />
      </div>
      <div role="status">
        {!listings.length ? (
          <p>{t('目前尚未列出任何社群外掛程式。', 'No community plugins listed yet.')} <a href="#local-example">{t('試試本機 Wordcount 範例', 'Try the local Wordcount example')}</a> {t('或', 'or')} <a href="#submit">{t('提交外掛程式', 'submit a plugin')}</a>{t('。', '.')}</p>
        ) : matches.length === 0 ? (
          <p>{t('沒有相符的外掛程式。', 'No matching plugins.')} <button type="button" className="button button--outline button--primary button--sm" onClick={() => setQuery('')}>{t('清除搜尋', 'Clear search')}</button></p>
        ) : <p>{matches.length} {t('個外掛程式', matches.length === 1 ? 'plugin' : 'plugins')}</p>}
      </div>
      {matches.map(plugin => <Listing key={plugin.prefix} plugin={plugin} />)}
    </section>
  );
}
