<script lang="ts">
  import { Select, type SelectProps } from '@woodger/antd';
  import { flushSync } from 'svelte';

  let { bound }: { bound: boolean; } = $props();
  let mounted = $state(true);
  let ownerOpen = $state<boolean>();
  let events = $state<unknown[][]>([]);
  const Field = Select<string>;

  function change(value: string | undefined) {
    events.push(['change', value]);
    flushSync(() => { mounted = false; });
  }

  const fieldProps = {
    id: 'open-owner-editor',
    style: 'width:240px;',
    defaultOpen: true,
    showSearch: true,
    options: [{ value: 'a', label: 'Alpha' }],
    virtual: false,
    transitionName: '',
    onChange: change,
    onSelect: value => events.push(['select', value]),
    onOpenChange: open => events.push(['open', open]),
    onBlur: () => events.push(['blur'])
  } satisfies SelectProps<string>;
</script>

{#if mounted}
  {#if bound}
    <Field {...fieldProps} bind:open={ownerOpen} />
  {:else}
    <Field {...fieldProps} />
  {/if}
{/if}
<output id="open-owner-events" hidden>{JSON.stringify(events)}</output>
<output id="open-owner-state" hidden>{String(ownerOpen)}</output>
