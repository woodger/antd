<script lang="ts">
  import { Cascader, ConfigProvider, Select, TreeSelect } from '@woodger/antd';
  import enUS from '@woodger/antd/locale/en_US';

  const params = new URLSearchParams(globalThis.location?.search);
  const family = params.get('family');
  const variant = params.get('variant');
  const mode = params.get('mode');
  const host = params.get('host');
  const flow = params.get('flow');
  const classNames = { popup: { root: 'choice-selection-panel' } };
  const options = ['Alpha', 'Beta'].map(label => ({ value: label, key: label, label, title: label }));
  const theme = { token: { motion: false } };
  const showSearch = { autoClearSearchValue: false };
  const selectMode = variant === 'tags' ? 'tags' : 'multiple';
  const controlled = flow !== 'round-trip';
  const fixedValue = params.has('fixedValue');
  const selected = flow === 'reject-deselect' ? ['Alpha'] : [];
  const value = controlled ? selected : undefined;
  const paths = controlled ? selected.map(label => [label]) : undefined;
  const changes = $state<unknown[]>([]);
  let step = $state(0);
  const props = {
    classNames,
    showSearch,
    style: 'width:220px',
    onChange,
    getPopupContainer: mode === 'local' ? lookup : undefined
  };

  /** Выбирает хост из DOM документа, в котором находится текущий триггер. */
  function lookup(anchor?: HTMLElement) {
    if (!anchor) {
      throw new Error('Missing choice selection trigger');
    }

    const doc = anchor.ownerDocument;
    return doc.querySelector<HTMLElement>('[data-choice-selection-current]')
      ?? doc.querySelector<HTMLElement>('[data-choice-selection-target]') ?? doc.body;
  }

  /** Обновляет разметку рядом с полем из публичного onChange. */
  function onChange(next: unknown) {
    changes.push(next);
    if (host === 'added' || host === 'replaced') step++;
  }

  /** Владелец отклоняет запрос через функциональную привязку Select. */
  function rejectSelectValue() {
    // Сохраняем исходное значение владельца. Запрос записывается в onChange.
  }
</script>

<section id="choice-selection-container-fixture" style:margin="100px">
  <ConfigProvider {theme} locale={enUS} getPopupContainer={mode === 'provider' ? lookup : undefined}>
    {#if host !== 'replaced' || step === 0}
      <div id="choice-selection-one" data-choice-selection-host data-choice-selection-target></div>
    {/if}
    <div id="choice-selection-field">
      {#if family === 'TreeSelect'}
        <TreeSelect {...props} treeData={options} multiple treeCheckable={variant !== 'multiple'} {value} />
      {:else if family === 'Cascader'}
        <Cascader {...props} {options} multiple value={paths} />
      {:else if controlled && fixedValue}
        <Select {...props} {options} mode={selectMode} {value} />
      {:else if controlled}
        <Select {...props} {options} mode={selectMode} bind:value={() => selected, rejectSelectValue} />
      {:else}
        <Select {...props} {options} mode={selectMode} />
      {/if}
    </div>
    {#if host === 'existing' || step === 1 || host === 'added' && step > 1}
      <div id="choice-selection-two" data-choice-selection-host
        data-choice-selection-current={step === 1 || undefined}></div>
    {/if}
    {#if step === 2}
      <div id="choice-selection-three" data-choice-selection-host data-choice-selection-current></div>
    {/if}
    <output id="choice-selection-events">{JSON.stringify(changes)}</output>
  </ConfigProvider>
</section>
