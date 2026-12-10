<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, Dropdown, Popover, Select } from '@woodger/antd';

  const query = new URLSearchParams(globalThis.location?.search);
  let { family = query.get('family'), start = query.get('start') }: {
    family?: string | null;
    start?: string | null;
  } = $props();
  let open = $state(untrack(() => start === 'open'));
  let active = $state(true);
  const forced = $derived(start === 'forced');
  const options = [{ key: 'one', value: 'one', label: 'One' }];
  const theme = { token: { motion: false } };
  const components = $derived(family === 'select-root'
    ? { root: { element: 'div', props: { class: 'mount-select-root' } } } : undefined);

  /** Resolves the owner-controlled host as soon as it exists in the trigger's document. */
  function lookup(anchor?: HTMLElement) {
    if (!anchor) throw new Error('Missing popup trigger');

    const document = anchor.ownerDocument;
    return document.getElementById('mount-destination') ?? document.body;
  }

  /** Reads the actual DOM and form owner during mount, before any later layout update. */
  function recordMount(node: HTMLInputElement) {
    const log = node.ownerDocument.getElementById('mount-log');
    if (!log) throw new Error('Missing popup mount log');

    const host = node.closest('[data-mount-host]')?.id ?? 'inline';
    const form = node.form?.id ?? null;
    const previous: { host: string; form: string | null }[] = JSON.parse(log.textContent || '[]');
    log.textContent = JSON.stringify([...previous, { host, form }]);

    return () => { log.dataset.releases = String(Number(log.dataset.releases) + 1); };
  }
</script>

{#snippet content()}
  <input id="mount-draft" aria-label="Popup draft" value="Initial draft" {@attach recordMount} />
{/snippet}
{#snippet trigger()}<button type="button">Popup trigger</button>{/snippet}

<section id="popup-mount-host-fixture" style="margin: 100px">
  <output id="mount-log" data-releases="0">[]</output>
  <button id="mount-open" type="button" onclick={() => open = true}>Open popup</button>
  <button id="mount-remove" type="button" onclick={() => active = false}>Remove popup</button>
  <ConfigProvider {theme} getPopupContainer={family === 'popover' ? lookup : undefined}>
    <form id="mount-source-form">
      {#if active}
        {#if family === 'popover'}
          <Popover {open} trigger="click" forceRender={forced} destroyOnHidden={start === 'requested'}
            {content} children={trigger} />
        {:else if family === 'dropdown'}
          <Dropdown {open} getPopupContainer={lookup} trigger="click" forceRender={forced}
            mask={start === 'open'} menu={{ items: options }} popupRender={content} children={trigger} />
        {:else}
          <Select {open} getPopupContainer={lookup} {options} {components} popupRender={() => content} />
        {/if}
      {/if}
    </form>
    {#if open || forced}<div id="mount-destination" data-mount-host></div>{/if}
  </ConfigProvider>
</section>

<style>
  :global(.mount-select-root) {
    width: 180px;
    height: 32px;
  }
</style>
