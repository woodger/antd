<script lang="ts">
  import { flushSync, untrack } from 'svelte';
  import { ConfigProvider, Select } from '@woodger/antd';
  import {
    searchReleaseOptions,
    searchReleaseProfiles,
    type SearchReleaseProfile,
    type SearchReleaseSettings
  } from '../select/select-search-release-driver';

  let { profile }: { profile: SearchReleaseProfile } = $props();
  const Field = Select<string, 'multiple' | 'tags' | undefined, { value: string; label: string }>;
  const settings = $derived<SearchReleaseSettings>(searchReleaseProfiles[profile]);
  let query = $state<string | undefined>(untrack(() => settings.initialQuery));
  let open = $state(untrack(() => settings.initialOpen ?? true));
  let events = $state<unknown[][]>([]);

  /** Records proposed edits and exercises release within the callback when requested. */
  function onSearch(next: string) {
    events.push(['search', next]);
    if (profile === 'synchronous' && query !== undefined) {
      flushSync(() => { query = undefined; });
    }
  }

  const showSearch = $derived({
    searchValue: query, autoClearSearchValue: settings.autoClearSearchValue, onSearch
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
  <Field id="search-release-editor" options={searchReleaseOptions} {open}
    style={{ width: 260 }} transitionName="" virtual={false}
    mode={settings.mode} defaultValue={settings.mode && !settings.withPlaceholder ? ['cedar'] : undefined}
    placeholder={settings.withPlaceholder ? prompt : undefined}
    components={settings.inherited ? { input: 'textarea' } : undefined}
    showSearch={settings.inherited ? undefined : showSearch}
    onActive={next => events.push(['active', next])}
    onBlur={() => events.push(['blur'])}
    onChange={next => events.push(['change', next])}
    {onOpenChange} />
</ConfigProvider>
<button type="button" data-search-command="hold:al" onclick={() => query = 'al'}>
  Control query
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
