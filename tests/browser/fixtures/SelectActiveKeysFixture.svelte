<script lang="ts">
  import { AutoComplete, ConfigProvider, Select } from '@woodger/antd';

  const query = new URLSearchParams(window.location.search);
  const mode = query.get('mode');
  const first = query.get('first') === 'true';
  const retain = query.get('retain') === 'true';
  const custom = query.get('custom') === 'true';
  type Option = { value: string; label: string; disabled?: boolean; };
  const firstOption: Option = { value: 'amber-1', label: 'amber-1' };
  const secondOption: Option = { value: 'amber-2', label: 'amber-2' };
  const blue = { value: 'blue-1', label: 'blue-1' };
  const third = { value: 'amber-3', label: 'amber-3', disabled: mode !== 'tags' };
  const last = { value: 'amber-4', label: 'amber-4' };
  const group = { label: 'Amber group', options: [firstOption, secondOption] };
  let options = $state.raw(query.get('empty') === 'true' ? [] : [group, blue, third, last]);
  let events = $state.raw<unknown[][]>([]);

  function record(name: string, value: unknown) {
    events = [...events, [name, value]];
  }

  const props = {
    id: 'select-active-input', autoFocus: true, defaultOpen: true,
    defaultActiveFirstOption: first, virtual: false,
    showSearch: { onSearch: (value: string) => record('search', value) },
    onActive: (value: string | number | null) => record('active', value),
    onChange: (value: unknown) => record('change', value),
    onSelect: (value: unknown) => record('select', value),
    onOpenChange: (value: boolean) => record('open', value)
  };

  // A length-preserving change keeps the published active index until the next key.
  function reorderOptions() {
    options = [group, last, third, blue];
  }

  function disableFirstOption() {
    options = [{ ...group, options: [{ ...firstOption, disabled: true }, secondOption] },
      ...options.slice(1)];
  }
</script>

<section id="select-active-keys-fixture">
  <ConfigProvider theme={{ token: { motion: false } }}>
    {#if mode === 'auto'}
      <AutoComplete {...props} {options} backfill
        components={custom ? { input: 'input' } : undefined} style={{ width: 260 }} />
    {:else if mode === 'multiple'}
      <Select {...props} {options} mode="multiple" style={{ width: 260 }} />
    {:else if mode === 'tags'}
      <Select {...props} {options} mode="tags" style={{ width: 260 }} />
    {:else}
      <Select {...props} {options} defaultValue={retain ? 'outside' : undefined}
        style={{ width: 260 }} />
    {/if}
  </ConfigProvider>

  <button type="button" id="reorder-keys" onclick={reorderOptions}>Reorder options</button>
  <button type="button" id="drop-keys" onclick={() => { options = options.slice(0, -1); }}>
    Drop option
  </button>
  <button type="button" id="disable-key" onclick={disableFirstOption}>Disable first option</button>
  <pre id="select-active-events">{JSON.stringify(events)}</pre>
</section>
