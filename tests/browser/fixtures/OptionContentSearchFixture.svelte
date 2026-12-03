<script lang="ts">
  import { AutoComplete, ConfigProvider, Select, TreeSelect } from '@woodger/antd';
  import type { AutoCompleteItem, TreeSelectInputContext, TreeSelectNode } from '@woodger/antd';

  let { profile, initialQuery, authored = false }: {
    profile: string; initialQuery?: string; authored?: boolean;
  } = $props();
  const theme = { token: { motion: false } };
  const style = { width: '260px' };
  const heading = ['Café', ' ', [0, 'Desk', decorated], '!'] as const;
  const stocked = ['Stock', [decorated, false, null], ' after'] as const;
  const flat = ['Flat', 0] as const;
  const options: AutoCompleteItem[] = [
    { key: 'office', label: heading, options: [
      { value: 'needle-value', label: 'Alpha' }, { value: 'second', label: 'Beta' }
    ] },
    { value: 'stock', label: stocked },
    { value: 'plain', label: flat },
    { value: 'opaque', label: decorated }
  ];
  const treeData: TreeSelectNode[] = [
    { value: 'office', title: heading, children: [
      { value: 'needle-value', title: 'Alpha' }, { value: 'second', title: 'Beta' }
    ] },
    { value: 'stock', title: stocked },
    { value: 'plain', title: flat },
    { value: 'opaque', title: decorated }
  ];
  let optionFilterProp = $derived(profile === 'select-label' ? undefined : 'label');
</script>

{#snippet decorated()}<strong data-option-search-fragment>Decorated</strong>{/snippet}
{#snippet authoredInput(context: TreeSelectInputContext<HTMLInputElement>)}
  <input {...context.attributes} {@attach context.register} />
{/snippet}

<ConfigProvider {theme}>
  {#if profile === 'auto-complete'}
    <AutoComplete {options} {style} defaultValue={initialQuery} open virtual={false}
      showSearch={{ filterOption: true }} notFoundContent="No matches" aria-label="Option search" />
  {:else if profile === 'tree-select'}
    <TreeSelect {treeData} {style} open treeDefaultExpandAll virtual={false}
      components={authored ? { input: authoredInput } : undefined}
      showSearch={{ treeNodeFilterProp: 'title', searchValue: initialQuery }}
      notFoundContent="No matches" aria-label="Option search" />
  {:else}
    <Select {options} {style} mode={profile === 'select-tags' ? 'tags' : undefined} open virtual={false}
      showSearch={{ optionFilterProp, searchValue: initialQuery }} notFoundContent="No matches"
      aria-label="Option search" />
  {/if}
</ConfigProvider>
