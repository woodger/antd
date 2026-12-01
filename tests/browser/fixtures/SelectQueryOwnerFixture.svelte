<script lang="ts">
  import { flushSync, untrack } from 'svelte';
  import { Select } from '@woodger/antd';

  let { mode, editor, reaction }: { mode: string; editor: string; reaction: string } = $props();
  type Option = { value: string; label: string; marker: number };
  type Model = string | string[] | undefined;
  type OptionOutput = Partial<Option> | Partial<Option>[] | undefined;
  const Field = Select<string, 'multiple' | 'tags' | undefined, Option>;
  const fieldMode = $derived(mode === 'single' ? undefined : mode === 'tags' ? 'tags' : 'multiple');
  let value = $state<Model>(untrack(() => fieldMode ? ['alpha'] : 'alpha'));
  let revision = $state(0);
  let mounted = $state(true);
  let applied = false;
  let open = $state<boolean>();
  let events = $state<unknown[][]>([]);
  const ownerOpen = $derived(open ?? (reaction === 'type-open-on-search' ? false
    : reaction === 'erase-close-on-search' || reaction === 'clear-max-count' ? true : undefined));
  const options = $derived([
    { value: 'alpha', label: 'Alpha', marker: revision },
    { value: 'beta', label: 'Beta', marker: revision }
  ]);
  const handlers = $derived(callbacks(revision));

  /** Commit new props at the named callback boundary while the gesture is running. */
  function updateOwner(boundary: 'clear' | 'change' | 'search' | 'value' | 'open', query?: string) {
    const clearValue = boundary === 'clear' && reaction === 'clear-owner-value';
    if (applied || !clearValue && !reaction.endsWith(`-on-${boundary}`)) {
      return;
    }
    const preparingQuery = boundary === 'search' && query !== ''
      && (reaction === 'erase-close-on-search' || reaction.startsWith('clear-'));
    if (preparingQuery) {
      return;
    }

    applied = true;
    flushSync(() => {
      revision++;
      if (clearValue) value = fieldMode ? [] : undefined;
      if (reaction === 'type-open-on-search') open = true;
      if (reaction === 'erase-close-on-search') open = false;
      if (reaction.includes('unmount')) mounted = false;
    });
  }

  /** Retain raw metadata while leaving rendering details out of the callback ledger. */
  function optionSnapshot(option: Partial<Option>) {
    return { value: option.value, label: option.label, marker: option.marker };
  }

  /** Store the listener revision in every event to identify an in-flight replacement. */
  function callbacks(ownerRevision: number) {
    return {
      onChange(next: Model, option: OptionOutput) {
        const snapshot = Array.isArray(option) ? option.map(optionSnapshot)
          : option === undefined ? null : optionSnapshot(option);
        events.push(['change', ownerRevision, next ?? null, snapshot]);
        updateOwner('change');
      },
      onValueChange(next: Model) {
        events.push(['value', ownerRevision, next ?? null, value ?? null]);
        updateOwner('value');
      },
      onSearch(query: string) {
        events.push(['search', ownerRevision, query]);
        updateOwner('search', query);
      },
      onClear() {
        events.push(['clear', ownerRevision]);
        updateOwner('clear');
      },
      onOpenChange(open: boolean) {
        events.push(['open', ownerRevision, open]);
        updateOwner('open');
      },
      onSelect(value: string, option: Partial<Option>) {
        events.push(['select', ownerRevision, value, optionSnapshot(option)]);
      },
      onDeselect(value: string, option: Partial<Option>) {
        events.push(['deselect', ownerRevision, value, optionSnapshot(option)]);
      },
      onBlur() {
        events.push(['blur', ownerRevision]);
      }
    };
  }
</script>

{#if mounted}
  <Field
    id="owner-editor"
    aria-label="Query owner"
    style={{ width: 240 }}
    {options}
    bind:value
    mode={fieldMode}
    open={ownerOpen}
    transitionName=""
    virtual={false}
    maxCount={reaction === 'clear-max-count' ? 1 : undefined}
    allowClear={{ label: 'Clear query' }}
    onChange={handlers.onChange}
    onValueChange={reaction === 'clear-swap-on-value' ? handlers.onValueChange : undefined}
    onOpenChange={handlers.onOpenChange}
    onClear={handlers.onClear}
    onSelect={handlers.onSelect}
    onDeselect={handlers.onDeselect}
    onBlur={handlers.onBlur}
    onbeforeinput={reaction === 'type-cancel-beforeinput' ? event => event.preventDefault() : undefined}
    showSearch={{
      filterOption: false,
      onSearch: handlers.onSearch,
      searchValue: reaction === 'clear-max-count' ? 'draft' : undefined
    }}
    components={editor === 'component' ? { input: 'input' } : undefined}
  />
{/if}
<output id="owner-events">{JSON.stringify(events)}</output>
<output id="owner-revision">{revision}</output>
<output id="owner-model">{JSON.stringify(value ?? null)}</output>
