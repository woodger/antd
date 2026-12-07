<script lang="ts">
  import { ConfigProvider, Masonry } from '@woodger/antd';
  import type { MasonryItemType, MasonryKey, MasonryRenderInfo } from '@woodger/antd';

  let revision = $state(0);
  let height = $state(20);
  let layouts = $state<[MasonryKey, number, boolean][][]>([]);
  const layoutStyle = {
    width: 360,
    fontSize: 16,
    lineHeight: '20px'
  };

  const items = $derived<MasonryItemType<string>[]>([
    {
      key: 'editable', data: 'Editable fallback', column: 0,
      children: [`Item ${revision}: `, [0, label, draft, growing, false]]
    },
    { key: 'summary', data: 'Summary', column: 1, children: null },
    { key: 'next', data: 'Follower fallback', column: 0, children: follower },
    { key: 'empty', data: 'Empty fallback', column: 1, children: [] },
    { key: 'zero', data: 'Zero fallback', column: 1, children: 0 }
  ]);

  /** Records the original children shape and calculated column emitted by Masonry. */
  function recordLayout(next: (MasonryItemType<string> & { column: number; })[]) {
    layouts.push(next.map(item => [item.key, item.column, Array.isArray(item.children)]));
  }
</script>

{#snippet label()}<strong data-masonry-fragment="label">{' editable'}</strong>{/snippet}
{#snippet draft()}<input data-masonry-fragment="draft" aria-label="Masonry content draft"
  value="initial draft"
  style:display="block"
  style:width="140px"
  style:height="24px"
  style:box-sizing="border-box" />{/snippet}
{#snippet growing()}<div data-masonry-fragment="grow" style:height={`${height}px`}></div>{/snippet}
{#snippet follower()}<span data-masonry-fragment="next">Next item</span>{/snippet}
{#snippet fallback({ data, index, column }: MasonryRenderInfo<string>)}<span
  data-masonry-fragment="fallback">{data} {index}:{column}</span>{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  <main data-masonry-content-fixture>
    <button type="button" onclick={() => { revision = 1; }}>Replace Masonry content</button>
    <button type="button" onclick={() => { height = 64; }}>Grow Masonry content</button>
    <Masonry {items} columns={2} gutter={12} fresh style={layoutStyle} itemRender={fallback}
      onLayoutChange={recordLayout} />
    <output data-masonry-layout hidden>{JSON.stringify(layouts)}</output>
  </main>
</ConfigProvider>
