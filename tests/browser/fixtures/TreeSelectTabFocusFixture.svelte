<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { ConfigProvider, TreeSelect, type TreeSelectInputContext } from '@woodger/antd';
  import { tabFocusCases, tabFocusNodes, type TreeSelectTabCase, type TreeSelectTabProfile }
    from '../tree-select/tree-select-tab-focus-driver';

  let { profile }: { profile: TreeSelectTabProfile } = $props();
  const settings: TreeSelectTabCase = $derived(tabFocusCases[profile]);
  let ownedQuery = $state(untrack(() => settings.queryOwner === 'reject' ? 'beta' : ''));
  let events = $state<unknown[][]>([]);

  /** Keeps the owner in charge of accepting the query reset. */
  function onSearch(query: string) {
    events.push(['search', query]);
    if (settings.queryOwner === 'accept') ownedQuery = query;
  }

  /** Exercises both key hooks and allows the owner to move focus into its popup. */
  function handleKey(event: KeyboardEvent, hook: 'input' | 'root') {
    if (event.key !== 'Tab') return;
    if (settings.cancel === hook) event.preventDefault();
    events.push([hook, event.shiftKey, event.defaultPrevented]);
    if (hook === 'root' && settings.popupFocus) {
      event.preventDefault();
      document.getElementById('tree-tab-footer')?.focus();
    }
  }
</script>

{#snippet replacement({ attributes, register }: TreeSelectInputContext)}
  <input {...attributes} {@attach register} />
{/snippet}
{#snippet popup(origin: Snippet)}
  {@render origin()}
  <button id="tree-tab-footer" type="button">Popup footer</button>
{/snippet}

<button id="tree-tab-before" type="button">Before</button>
<ConfigProvider theme={{ token: { motion: false } }}>
  <TreeSelect id="tree-tab-editor" defaultOpen open={settings.keepOpen} virtual={false}
    style={{ width: 260 }} treeData={tabFocusNodes} multiple={settings.multiple}
    treeCheckable={settings.checkable} popupRender={settings.popupFocus ? popup : undefined}
    components={settings.customInput ? { input: replacement } : undefined}
    showSearch={{
      searchValue: settings.queryOwner ? ownedQuery : undefined,
      autoClearSearchValue: settings.autoClear,
      onSearch
    }}
    onInputKeyDown={event => handleKey(event, 'input')}
    onKeyDown={event => handleKey(event, 'root')}
    onOpenChange={open => events.push(['open', open])}
    onChange={value => events.push(['change', value])}
    onBlur={() => events.push(['blur'])} />
</ConfigProvider>
<button id="tree-tab-after" type="button">After</button>
<output id="tree-tab-events">{JSON.stringify(events)}</output>
