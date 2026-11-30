<script module lang="ts">
  export type EmptyItemsMode = 'omitted' | 'undefined' | 'array';
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, Tabs, enUS, type TabsItem, type TabsProps } from '@woodger/antd';

  let { mode }: { mode: EmptyItemsMode; } = $props();
  let kind = $state<EmptyItemsMode | 'items'>(untrack(() => mode));
  let events = $state.raw<string[][]>([]);
  const theme = { token: { motion: false } };
  const locale = { addAriaLabel: 'Add section', removeAriaLabel: 'Remove section' };
  const first: TabsItem = { key: 'first', label: 'First section', children: draft };
  const options = $derived(kind === 'omitted' ? {}
    : { items: kind === 'undefined' ? undefined : kind === 'array' ? [] : [first] });
  const classNames: TabsProps['classNames'] = ({ props }) => ({
    root: 'size-' + props.items.length
  });

  /** Records every callback, including unexpected selection or form submission. */
  function record(...event: string[]) {
    events = [...events, event];
  }

  /** Acts as the item owner and removes the entire items field when the last tab is removed. */
  function edit(target: MouseEvent | KeyboardEvent | string, action: 'add' | 'remove') {
    if (action === 'add' && typeof target !== 'string') {
      record(action, target.type);
      kind = 'items';
    }
    else if (action === 'remove' && typeof target === 'string') {
      record(action, target);
      kind = 'omitted';
    }
  }

  /** Keeps accidental form submission visible to the test. */
  function submit(event: SubmitEvent) {
    event.preventDefault();
    record('submit');
  }
</script>

{#snippet draft()}
  <label>Section draft<input name="draft" value="Initial draft" /></label>
{/snippet}

<ConfigProvider locale={enUS} {theme}>
  <form id="probe-form" onsubmit={submit}>
    <input name="outside" value="external" />
    <Tabs {...options} id="probe-items" type="editable-card" aria-label="Optional sections"
      {locale} {classNames} onEdit={edit} onChange={key => record('change', key)}
      onTabClick={key => record('click', key)} />
    <button id="probe-undefined" type="button" onclick={() => { kind = 'undefined'; }}>Undefined</button>
    <button id="probe-array" type="button" onclick={() => { kind = 'array'; }}>Empty array</button>
  </form>
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
