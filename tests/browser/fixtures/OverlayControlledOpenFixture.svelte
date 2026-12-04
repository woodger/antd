<script lang="ts">
  import { ConfigProvider, Popconfirm, Popover, Tooltip } from '@woodger/antd';

  const components = { tooltip: Tooltip, popover: Popover, popconfirm: Popconfirm };
  const params = new URLSearchParams(location.search);
  const kind = params.get('kind');
  const binding = params.get('binding') === 'true';
  const Overlay = kind === 'popover' ? components.popover
    : kind === 'popconfirm' ? components.popconfirm : components.tooltip;
  const theme = { token: { motion: false } };
  const root = { root: 'controlled-overlay-panel' };
  let open = $state(false);
  let events = $state<['binding' | 'request', boolean][]>([]);

  /** Records the offered binding update while leaving the owner's value in place. */
  function rejectBinding(next: boolean | undefined) {
    if (next !== undefined) {
      events.push(['binding', next]);
    }
  }

  /** Reports the request to the test without accepting it. */
  function requestOpen(next: boolean) {
    events.push(['request', next]);
  }
</script>

{#snippet trigger()}
  <button type="button" id="controlled-overlay-trigger">Toggle overlay</button>
{/snippet}

<div id="overlay-controlled-open-fixture">
  <ConfigProvider {theme}>
    <div style="margin-block:100px">
      {#if binding}
        <Overlay title="Controlled overlay" trigger="click" classNames={root} destroyOnHidden
          bind:open={() => open, rejectBinding} onOpenChange={requestOpen} children={trigger} />
      {:else}
        <Overlay title="Controlled overlay" trigger="click" classNames={root} destroyOnHidden
          {open} onOpenChange={requestOpen} children={trigger} />
      {/if}
    </div>
    <button type="button" id="controlled-overlay-open" onclick={() => open = true}>Open by owner</button>
    <button type="button" id="controlled-overlay-close" onclick={() => open = false}>Close by owner</button>
    <button type="button" id="controlled-overlay-outside">Outside overlay</button>
  </ConfigProvider>
  <output id="controlled-overlay-events">{JSON.stringify(events)}</output>
</div>
