<script lang="ts">
  import { flushSync, untrack } from 'svelte';
  import {
    TreeSelect,
    type TreeSelectChangeInfo,
    type TreeSelectInputContext,
    type TreeSelectNode,
    type TreeSelectValue
  } from '@woodger/antd';

  let { mode, editor, reaction }: { mode: string; editor: string; reaction: string } = $props();
  const Field = TreeSelect<TreeSelectValue, TreeSelectNode>;
  let revision = $state(0);
  let mounted = $state(true);
  let open = $state<boolean>();
  let applied = false;
  let events = $state<unknown[][]>([]);
  const multiple = $derived(reaction === 'clear-switch-on-clear' && revision !== 0
    ? mode === 'single' : mode === 'multiple');
  const strict = $derived(mode === 'strict');
  const checkable = $derived(mode === 'checkable' || strict);
  const labeled = $derived(mode === 'labeled');
  const withTokens = $derived(reaction.includes('-token-'));
  const openProp = $derived(open ?? (reaction === 'type-open-on-search' ? false
    : reaction === 'erase-close-on-search' ? true : undefined));
  let value = $state<TreeSelectValue>(untrack(() => initialValue(mode, reaction)));
  const treeData = $derived([
    { value: 'r', title: 'Branch', marker: revision, children: [
      { value: 'a', title: 'Alpha', marker: revision },
      { value: 'b', title: 'Beta', marker: revision }
    ] },
    { value: 'z', title: 'Zeta', marker: revision }
  ]);
  const handlers = $derived(callbacks(revision));

  /** Seed the selected leaf or the strict-mode leaf and half-checked parent. */
  function initialValue(mode: string, reaction: string): TreeSelectValue {
    if (reaction === 'clear-query-only') return undefined;
    if (mode === 'labeled') return { value: 'a', label: 'Alpha' };
    if (mode === 'strict') {
      return [{ value: 'a', label: 'Alpha' }, { value: 'r', label: 'Branch', halfChecked: true }];
    }
    return mode === 'multiple' || mode === 'checkable' ? ['a'] : 'a';
  }

  /** Commit a single owner update within the named callback, including focus teardown. */
  function updateOwner(boundary: string, text?: string) {
    if (applied || !reaction.endsWith('-on-' + boundary)) {
      return;
    }
    if (reaction.startsWith('clear-') && ['search', 'split'].includes(boundary) && text !== '') {
      return;
    }
    if (reaction === 'erase-close-on-search' && text !== '') return;
    if (reaction.startsWith('type-token-') && boundary === 'split' && !text?.includes(';')) return;
    if (reaction.startsWith('type-token-') && boundary === 'search' && text !== '') return;

    applied = true;
    flushSync(() => {
      if (reaction === 'clear-switch-on-clear') value = mode === 'single' ? ['a'] : 'a';
      revision++;
      if (reaction === 'type-open-on-search') open = true;
      if (reaction === 'erase-close-on-search') open = false;
      if (reaction.includes('-remove-')) mounted = false;
    });
  }

  /** Bind each handler to its render revision so the test can tell which one was called. */
  function callbacks(ownerRevision: number) {
    return {
      // Capture the public value, labels, and triggerValue from the selection notification.
      onChange(next: TreeSelectValue, labels: unknown, extra: TreeSelectChangeInfo) {
        events.push(['change', ownerRevision, next ?? null, labels, extra.triggerValue ?? null,
          Object.hasOwn(extra, 'triggerValue')]);
        value = next;
        updateOwner('change');
      },
      // The owner can switch the value mode before the selection clear runs.
      onClear() {
        events.push(['clear', ownerRevision]);
        updateOwner('clear');
      },
      // The draft and its empty reset are reported by the search handler.
      onSearch(text: string) {
        events.push(['search', ownerRevision, text]);
        updateOwner('search', text);
      },
      // Track both immediate open and delayed close.
      onOpenChange(open: boolean) {
        events.push(['open', ownerRevision, open]);
        updateOwner('open');
      },
      // Tokenization can call into the owner before it clears the draft.
      split(text: string) {
        events.push(['split', ownerRevision, text]);
        updateOwner('split', text);
        return reaction === 'clear-token-split-empty' && text === '' ? ['part'] : text.split(';');
      },
      // Clear and tokenization must leave option callbacks quiet.
      onDeselect(value: string | number) {
        events.push(['deselect', ownerRevision, value]);
      },
      onSelect(value: string | number) {
        events.push(['select', ownerRevision, value]);
      },
      // Record blur delivered before a focused native field is detached.
      onBlur() {
        events.push(['blur', ownerRevision]);
      }
    };
  }

  /** Reject the insertion before the native editor replaces its displayed label. */
  function preventInsertion(event: InputEvent) {
    event.preventDefault();
  }
</script>

{#snippet authoredInput({ attributes, register }: TreeSelectInputContext)}
  <input {...attributes} data-authored-query {@attach register} />
{/snippet}

{#if mounted}
  <Field
    id="tree-query-owner"
    aria-label="Tree query"
    style={{ width: 250 }}
    {treeData}
    {value}
    {multiple}
    treeCheckable={checkable}
    treeCheckStrictly={strict}
    labelInValue={labeled}
    open={openProp}
    transitionName=""
    virtual={false}
    maxCount={reaction === 'clear-at-limit' ? 1 : undefined}
    allowClear={{ label: 'Clear values' }}
    onChange={handlers.onChange}
    onOpenChange={handlers.onOpenChange}
    onClear={handlers.onClear}
    onSelect={handlers.onSelect}
    onDeselect={handlers.onDeselect}
    onBlur={handlers.onBlur}
    onbeforeinput={reaction === 'type-cancel-beforeinput' ? preventInsertion : undefined}
    showSearch={{ filterTreeNode: false, onSearch: handlers.onSearch }}
    tokenSeparators={withTokens ? handlers.split : undefined}
    components={editor === 'input' ? { input: authoredInput } : undefined}
  />
{/if}
<output id="query-events">{JSON.stringify(events)}</output>
<output id="query-owner">{JSON.stringify({ revision, value: value ?? null })}</output>
