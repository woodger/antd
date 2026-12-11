<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Drawer, Modal, enUS } from '@woodger/antd';

  const query = new URLSearchParams(globalThis.location?.search);
  const drawer = query.get('component') === 'drawer';
  const remove = query.get('owner') === 'remove';
  const theme = { token: { motion: false } };
  let open = $state(true);
  let mounted = $state(true);
  let revision = $state(0);
  let events = $state<unknown[][]>([]);

  /** Accepts the close and replaces or removes the dialog before notifying its listener. */
  function acceptOpen(next: boolean) {
    if (next || !open) return;

    events.push(['binding', next, revision]);
    flushSync(() => {
      open = false;
      revision += 1;
      if (remove) mounted = false;
    });
  }

  /** Creates listeners tied to the owner's current render. */
  function createListeners(renderedRevision: number) {
    return {
      drawerClose(event: Event) { events.push(['drawer-close', renderedRevision, event.type]); },
      modalCancel() { events.push(['modal-cancel', renderedRevision]); },
      modalClose() { events.push(['modal-close', renderedRevision]); }
    };
  }
</script>

<section id="dialog-close-owner-fixture" data-revision={revision}>
  <ConfigProvider locale={enUS} {theme}>
    {#if mounted}
      {@const listeners = createListeners(revision)}
      {#if drawer}
        <Drawer bind:open={() => open, acceptOpen} title="Drawer" onClose={listeners.drawerClose} />
      {:else}
        <Modal bind:open={() => open, acceptOpen} title="Modal"
          onCancel={listeners.modalCancel} closable={{ onClose: listeners.modalClose }} />
      {/if}
    {/if}
  </ConfigProvider>
  <output id="dialog-close-owner-events">{JSON.stringify(events)}</output>
</section>
