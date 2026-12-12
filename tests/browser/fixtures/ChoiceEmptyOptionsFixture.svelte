<script lang="ts">
  import { untrack } from 'svelte';
  import {
    Cascader, ConfigProvider, Select, TreeSelect, type SelectInputContext,
    type TreeSelectInputContext, type TreeSelectValue
  } from '@woodger/antd';
  import {
    choiceData, emptyOptionsCases,
    type ChoiceFamily, type EmptyOptionsCase, type EmptyOptionsProfile
  } from '../choice-empty-options-driver';

  let { family, profile }: { family: ChoiceFamily; profile: EmptyOptionsProfile } = $props();
  type Item = (typeof choiceData)[number];
  const Options = Select<Item['value'], 'multiple' | undefined, Item>;
  const Paths = Cascader<Item, boolean>;
  const Nodes = TreeSelect<TreeSelectValue, Item>;
  const settings: EmptyOptionsCase = $derived(emptyOptionsCases[profile]);
  let items = $state.raw(untrack(() => settings.empty ? [] : choiceData));
  let message = $state(false);
  let query = $state<string>();
  let events = $state<unknown[][]>([]);

  const showSearch = $derived({
    searchValue: query,
    autoClearSearchValue: settings.autoClearSearchValue,
    onSearch: (text: string) => events.push(['search', text])
  });
  const common = $derived({
    id: 'empty-options-editor', style: { width: 260 }, transitionName: '',
    open: settings.open, defaultOpen: settings.open === undefined && !settings.initiallyClosed,
    showSearch,
    notFoundContent: message ? 'No matches' : settings.fallback ?? null,
    onOpenChange: (open: boolean) => events.push(['open', open]),
    onBlur: () => events.push(['blur']),
    onChange: (value: unknown) => events.push(['change', value])
  });
</script>

{#snippet optionEditor({ attributes, register }: SelectInputContext<HTMLInputElement>)}
  <input {...attributes} {@attach register} />
{/snippet}
{#snippet treeEditor({ attributes, register }: TreeSelectInputContext<HTMLInputElement>)}
  <input {...attributes} {@attach register} />
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  {#if family === 'Cascader'}
    <Paths {...common} multiple={settings.multiple} options={items}
      components={settings.customInput ? { input: optionEditor } : undefined} />
  {:else if family === 'TreeSelect'}
    <Nodes {...common} multiple={settings.multiple} treeData={items} virtual={false}
      components={settings.customInput ? { input: treeEditor } : undefined} />
  {:else}
    <Options {...common} mode={settings.multiple ? 'multiple' : undefined} options={items}
      autoFocus={common.defaultOpen} virtual={false} onActive={key => events.push(['active', key])}
      components={settings.customInput ? { input: optionEditor } : undefined} />
  {/if}
  <button type="button" data-empty-options="load" onclick={() => items = choiceData}>Load</button>
  <button type="button" data-empty-options="empty" onclick={() => items = []}>Empty</button>
  <button type="button" data-empty-options="message" onclick={() => message = true}>Message</button>
  <button type="button" data-empty-options="hide" onclick={() => message = false}>Hide</button>
  <button type="button" data-empty-options="hold" onclick={() => query = 'z'}>Hold</button>
  <button type="button" data-empty-options="release" onclick={() => query = undefined}>Release</button>
</ConfigProvider>
<output id="empty-options-events">{JSON.stringify(events)}</output>
