<script lang="ts">
  import { Cascader, type CascaderOption, type CascaderValue } from '@woodger/antd';
  import { flushSync, untrack } from 'svelte';

  let { mode, editor, reaction }: { mode: string; editor: string; reaction: string } = $props();

  interface Option extends CascaderOption<string> {
    value: string;
    label: string;
    marker: number;
    children?: readonly Option[];
  }
  type Model = CascaderValue<boolean, string> | undefined;

  const Field = Cascader<Option, boolean, 'value', HTMLInputElement | HTMLTextAreaElement>;
  let mounted = $state(true);
  let revision = $state(0);
  let applied = false;
  const multiple = $derived(reaction === 'clear-switch-on-clear' && revision !== 0
    ? mode === 'single' : mode === 'multiple');
  const atLimit = $derived(reaction === 'clear-at-limit');
  const withTokens = $derived(reaction.includes('-token-'));
  let value = $state<Model>(untrack(() => reaction === 'clear-query-only' ? undefined
    : mode === 'multiple' ? [['r', 'a']] : ['r', 'a']));
  let query = $state(untrack(() => atLimit ? 'draft' : ''));
  let open = $state<boolean>();
  let events = $state<unknown[][]>([]);
  const openProp = $derived(open ?? (reaction === 'type-open-on-search' ? false
    : reaction === 'erase-close-on-search' || atLimit ? true : undefined));
  const options = $derived([
    { value: 'r', label: 'Region', marker: revision, children: [
      { value: 'a', label: 'Alpha', marker: revision },
      { value: 'b', label: 'Beta', marker: revision }
    ] }
  ]);
  const handlers = $derived(callbacks(revision));

  /** Changes the owner at the selected public callback after any draft setup. */
  function updateOwner(boundary: 'clear' | 'change' | 'search' | 'split' | 'open', text?: string) {
    if (applied || !reaction.endsWith(`-on-${boundary}`)) {
      return;
    }
    const clearing = reaction.startsWith('clear-');
    const splitting = reaction.startsWith('type-token-');
    const requiresEmptyQuery = boundary === 'search'
      && (clearing || splitting || reaction === 'erase-close-on-search')
      || clearing && boundary === 'split';
    if (requiresEmptyQuery && text !== '' || splitting && boundary === 'split' && !text?.includes(';')) {
      return;
    }

    applied = true;
    flushSync(() => {
      if (reaction === 'clear-switch-on-clear') value = mode === 'single' ? [['r', 'a']] : ['r', 'a'];
      revision++;
      if (reaction === 'type-open-on-search') open = true;
      if (reaction === 'erase-close-on-search') open = false;
      if (reaction.includes('-remove-')) mounted = false;
    });
  }

  /** Retains the reported path option shape and identifies a replaced record. */
  function recordOptions(data: unknown): unknown {
    if (Array.isArray(data)) return data.map(recordOptions);
    return data && typeof data === 'object' ? Reflect.get(data, 'marker') : null;
  }

  /** Gives each render's listeners a visible revision in the callback log. */
  function callbacks(ownerRevision: number) {
    return {
      onChange(next: Model, data: unknown) {
        events.push(['change', ownerRevision, next ?? null, recordOptions(data)]);
        value = next;
        updateOwner('change');
      },
      onClear() {
        events.push(['clear', ownerRevision]);
        updateOwner('clear');
      },
      onSearch(text: string) {
        events.push(['search', ownerRevision, text]);
        if (atLimit) query = text;
        updateOwner('search', text);
      },
      onOpenChange(open: boolean) {
        events.push(['open', ownerRevision, open]);
        updateOwner('open');
      },
      onBlur() {
        events.push(['blur', ownerRevision]);
      },
      split(text: string) {
        events.push(['split', ownerRevision, text]);
        updateOwner('split', text);
        return reaction === 'clear-token-split-empty' && text === '' ? ['new'] : text.split(';');
      }
    };
  }
</script>

{#if mounted}
  <Field
    id="cascader-query"
    aria-label="Cascader query"
    style={{ width: 250 }}
    {options}
    {value}
    {multiple}
    open={openProp}
    transitionName=""
    maxCount={atLimit ? 1 : undefined}
    allowClear={{ label: 'Clear paths' }}
    onChange={handlers.onChange}
    onOpenChange={handlers.onOpenChange}
    onClear={handlers.onClear}
    onBlur={handlers.onBlur}
    showSearch={{
      filter: () => true,
      searchValue: atLimit ? query : undefined,
      onSearch: handlers.onSearch
    }}
    tokenSeparators={withTokens ? handlers.split : undefined}
    components={editor !== 'default' ? { input: editor === 'textarea' ? 'textarea' : 'input' } : undefined}
  />
{/if}
<output id="query-events">{JSON.stringify(events)}</output>
<output id="query-owner">{JSON.stringify({ revision, value: value ?? null })}</output>
