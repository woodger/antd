<script lang="ts">
  import { flushSync } from 'svelte';
  import { AutoComplete, type AutoCompleteInput, type AutoCompleteOption } from '@woodger/antd';

  let { editor, reaction }: { editor: string; reaction: string } = $props();

  type Option = AutoCompleteOption & { marker: number };
  const Field = AutoComplete<Option>;
  const updateOn = {
    change: ['swap-on-change', 'open-on-change', 'close-on-change', 'remove-on-change',
      'clear-swap-on-change', 'clear-remove-on-change'],
    search: ['swap-on-search', 'remove-on-search'],
    clear: ['clear-swap-on-clear', 'clear-remove-on-clear']
  };
  let revision = $state(0);
  let mounted = $state(true);
  let applied = false;
  let open = $state<boolean>();
  let events = $state<unknown[][]>([]);
  const canClear = $derived(reaction.startsWith('clear-'));
  const initiallyOpen = $derived(reaction === 'open-on-change' ? false
    : reaction === 'close-on-change' ? true : undefined);
  const options = $derived([
    { value: 'alpha', label: 'Alpha', marker: revision },
    { value: '', label: 'Empty', marker: revision }
  ]);
  const handlers = $derived(callbacks(revision));

  /** Commit owner updates inside the callback under test. */
  function updateOwner(boundary: keyof typeof updateOn) {
    if (applied || !updateOn[boundary].includes(reaction)) {
      return;
    }

    applied = true;
    flushSync(() => {
      revision++;
      if (reaction === 'open-on-change') open = true;
      if (reaction === 'close-on-change') open = false;
      if (reaction.includes('remove')) mounted = false;
    });
  }

  /** Capture each handler's revision so the trace identifies replaced callbacks. */
  function callbacks(ownerRevision: number) {
    return {
      onChange(value: string | undefined, option: Partial<Option> | undefined) {
        const snapshot = option === undefined ? null
          : { value: option.value, label: option.label, marker: option.marker };
        events.push(['change', ownerRevision, value ?? null, snapshot]);
        updateOwner('change');
      },
      onSearch(value: string) {
        events.push(['search', ownerRevision, value]);
        updateOwner('search');
      },
      onOpenChange(visible: boolean) {
        events.push(['open', ownerRevision, visible]);
      },
      onClear() {
        events.push(['clear', ownerRevision]);
        updateOwner('clear');
      },
      onBlur() {
        events.push(['blur', ownerRevision]);
      }
    };
  }
</script>

{#snippet authoredInput(control: AutoCompleteInput)}
  <textarea {...control.attributes} use:control.register rows={2}></textarea>
{/snippet}

{#if mounted}
  <Field
    id="query-owner"
    aria-label="Query owner"
    style={{ width: 240 }}
    {options}
    defaultValue={canClear ? 'alpha' : ''}
    open={open ?? initiallyOpen}
    transitionName=""
    virtual={false}
    allowClear={canClear ? { label: 'Clear query' } : false}
    onChange={handlers.onChange}
    onOpenChange={handlers.onOpenChange}
    onClear={handlers.onClear}
    onBlur={handlers.onBlur}
    showSearch={{ onSearch: handlers.onSearch }}
    components={editor === 'component' ? { input: 'input' } : undefined}
    children={editor === 'textarea' ? authoredInput : undefined}
  />
{/if}
<output id="query-events">{JSON.stringify(events)}</output>
<output id="query-revision">{revision}</output>
