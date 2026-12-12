<script lang="ts">
  import { untrack } from 'svelte';
  import { AutoComplete, ConfigProvider, type SelectConfig } from '@woodger/antd';
  import {
    providerSearchCommands, providerSearchOptions, providerSearchProfiles,
    type ProviderSearchCommand, type ProviderSearchProfile
  } from '../auto-complete/auto-complete-provider-search-driver';

  let { initialProfile }: { initialProfile?: ProviderSearchProfile; } = $props();
  const requested = new URLSearchParams(globalThis.location?.search).get('profile');
  const urlProfile = requested && Object.hasOwn(providerSearchProfiles, requested)
    ? requested as ProviderSearchProfile : 'sorting';
  const profile = untrack(() => initialProfile ?? urlProfile);
  const defaultValue = profile === 'sorting' ? 'gold' : profile === 'empty' ? undefined : 'seed';
  const components = profile === 'textarea' ? { input: 'textarea' } : undefined;
  const events: unknown[][] = [];
  const queries = new Set<string>();
  let searchValue = $state(profile === 'sorting' ? undefined : 'blue');
  let order = $state(-1);
  let local = $state<'inherit' | 'filter' | 'off'>('inherit');
  let record = $state('{}');

  /** Binds each comparator to the provider settings that created it. */
  function selectConfig(direction: number, searchValue: string | undefined): SelectConfig {
    return {
      showSearch: {
        searchValue,
        filterOption: true,
        optionFilterProp: ['alias', 'code'],
        filterSort(left, right, info) {
          queries.add(info.searchValue);
          return direction * (Number(Reflect.get(left, 'rank')) - Number(Reflect.get(right, 'rank')));
        },
        onSearch(value) { events.push(['search', value]); }
      }
    };
  }

  /** Changes the provider or the override while preserving the field instance. */
  function update(command: ProviderSearchCommand) {
    switch (command) {
      case 'ascending':
        order = 1;
        break;
      case 'local':
        local = 'filter';
        break;
      case 'inherit':
        local = 'inherit';
        break;
      case 'no-filter':
        local = 'off';
        break;
      case 'empty-query':
        searchValue = '';
        break;
      case 'gold-query':
        searchValue = 'gold';
        break;
      case 'release':
        searchValue = undefined;
        break;
    }
  }

  const select = $derived(selectConfig(order, searchValue));
  const localSearch = {
    filterOption: true,
    onSearch(value: string) { events.push(['local-search', value]); }
  };
  const showSearch = $derived(local === 'inherit' ? undefined
    : local === 'filter' ? localSearch : false);
</script>

<section id="auto-complete-provider-search-fixture">
  {#each providerSearchCommands as command}
    <button type="button" data-search-command={command} onclick={() => update(command)}>
      {command}
    </button>
  {/each}
  <button type="button" data-search-command="sample"
    onclick={() => record = JSON.stringify({ events, queries: [...queries].sort() })}>Read trace</button>
  <ConfigProvider {select} theme={{ token: { motion: false } }}>
    <AutoComplete id="provider-search-editor" aria-label="Provider search"
      {defaultValue} {components} {showSearch} options={providerSearchOptions}
      showAction={['focus']} virtual={false} transitionName="" style={{ width: 260 }}
      onChange={value => events.push(['change', value ?? null])}
      onSelect={value => events.push(['select', value])}
      onOpenChange={open => events.push(['open', open])} />
  </ConfigProvider>
  <output id="provider-search-record">{record}</output>
</section>
