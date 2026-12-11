<script lang="ts">
  import { flushSync, untrack } from 'svelte';
  import { ConfigProvider, Select } from '@woodger/antd';
  import {
    initialSearch, searchReleaseOptions, type SearchReleaseProfile
  } from '../select/select-search-release-driver';

  let { profile }: { profile: SearchReleaseProfile } = $props();
  const Field = Select<string, 'multiple' | 'tags' | undefined, { value: string; label: string }>;
  let query = $state<string | undefined>(untrack(() => initialSearch(profile)));
  let open = $state(true);
  let events = $state<unknown[][]>([]);

  /** Records proposed edits and exercises release within the callback when requested. */
  function onSearch(next: string) {
    events.push(['search', next]);
    if (profile === 'synchronous' && query !== undefined) {
      flushSync(() => { query = undefined; });
    }
  }

  const mode = $derived(profile === 'multiple' || profile === 'tags' ? profile : undefined);
  const showSearch = $derived({ searchValue: query, autoClearSearchValue: false, onSearch });
</script>

<ConfigProvider select={profile === 'tags' ? { showSearch } : undefined}
  theme={{ token: { motion: false } }}>
  <Field id="search-release-editor" options={searchReleaseOptions} {open}
    style={{ width: 260 }} transitionName="" virtual={false}
    {mode} defaultValue={mode ? ['cedar'] : undefined}
    components={profile === 'tags' ? { input: 'textarea' } : undefined}
    showSearch={profile === 'tags' ? undefined : showSearch}
    onActive={next => events.push(['active', next])}
    onChange={next => events.push(['change', next])}
    onOpenChange={next => events.push(['open', next])} />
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
