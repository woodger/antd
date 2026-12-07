<script lang="ts">
  import { Breadcrumb, ConfigProvider, enUS, type BreadcrumbItem, type BreadcrumbItemRenderer }
    from '@woodger/antd';
  import { breadcrumbRendererItems, breadcrumbRendererParams }
    from '../breadcrumb/breadcrumb-renderer-driver';

  let params = $state({ ...breadcrumbRendererParams });
  let mode = $state<'text' | 'empty' | 'authored'>('text');
  let reveal = $state(false);
  let events = $state<unknown[][]>([]);
  let submissions = $state(0);
  const theme = { token: { motion: false } };
  const items: BreadcrumbItem[] = breadcrumbRendererItems.map(item => item.key === 'menu' ? {
    ...item,
    menu: { ...item.menu, 'aria-label': 'Related pages', onClick: info => events.push(['command', info.key]) },
    dropdownProps: { trigger: 'click',
      onOpenChange: (open, info) => events.push(['open', open, info.source]) }
  } : item);

  const itemRender: BreadcrumbItemRenderer<typeof params> = {
    /** Supplies a native link, passive menu text, or a scalar result for each original item. */
    render(item, current) {
      switch (item.key) {
        case 0: return [home, [0, false]];
        case 'omitted': return reveal ? ['Recovered ', 0] : undefined;
        case 'menu': {
          if (mode === 'empty') return null;
          if (mode === 'authored') return [authoredMenu, [0, false]];
          return ['Project ', [current.id, false]];
        }
        case 'false': return false;
        case 'empty': return '';
        case 'array': return [];
        case 'last': return reveal ? null : 0;
      }
    }
  };
</script>

{#snippet home()}<a data-rendered-home href={`#workspace-${params.id}`}>Workspace {params.id}</a>{/snippet}
{#snippet authoredMenu()}<a data-rendered-menu href={`#authored-${params.id}`}>Authored project {params.id}</a>{/snippet}
{#snippet arrow()}<span data-value-arrow aria-hidden="true">+</span>{/snippet}

<section id="breadcrumb-renderer-owner">
  <button type="button" onclick={() => { params = { id: 42, group: 'r/d & q' }; }}>Update breadcrumb params</button>
  <button type="button" onclick={() => { mode = 'empty'; }}>Use empty title</button>
  <button type="button" onclick={() => { mode = 'authored'; }}>Use authored trigger</button>
  <button type="button" onclick={() => { reveal = true; }}>Reveal omitted item</button>
  <output id="breadcrumb-renderer-events">{JSON.stringify(events)}</output>
  <output id="breadcrumb-renderer-submissions">{submissions}</output>
  <form onsubmit={event => { event.preventDefault(); submissions += 1; }}>
    <ConfigProvider locale={enUS} {theme}>
      <Breadcrumb id="rendered-trail" aria-label="Rendered trail" {params} {items} {itemRender}
        dropdownIcon={arrow} styles={{ item: { outlineOffset: 5 }, separator: { outlineOffset: 2 } }} />
    </ConfigProvider>
    <button type="button">After rendered trail</button>
  </form>
</section>
