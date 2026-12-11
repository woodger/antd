<script lang="ts">
  import { Cascader, ConfigProvider, Select, TreeSelect, type CascaderContent, type RenderEmptyContent } from '@woodger/antd';
  import type { TagProducerFamily } from '../select/tag-producer-driver';

  let { family, responsive }: { family: TagProducerFamily; responsive: boolean } = $props();
  const theme = { token: { motion: false } };
  const values = ['a', 'b', 'c'];
  const paths = values.map(value => ['group', value]);
  const options = values.map((value, index) => ({ value, label: ['Alpha', 'Beta', 'Gamma'][index] }));
  const pathOptions = [{ value: 'group', label: 'Group', children: options }];
  const treeData = options.map(({ value, label }) => ({ value, title: label }));
  const reports: (string | number)[][] = [];
  let snapshot = $state.raw<(string | number)[]>([]);
  let count = $state(1);
  let width = $state<number>();
  let revised = $state(false);
  let changes = $state(0);
  const maxTagPlaceholder = { render: renderOverflow };
  const selectOptions = $derived(options.map(option => option.value === 'b'
    ? { ...option, label: revised ? revisedBeta : beta } : option));
  const shared = $derived({
    'aria-label': 'Computed placeholder', classNames: { root: 'placeholder-control' },
    maxTagCount: responsive ? 'responsive' as const : count, maxTagPlaceholder,
    style: { width: width ?? (responsive ? 170 : 330) },
    onChange: () => { changes += 1; }
  });

  /** Composes the omitted records' actual labels and records the data from each render. */
  function renderOverflow(omitted: { value: string | number; label?: unknown }[]): RenderEmptyContent {
    reports.push(omitted.map(item => item.value));
    const labels = omitted.map(item => item.label as RenderEmptyContent);
    const separatedLabels = labels.flatMap((label, index) => index ? [', ', label] : [label]);
    return [marker, separatedLabels];
  }

  /** Allows fixture controls to change props without taking focus from the combobox. */
  function keepFocus(event: MouseEvent) {
    event.preventDefault();
  }
</script>

{#snippet beta()}<strong data-omitted-authored>Authored beta</strong>{/snippet}
{#snippet revisedBeta()}<strong data-omitted-authored>Revised beta</strong>{/snippet}
{#snippet marker()}<span data-computed-placeholder>{'Hidden: '}</span>{/snippet}
{#snippet displayPath(labels: CascaderContent[])}
  {#if labels[1] === 'Beta'}{@render beta()}{:else}{labels[1]}{/if}
{/snippet}
{#snippet revisedPath(labels: CascaderContent[])}
  {#if labels[1] === 'Beta'}{@render revisedBeta()}{:else}{labels[1]}{/if}
{/snippet}
{#snippet title(node: typeof treeData[number])}
  {#if node.value === 'b'}{@render beta()}{:else}{node.title}{/if}
{/snippet}
{#snippet revisedTitle(node: typeof treeData[number])}
  {#if node.value === 'b'}{@render revisedBeta()}{:else}{node.title}{/if}
{/snippet}

<section style:padding="80px">
  <button type="button" onmousedown={keepFocus} onclick={() => { count = 3; }}>Show all tags</button>
  <button type="button" onmousedown={keepFocus} onclick={() => { count = 0; }}>Hide all tags</button>
  <button type="button" onmousedown={keepFocus} onclick={() => { revised = true; }}>Replace labels</button>
  <button type="button" onmousedown={keepFocus} onclick={() => { width = 650; }}>Widen control</button>
  <button type="button" onmousedown={keepFocus} onclick={() => {
    snapshot = reports.at(-1) ?? [];
  }}>Read omitted values</button>
  <ConfigProvider {theme}>
    {#if family === 'select'}
      <Select {...shared} options={selectOptions} mode="multiple" defaultValue={values} />
    {:else if family === 'cascader'}
      <Cascader {...shared} options={pathOptions} multiple defaultValue={paths}
        showCheckedStrategy={Cascader.SHOW_CHILD} displayRender={revised ? revisedPath : displayPath} />
    {:else}
      <TreeSelect {...shared} {treeData} multiple defaultValue={values}
        treeTitleRender={revised ? revisedTitle : title} />
    {/if}
  </ConfigProvider>
  <output id="tag-placeholder-omitted" hidden>{JSON.stringify(snapshot)}</output>
  <output id="tag-placeholder-changes" hidden>{changes}</output>
</section>
