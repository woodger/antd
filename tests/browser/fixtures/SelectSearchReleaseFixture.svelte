<script lang="ts">
  import { flushSync, untrack } from 'svelte';
  import { ConfigProvider, Select } from '@woodger/antd';
  import {
    searchReleaseOptions,
    searchReleaseProfiles,
    styledSearchReleaseOptions,
    type SearchReleaseProfile,
    type SearchReleaseSettings
  } from '../select/select-search-release-driver';

  let { profile }: { profile: SearchReleaseProfile } = $props();
  const Field = Select<string, 'multiple' | 'tags' | undefined, { value: string; label: string }>;
  const settings = $derived<SearchReleaseSettings>(searchReleaseProfiles[profile]);
  const options = $derived(settings.selected ? styledSearchReleaseOptions : searchReleaseOptions);
  const defaultValue = $derived(settings.mode && !settings.withPlaceholder
    ? ['cedar'] : settings.selected);
  let query = $state<string | undefined>(untrack(() => settings.initialQuery));
  let open = $state(untrack(() => settings.initialOpen ?? true));
  let searchMode = $state<'enabled' | 'disabled' | 'unfiltered'>('enabled');
  let events = $state<unknown[][]>([]);

  /** Records proposed edits and exercises release within the callback when requested. */
  function onSearch(next: string) {
    events.push(['search', next]);
    if (profile === 'synchronous' && query !== undefined) {
      flushSync(() => { query = undefined; });
    }
  }

  const showSearch = $derived(searchMode !== 'disabled' && {
    searchValue: query,
    autoClearSearchValue: settings.autoClearSearchValue,
    filterOption: searchMode === 'unfiltered' ? false : undefined,
    onSearch
  });

  /** Records every request, including those the parent declines. */
  function onOpenChange(next: boolean) {
    events.push(['open', next]);
    if (settings.acceptOpenChange) open = next;
  }
</script>

{#snippet prompt()}<strong>Choose an option</strong>{/snippet}
<ConfigProvider select={settings.inherited ? { showSearch } : undefined}
  theme={{ token: { motion: false } }}>
  <Field id="search-release-editor" {options}
    open={settings.defaultOpen ? undefined : open}
    defaultOpen={settings.defaultOpen} autoFocus={settings.defaultOpen}
    style={{ width: 260 }} transitionName="" virtual={false}
    mode={settings.mode} {defaultValue} notFoundContent={settings.hideEmpty ? null : undefined}
    placeholder={settings.withPlaceholder ? prompt : undefined}
    components={settings.inherited ? { input: 'textarea' } : undefined}
    showSearch={settings.inherited ? undefined : showSearch}
    onActive={next => events.push(['active', next])}
    onBlur={() => events.push(['blur'])}
    onChange={next => events.push(['change', next])}
    {onOpenChange} />
</ConfigProvider>
<button type="button" data-search-command="disable" onclick={() => searchMode = 'disabled'}>
  Disable search
</button>
<button type="button" data-search-command="enable" onclick={() => searchMode = 'enabled'}>
  Enable search
</button>
<button type="button" data-search-command="unfilter" onclick={() => searchMode = 'unfiltered'}>
  Show all options
</button>
<button type="button" data-search-command="hold:al" onclick={() => query = 'al'}>
  Control query
</button>
<button type="button" data-search-command="hold:zz" onclick={() => query = 'zz'}>
  Control unmatched query
</button>
<button type="button" data-search-command="hold:" onclick={() => query = ''}>
  Control empty query
</button>
<button type="button" data-search-command="release" onclick={() => query = undefined}>
  Release query
</button>
<button type="button" data-search-command="close" onclick={() => open = false}>
  Close options
</button>
<button type="button" data-search-command="reopen" onclick={() => open = true}>
  Reopen options
</button>
<output id="search-release-events">{JSON.stringify(events)}</output>
