<script module lang="ts">
  export type IdentityProfile = 'mixed' | 'empty' | 'separator' | 'loading';
</script>

<script lang="ts">
  import {
    Cascader, ConfigProvider, enUS, type CascaderOmittedTag, type CascaderTagInfo
  } from '@woodger/antd';

  type IdentityOption = {
    value: string | number | null;
    label: string;
    children?: IdentityOption[];
    isLeaf?: boolean;
  };

  let { profile, selected = false, maxTagCount }: {
    profile: IdentityProfile;
    selected?: boolean;
    maxTagCount?: number;
  } = $props();
  const theme = { token: { motion: false } };
  const cases: Record<IdentityProfile, IdentityOption[]> = {
    mixed: [{ value: 0, label: 'Numeric zero' }, { value: '0', label: 'Text zero' }],
    empty: [{ value: null, label: 'Null value' }, { value: '', label: 'Empty value' }],
    separator: [
      { value: 'north__RC_CASCADER_SPLIT__ridge', label: 'Joined Ridge' },
      { value: 'north', label: 'North', children: [{ value: 'ridge', label: 'Ridge' }] }
    ],
    loading: [
      { value: 0, label: 'Numeric branch', isLeaf: false },
      { value: '0', label: 'Text branch', isLeaf: false }
    ]
  };

  let loaded = $state(false);
  let events = $state<unknown[][]>([]);
  const options = $derived(loaded && profile === 'loading' ? [
    { ...cases.loading[0], children: [{ value: 'leaf', label: 'Loaded leaf' }] },
    cases.loading[1]
  ] : cases[profile]);
  const defaultValue = $derived(selected ? options.map(option => [option.value]) : undefined);
</script>

{#snippet tag(info: CascaderTagInfo)}
  {#if info.onClose}
    <span data-identity-tag={info.value}>
      {@render info.label()}<button type="button" onclick={info.onClose}>Remove</button>
    </span>
  {:else}
    {@render info.label()}
  {/if}
{/snippet}
{#snippet omitted(items: CascaderOmittedTag<IdentityOption>[])}
  {#each items as item}
    <span data-identity-omitted={item.value}>{item.label}</span>
  {/each}
{/snippet}

<ConfigProvider {theme} locale={enUS}>
  <Cascader id="identity" aria-label="Identity editor"
    {options} multiple {defaultValue} defaultOpen={selected} {maxTagCount}
    showCheckedStrategy={Cascader.SHOW_CHILD} tagRender={tag} maxTagPlaceholder={omitted}
    showSearch={{ onSearch: query => events.push(['search', query]) }}
    loadData={profile === 'loading' ? path => events.push(['load', path.at(-1)?.value]) : undefined}
    onOpenChange={next => events.push(['open', next])}
    onChange={(value, selected) => events.push([
      'change', value, selected.map(path => path.map(option => option?.label))
    ])} />
</ConfigProvider>
{#if profile === 'loading'}
  <button type="button" onclick={() => { loaded = true; }}>Resolve numeric branch</button>
{/if}
<output id="identity-events">{JSON.stringify(events)}</output>
