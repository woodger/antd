<script lang="ts">
  import { ConfigProvider, Mentions, Menu } from '@woodger/antd';

  const params = new URLSearchParams(globalThis.location?.search);
  const editing = params.get('family') === 'Mentions';
  const provider = params.get('mode') === 'provider';
  const local = provider ? {} : { getPopupContainer: lookup };
  const theme = { token: { motion: false } };
  const openKeys = ['branch'];
  let label = $state('Initial item');
  const items = $derived([
    { key: 'branch', label: 'Branch', children: [{ key: 'leaf', label }] }
  ]);
  const options = $derived([{ value: 'alpha', label }]);

  /** Lets the owner retarget the portal within the trigger's document. */
  function lookup(trigger?: HTMLElement) {
    if (!trigger) throw new Error('Missing popup trigger');
    const doc = trigger.ownerDocument;
    return doc.querySelector<HTMLElement>('[data-popup-owner-target]') ?? doc.body;
  }
</script>

<section id="popup-owner-update-fixture">
  <div id="popup-owner-first" data-popup-owner-site data-popup-owner-target></div>
  <div id="popup-owner-second" data-popup-owner-site></div>
  <ConfigProvider {theme} getPopupContainer={provider ? lookup : undefined}>
    <div style="margin:100px">
      <button id="update-popup-items" type="button" onclick={() => label = 'Updated item'}>
        Update items
      </button>
      <button id="move-popup-items" type="button" onclick={() => label = 'Moved item'}>
        Move items
      </button>
      {#if editing}
        <Mentions {options} getPopupContainer={lookup} />
      {:else}
        <Menu mode="vertical" {items} {openKeys} {...local} />
      {/if}
    </div>
  </ConfigProvider>
</section>
