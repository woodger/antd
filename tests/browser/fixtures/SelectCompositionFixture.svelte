<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Select, TreeSelect, enUS } from '@woodger/antd';
  import { compositionOptions, compositionProfiles } from '../select/select-composition-driver';

  const SelectField = Select<string, 'multiple' | 'tags' | undefined>;
  const params = new URLSearchParams(globalThis.location?.search);
  const profile = compositionProfiles.find(item => item.id === params.get('profile'))
    ?? compositionProfiles[0];
  const treeData = compositionOptions.map(({ value, label }) => ({ value, title: label }));
  let mounted = $state(true);
  let events = $state<unknown[][]>([]);
  let query = $state(profile.initialQuery ?? '');
  const showSearch = $derived({
    optionFilterProp: 'label', onSearch,
    ...(profile.controlled ? { searchValue: query } : {})
  });

  /** Records the query and accepts it for the controlled profile. */
  function onSearch(next: string) {
    events.push(['search', next]);
    if (profile.controlled && (next !== '' || profile.initialQuery === undefined)) query = next;
  }

  /** Exercises the native handler contract before Select processes the completed composition. */
  function oncompositionend(event: CompositionEvent) {
    if (params.has('prevent')) event.preventDefault();
    if (params.has('remove')) flushSync(() => { mounted = false; });
  }
</script>

<section id="select-composition-fixture">
  <ConfigProvider theme={{ token: { motion: false } }} locale={enUS}>
    {#if mounted}
      {#if profile.tree}
        <TreeSelect aria-label="Composition editor" defaultValue={profile.selected}
          {treeData} virtual={false} showSearch={{ treeNodeFilterProp: 'title', searchValue: query, onSearch }}
          onOpenChange={open => { events.push(['open', open]); }}
          onChange={value => { events.push(['change', value]); }} />
      {:else}
        <SelectField aria-label="Composition editor" mode={profile.mode} defaultValue={profile.selected}
          components={profile.textarea ? { input: 'textarea' } : undefined}
          options={compositionOptions} virtual={false} {showSearch} {oncompositionend}
          onOpenChange={open => { events.push(['open', open]); }}
          onChange={value => { events.push(['change', value]); }} />
      {/if}
    {/if}
  </ConfigProvider>
  <output id="select-composition-events">{JSON.stringify(events)}</output>
</section>
