<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import {
    ConfigProvider, Tree, TreeSelect, type TreeSelectChangeInfo, type TreeSelectLabel,
    type TreeSelectLabeledValue, type TreeSelectValue, type TreeTitleRenderer
  } from '@woodger/antd';
  import {
    readComputedLabel, readComputedRecords, readComputedValue,
    type ComputedTitleProfile
  } from '../tree/tree-computed-titles-data';

  interface Entry {
    code: number | string;
    caption: string | Snippet<[Entry]>;
    payload: { kind: string; revision: number; };
    'data-computed-node': string;
    rows?: readonly Entry[];
  }

  let { profile }: { profile: ComputedTitleProfile; } = $props();
  let revision = $state(1);
  let allTags = $state(false);
  let visible = $state(true);
  let events = $state<unknown[]>([]);
  let saved = $state.raw<TreeSelectLabel>();
  const data = $derived(createData(revision));
  const treeData = $derived([...data, { ...entry('own', 'own', revision), caption: ownTitle }]);
  const treeFields = { key: 'code', title: 'caption', children: 'rows' };
  const selectFields = { value: 'code', label: 'caption', children: 'rows' };
  const selected = ['outside', 0, 'rich', 'nil', 'blank'] as const;
  const defaults: TreeSelectValue = untrack(() => profile === 'single'
    ? { value: 0, label: 'Supplied 0' }
    : profile === 'labeled' ? selected.map(value => ({ value, label: `Supplied ${value}` }))
    : selected);
  const theme = { token: { motion: false } };

  /** Готовит исходную запись с полями, отличными от стандартных полей Tree. */
  function entry(code: number | string, kind: string, revision: number): Entry {
    return {
      code, caption: `Raw ${kind}`, payload: { kind, revision }, 'data-computed-node': kind
    };
  }

  /** Связывает rich и nil через пользовательское поле дочерних записей. */
  function createData(revision: number) {
    return [
      entry(0, 'zero', revision),
      { ...entry('rich', 'rich', revision), rows: [entry('nil', 'nil', revision)] },
      entry('blank', 'blank', revision),
      entry('false', 'false', revision),
      entry('absent', 'absent', revision)
    ];
  }

  const renderer: TreeTitleRenderer<Entry> = {
    render(node) {
      const { kind, revision } = node.payload;
      switch (kind) {
        case 'zero': return revision === 1 ? 0 : 7;
        case 'rich': return [`Rich ${revision} `, [false, 0, revision === 1 ? firstGlyph : nextGlyph]];
        case 'nil': return null;
        case 'blank': return '';
        case 'false': return false;
        case 'own': return 'Shared title';
        default: return undefined;
      }
    }
  };

  /** Сохраняет отдаваемую приложению подпись отдельно от текущего рендера поля. */
  function change(values: TreeSelectValue, labels: TreeSelectLabel[] | null, extra: TreeSelectChangeInfo) {
    events.push(['change', readComputedValue(values), labels?.map(readComputedLabel) ?? null,
      extra.triggerValue ?? null]);

    if (!saved && Array.isArray(values)) {
      if (labels) {
        saved = labels[values.indexOf('rich')];
      }
      else {
        const rich = values.find(item => typeof item === 'object' && item.value === 'rich');
        if (typeof rich === 'object') {
          saved = rich.label;
        }
      }
    }
  }
</script>

{#snippet firstGlyph()}<em data-computed-glyph="1">Glyph</em>{/snippet}
{#snippet nextGlyph()}<em data-computed-glyph="2">Glyph</em>{/snippet}
{#snippet ownTitle(node: Entry)}Own {node.code}{/snippet}
{#snippet summary(records: TreeSelectLabeledValue[])}
  <span data-computed-summary={JSON.stringify(readComputedRecords(records))}>Summary</span>
{/snippet}
{#snippet renderSaved(label: TreeSelectLabel)}
  {#if typeof label === 'function'}{@render label()}
  {:else if typeof label === 'string' || typeof label === 'number'}{label}
  {:else if Array.isArray(label)}{#each label as child}{@render renderSaved(child)}{/each}{/if}
{/snippet}

<button id="computed-titles-revise" type="button" onclick={() => { revision++; }}>
  Update nodes
</button>
<button id="computed-titles-expand-tags" type="button" onclick={() => { allTags = true; }}>
  Show all selected values
</button>
<button id="computed-titles-unmount" type="button" onclick={() => { visible = false; }}>
  Remove control
</button>
<output id="computed-titles-revision" hidden>{revision}</output>
<output id="computed-titles-events" hidden>{JSON.stringify(events)}</output>
<div data-computed-saved hidden>{@render renderSaved(saved)}</div>
<ConfigProvider {theme}>
  {#if visible && profile === 'tree'}
    <section data-computed-tree>
      <Tree
        aria-label="Computed titles"
        treeData={treeData}
        fieldNames={treeFields}
        titleRender={renderer}
        defaultExpandAll
        virtual={false}
        motion={false}
        onSelect={(keys, info) => {
          events.push(['tree', keys, info.node.code, info.node.payload.kind]);
        }}
      />
    </section>
  {:else if visible}
    <section data-computed-selection style="width:500px">
      <TreeSelect
        aria-label="Computed selection"
        treeData={data}
        fieldNames={selectFields}
        treeTitleRender={renderer}
        defaultValue={defaults}
        labelInValue={profile !== 'plain'}
        multiple={profile !== 'single'}
        maxTagCount={allTags ? undefined : 2}
        maxTagPlaceholder={summary}
        treeDefaultExpandAll
        virtual={false}
        showSearch
        onChange={change}
        onSelect={(key, node) => { events.push(['select', key, node?.payload.kind]); }}
      />
    </section>
  {/if}
</ConfigProvider>
