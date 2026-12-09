<script lang="ts">
  import { AutoComplete, Cascader, ConfigProvider, Select, TreeSelect } from '@woodger/antd';
  import enUS from '@woodger/antd/locale/en_US';

  const params = new URLSearchParams(globalThis.location?.search);
  const family = params.get('family');
  const mode = params.get('mode');
  const host = params.get('host');
  const controlled = params.has('controlled');
  const fixedValue = params.has('fixedValue');
  const classNames = { popup: { root: 'choice-search-panel' } };
  const options = ['Alpha', 'Beta'].map(label => ({ value: label, key: label, label, title: label }));
  const theme = { token: { motion: false } };
  const showSearch = {
    onSearch,
    ...(family === 'AutoComplete' ? { filterOption: true } : {}),
    ...(controlled ? { searchValue: '' } : {})
  };
  const searches = $state<string[]>([]);
  let mounted = $state(false);
  let custom = $state(true);
  const props = $derived({
    classNames,
    showSearch,
    style: 'width:220px',
    getPopupContainer: custom && mode === 'local' ? lookup : undefined
  });

  /** Определяет контейнер по текущей разметке документа триггера. */
  function lookup(anchor?: HTMLElement) {
    if (!anchor) {
      throw new Error('Missing choice search trigger');
    }

    const doc = anchor.ownerDocument;
    return doc.querySelector<HTMLElement>('[data-choice-search-mounted]')
      ?? doc.querySelector<HTMLElement>('[data-choice-search-target]') ?? doc.body;
  }

  /** Монтирует хост после ввода, сохраняя те же options и настройки поиска. */
  function onSearch(query: string) {
    searches.push(query);
    if (query === 'Beta' && (host === 'added' || host === 'replaced')) mounted = true;
  }
</script>

<section id="choice-search-container-fixture" style:margin="100px">
  <ConfigProvider {theme} locale={enUS} getPopupContainer={custom && mode === 'provider' ? lookup : undefined}>
    <button id="restore-choice-popup" type="button" onclick={() => custom = false}>
      Use default container
    </button>
    {#if host !== 'replaced' || !mounted}
      <div id="choice-search-one" data-choice-search-host data-choice-search-target></div>
    {/if}
    {#if family === 'AutoComplete'}
      <AutoComplete {...props} {options} value={fixedValue ? '' : undefined} />
    {:else if family === 'TreeSelect'}
      <TreeSelect {...props} treeData={options} />
    {:else if family === 'Cascader'}
      <Cascader {...props} {options} />
    {:else}
      <Select {...props} {options} />
    {/if}
    {#if host === 'existing' || mounted}
      <div id="choice-search-two" data-choice-search-host data-choice-search-mounted={mounted || undefined}></div>
    {/if}
    <output id="choice-search-events">{JSON.stringify(searches)}</output>
  </ConfigProvider>
</section>
