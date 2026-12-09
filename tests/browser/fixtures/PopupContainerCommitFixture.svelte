<script lang="ts">
  import { Cascader, ConfigProvider, DatePicker, Dropdown, Popover, Select, TreeSelect } from '@woodger/antd';

  const params = new URLSearchParams(globalThis.location?.search);
  const family = params.get('family');
  const before = params.get('order') === 'before';
  const replace = params.has('replace');
  const inherits = family === 'popover' || family === 'tree-select';
  const getPopupContainer = inherits ? undefined : lookup;
  const provider = inherits ? lookup : undefined;
  const rootClass = { root: 'popup-commit-surface' };
  const choiceClass = { popup: rootClass };
  let open = $state(family !== 'dropdown' && family !== 'picker');
  let updated = $state(false);
  const label = $derived(updated ? 'Updated popup' : 'Initial popup');
  const items = $derived([{ key: 'one', value: 'one', title: label, label }]);

  /** Finds the next host in the trigger's document as soon as it exists. */
  function lookup(anchor?: HTMLElement) {
    if (!anchor) throw new Error('Missing popup container trigger');
    const document = anchor.ownerDocument;
    return document.getElementById('popup-commit-new') ?? document.getElementById('popup-commit-old')
      ?? document.body;
  }

  /** Makes the host and popup changes part of the same render. */
  function update() {
    updated = true;
    open = true;
  }

  /** Lets Escape close the controlled popup. */
  function changeOpen(next: boolean) {
    open = next;
  }
</script>

{#snippet host()}{#if updated}<div id="popup-commit-new" data-commit-host></div>{/if}{/snippet}
{#snippet previousHost()}<div id="popup-commit-old" data-commit-host></div>{/snippet}
{#snippet trigger()}<button type="button">Popup trigger</button>{/snippet}
{#snippet draft()}<input aria-label="Popup draft" value="Initial draft" />{/snippet}
{#snippet footer()}{label}{/snippet}

<section id="popup-container-commit-fixture" style="margin:100px">
  <ConfigProvider theme={{ token: { motion: false } }} getPopupContainer={provider}>
    {#if !replace}{@render previousHost()}{/if}
    <button id="popup-commit-update" type="button" onclick={update}>Update popup</button>
    {#if before}{@render host()}{/if}
    {#if family === 'popover'}
      <Popover {open} onOpenChange={changeOpen} title={label} trigger="click"
        classNames={rootClass} content={draft} children={trigger} />
    {:else if family === 'dropdown'}
      <Dropdown {open} onOpenChange={changeOpen} {getPopupContainer} trigger="click"
        classNames={rootClass} menu={{ items }} children={trigger} />
    {:else if family === 'select'}
      <Select {open} onOpenChange={changeOpen} {getPopupContainer} options={items}
        classNames={choiceClass} style="width:180px" />
    {:else if family === 'tree-select'}
      <TreeSelect {open} onOpenChange={changeOpen} treeData={items}
        classNames={choiceClass} style="width:180px" />
    {:else if family === 'cascader'}
      <Cascader {open} onOpenChange={changeOpen} {getPopupContainer} options={items}
        classNames={choiceClass} style="width:180px" />
    {:else}
      <DatePicker {open} onOpenChange={changeOpen} {getPopupContainer}
        classNames={choiceClass} style="width:180px" renderExtraFooter={footer} />
    {/if}
    {#if replace && !updated}{@render previousHost()}{/if}
    {#if !before}{@render host()}{/if}
  </ConfigProvider>
</section>
