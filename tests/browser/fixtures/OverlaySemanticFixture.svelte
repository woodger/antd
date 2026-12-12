<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, Dropdown, Popconfirm, Popover, Tooltip } from '@woodger/antd';
  import { createOverlaySemanticProbe } from './overlay-semantic-probe';

  const params = new URLSearchParams(globalThis.location?.search);
  let {
    name = params.get('name') ?? 'Tooltip',
    probe = createOverlaySemanticProbe(),
    initialLocal = false
  }: {
    name?: string;
    probe?: ReturnType<typeof createOverlaySemanticProbe>;
    initialLocal?: boolean;
  } = $props();

  let local = $state(untrack(() => initialLocal));
  let log = $state('');
  const config = $derived({ [name.toLowerCase()]: probe.provider });
  const options = $derived(local ? { ...probe.local, arrow: false } : {});
</script>

<section id="overlay-semantic-fixture">
  <label><input type="checkbox" bind:checked={local} /> Use local slots</label>
  <ConfigProvider {...config}>
    {#if name === 'Tooltip'}
      <Tooltip {...options} open={false} title="Title"><button>Open</button></Tooltip>
    {:else if name === 'Popover'}
      <Popover {...options} open={false} title="Title"><button>Open</button></Popover>
    {:else if name === 'Popconfirm'}
      <Popconfirm {...options} open={false} title="Title"><button>Open</button></Popconfirm>
    {:else if name === 'Dropdown'}
      <Dropdown {...options} open={false} menu={{ items: [{ key: 'one', label: 'One' }] }}>
        <button>Open</button>
      </Dropdown>
    {/if}
  </ConfigProvider>
  <button onclick={() => log = JSON.stringify(probe.calls)}>Inspect calls</button>
  <output aria-label="Semantic calls">{log}</output>
</section>
