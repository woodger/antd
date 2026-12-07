<script lang="ts">
  import { ConfigProvider, Masonry, type MasonryItemRenderer, type MasonryRenderInfo }
    from '@woodger/antd';
  import {
    createMasonryRendererItems, masonryRendererStyle, type MasonryRendererData
  } from '../masonry/masonry-item-render-driver';

  const initial = createMasonryRendererItems();
  let items = $state.raw(initial);
  let height = $state(20);
  let columns = $state(2);
  let alternate = $state(false);
  let report = $state<HTMLOutputElement>();
  const calls: unknown[] = [];
  const layouts: unknown[] = [];
  const theme = { token: { motion: false } };
  const baseRenderer: MasonryItemRenderer<MasonryRendererData> = {
    render: info => renderTile(info, 'base')
  };
  const alternateRenderer: MasonryItemRenderer<MasonryRendererData> = {
    render: info => renderTile(info, 'alternate')
  };

  function renderTile(info: MasonryRenderInfo<MasonryRendererData>, renderer: string) {
    const { key, data, index, column, height } = info;
    const children = Object.hasOwn(info, 'children') ? String(info.children) : 'absent';
    const originalData = initial.some(item => item.data === data);
    calls.push([renderer, typeof key, String(key), data.id, index, column, height ?? null,
      children, originalData]);

    const label = `${renderer} ${data.label} ${index}:${column}`;
    if (data.id === 'editor') return [label, [editor, grow, false]];
    if (data.id === 'side') return [label, [side, null, 0]];
    return renderer === 'alternate' ? 0 : label;
  }

  function reorder() {
    const [editor, side, ...rest] = initial;
    items = [side, editor, ...rest];
  }

  function publishTrace() {
    if (report) {
      report.textContent = JSON.stringify({ calls: calls.splice(0), layouts: layouts.splice(0) });
    }
  }
</script>

{#snippet editor()}<input
  data-render-editor
  aria-label="Masonry rendered draft"
  defaultValue="Initial draft"
  style:display="block"
  style:width="140px"
  style:height="24px"
  style:box-sizing="border-box"
/>{/snippet}
{#snippet grow()}<div data-render-grow style:height={`${height}px`}></div>{/snippet}
{#snippet side()}<strong data-render-side>{' badge'}</strong>{/snippet}

<section id="masonry-item-render">
  <button type="button" onclick={() => { height = 64; }}>Grow rendered cell</button>
  <button type="button" onclick={() => { columns = 1; }}>Use one column</button>
  <button type="button" onclick={reorder}>Reorder rendered cells</button>
  <button type="button" onclick={() => { alternate = true; }}>Replace item renderer</button>
  <button type="button" onclick={publishTrace}>Read Masonry trace</button>
  <output bind:this={report} hidden></output>

  <ConfigProvider {theme}>
    <Masonry {items} {columns} gutter={[12, 8]} fresh style={masonryRendererStyle}
      itemRender={alternate ? alternateRenderer : baseRenderer}
      onLayoutChange={items => layouts.push(items.map(item =>
        [typeof item.key, String(item.key), item.column, item.data.id]))} />
  </ConfigProvider>
</section>
