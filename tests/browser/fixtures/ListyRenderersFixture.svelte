<script lang="ts">
  import {
    ConfigProvider, Listy, type ListyGroup, type ListyItemRenderer, type ListyRef
  } from '@woodger/antd';
  import {
    listyRendererGroupText, listyRendererHeight, listyRendererItemText, listyRendererOptions,
    listyRendererRows, listyRendererStyles, type ListyRendererGroup, type ListyRendererProfile,
    type ListyRendererRow
  } from '../listy/listy-renderers-driver';

  let { profile }: { profile: ListyRendererProfile; } = $props();
  const options = $derived(listyRendererOptions(profile));
  let updated = $state(false);
  let list = $state<ListyRef>();
  const items = $derived(listyRendererRows(updated));
  const itemRender = $derived.by((): ListyItemRenderer<ListyRendererRow> => {
    const current = items;
    return {
      render(item, index) {
        const label = listyRendererItemText(item, index, current[index] === item);
        return [label, [item.id === 0 ? 0 : false, null, item.id === 0 ? editor : undefined]];
      }
    };
  });
  const group = $derived.by((): ListyGroup<ListyRendererRow, ListyRendererGroup> | undefined => {
    if (!options.grouped) {
      return undefined;
    }

    const current = items;
    return {
      key: item => item.team,
      title: {
        render(key, members) {
          const original = members.every(item => current.includes(item));
          return [listyRendererGroupText(key, members, original), key === '' ? 0 : false];
        }
      }
    };
  });

  /** Reaches rows that have no rendered nodes in the initial virtual window. */
  function scroll() {
    list?.scrollTo(options.grouped ? { groupKey: 'last', align: 'top', offset: -18 }
      : { key: 16, align: 'top' });
  }
</script>

{#snippet editor()}
  <input aria-label="Row draft" value="Initial row draft" />
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  <button type="button" onclick={() => updated = !updated}>Update rendered list</button>
  <button type="button" onclick={scroll}>Scroll rendered list</button>
  <Listy {items} rowKey="id" rootClassName="listy-render-audit" {itemRender}
    {group} bind:ref={list} virtual={options.virtual} sticky={options.sticky}
    height={listyRendererHeight} styles={listyRendererStyles} />
</ConfigProvider>
