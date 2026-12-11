<script lang="ts">
  import { AutoComplete, Cascader, ConfigProvider, Select, TreeSelect } from '@woodger/antd';

  const params = new URLSearchParams(globalThis.location?.search);
  const family = params.get('family');
  const isLocal = params.get('mode') === 'local';
  const getPopupContainer = isLocal ? lookup : undefined;
  const provider = isLocal ? undefined : lookup;
  const classNames = { popup: { root: 'choice-container-update-panel' } };
  let open = $state(true);
  let label = $state('Initial option');
  const options = $derived([{ value: 'one', key: 'one', label, title: label }]);

  /** Queries the current marker without depending on the choice data. */
  function lookup(anchor?: HTMLElement) {
    if (!anchor) throw new Error('Missing choice container trigger');
    const document = anchor.ownerDocument;
    return document.querySelector<HTMLElement>('[data-choice-target]') ?? document.body;
  }

  /** Keeps the panel controlled while allowing Escape to close it. */
  function changeOpen(next: boolean) {
    open = next;
  }
</script>

<section id="choice-container-update-fixture">
  <div id="choice-site-one" data-choice-site data-choice-target></div>
  <div id="choice-site-two" data-choice-site></div>
  <ConfigProvider theme={{ token: { motion: false } }} getPopupContainer={provider}>
    <div style="margin:100px">
      <button id="same-choice" type="button" onclick={() => label = 'Updated option'}>Update options</button>
      <button id="move-choice" type="button" onclick={() => label = 'Moved option'}>Move options</button>
      {#if family === 'AutoComplete'}
        <AutoComplete {open} onOpenChange={changeOpen} {options} style="width:180px" {classNames} {getPopupContainer} />
      {:else if family === 'TreeSelect'}
        <TreeSelect {open} onOpenChange={changeOpen} treeData={options} style="width:180px" {classNames} {getPopupContainer} />
      {:else if family === 'Cascader'}
        <Cascader {open} onOpenChange={changeOpen} {options} style="width:180px" {classNames} {getPopupContainer} />
      {:else}
        <Select {open} onOpenChange={changeOpen} {options} style="width:180px" {classNames} {getPopupContainer} />
      {/if}
    </div>
  </ConfigProvider>
</section>
