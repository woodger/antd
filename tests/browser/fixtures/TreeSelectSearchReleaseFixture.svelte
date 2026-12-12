<script lang="ts">
  import { flushSync, untrack } from 'svelte';
  import { ConfigProvider, TreeSelect, type TreeSelectValue } from '@woodger/antd';
  import {
    initialSelection, searchReleaseCases, searchReleaseNodes,
    type SearchReleaseCase, type SearchReleaseProfile
  } from '../tree-select/tree-select-search-release-driver';

  let { profile }: { profile: SearchReleaseProfile } = $props();
  const settings: SearchReleaseCase = $derived(searchReleaseCases[profile]);
  const Field = TreeSelect<TreeSelectValue, (typeof searchReleaseNodes)[number]>;
  let query = $state<string | undefined>(untrack(() => settings.initialQuery));
  let open = $state(untrack(() => settings.initialOpen ?? true));
  let searchMode = $state<'enabled' | 'disabled' | 'unfiltered'>('enabled');
  let events = $state<unknown[][]>([]);

  /** Commits the controlled-to-local transition during the input event when requested. */
  function onSearch(next: string) {
    events.push(['search', next]);
    if (settings.releaseInSearch && query !== undefined) {
      flushSync(() => { query = undefined; });
    }
  }

  const showSearch = $derived(searchMode !== 'disabled' && {
    searchValue: query,
    autoClearSearchValue: settings.autoClearSearchValue,
    filterTreeNode: searchMode === 'unfiltered' ? false : undefined,
    onSearch
  });
</script>

<ConfigProvider theme={{ token: { motion: false } }}>
  <Field id="tree-release-editor" {open} virtual={false} transitionName="" style={{ width: 260 }}
    treeData={searchReleaseNodes} multiple={settings.multiple} treeCheckable={settings.checkable}
    defaultValue={initialSelection(settings)} {showSearch}
    onChange={value => events.push(['change', value])}
    onOpenChange={value => events.push(['open', value])} />
</ConfigProvider>
<button type="button" data-tree-release="disable" onclick={() => searchMode = 'disabled'}>
  Disable search
</button>
<button type="button" data-tree-release="enable" onclick={() => searchMode = 'enabled'}>
  Enable search
</button>
<button type="button" data-tree-release="unfilter" onclick={() => searchMode = 'unfiltered'}>
  Show all nodes
</button>
<button data-tree-release="reopen" type="button" onclick={() => open = true}>Open tree</button>
<button data-tree-release="hold" type="button" onclick={() => query = ''}>Control query</button>
<button data-tree-release="release" type="button" onclick={() => query = undefined}>
  Release query
</button>
<output id="tree-release-events">{JSON.stringify(events)}</output>
