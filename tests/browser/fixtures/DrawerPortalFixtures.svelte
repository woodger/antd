<script lang="ts">
  import { ConfigProvider, Drawer } from '@woodger/antd';
  import { drawerAncestorClipCases } from './drawer-ancestor-clip-cases';
  import { drawerOverflowCases } from './drawer-overflow-cases';
  import { drawerPortalCases } from './drawer-portal-cases';
  import './drawer-portal.css';

  const params = new URLSearchParams(typeof window === 'undefined' ? '' : location.search);
  const name = params.get('sample') ?? 'inline-right';
  const ancestorClip = drawerAncestorClipCases.find(item => item.name === name);
  const entry = drawerPortalCases.find(item => item.name === name)
    ?? drawerOverflowCases.find(item => item.name === name)
    ?? ancestorClip;
  if (!entry) throw new Error('Unknown Drawer portal profile');

  const sample = entry;
  const localGetter = sample.mode === 'local' ? getContainer : undefined;
  const declaredContainer = sample.mode === 'inline' ? false : localGetter;
  const theme = { token: { motion: false } };
  let host = $state<HTMLDivElement>();
  let section = $state<HTMLDivElement>();
  let open = $state(false);
  let untrapped = $state(Boolean(sample.nonModal));
  let events = $state<string[]>([]);
  let initialWidth = $state<number>();

  /** Returns the connected host when the portal resolves its destination. */
  function getContainer() {
    return host ?? document.body;
  }

  /** Records the geometry exposed to the owner at the end of opening. */
  function settle(visible: boolean) {
    events.push(String(visible));
    if (visible) initialWidth = section?.closest('dialog')?.getBoundingClientRect().width;
  }
</script>

{#snippet panel()}
  <Drawer title="Portal Drawer" bind:open bind:panelRef={section}
    placement={sample.placement} size={sample.size} rootStyle={sample.style}
    getContainer={declaredContainer}
    focusable={untrapped ? { trap: false } : undefined}
    onClose={event => events.push(event.type)} afterOpenChange={settle}>
    <input aria-label="Drawer draft" value="Original draft" />
  </Drawer>
{/snippet}

{#snippet scene()}
  <div class="drawer-portal-frame" style={sample.frame}>
    {#if sample.scroll}<div class="drawer-portal-spacer"></div>{/if}
    <div class="drawer-portal-host" bind:this={host} style={sample.host}>
      {#if sample.mode === 'inline' || sample.mode === 'body'}{@render panel()}{/if}
    </div>
  </div>
{/snippet}

<section id="drawer-portal-fixture">
  {#if ancestorClip?.svgClip}
    <svg width="0" height="0" aria-hidden="true">
      <defs>
        <clipPath id="drawer-portal-clip" clipPathUnits="objectBoundingBox">
          <polygon points=".065,.18 .73,.1 .88,.7 .15,.58" />
        </clipPath>
      </defs>
    </svg>
  {/if}
  <button type="button" onclick={() => { open = true; }}>Open portal Drawer</button>
  <button type="button" onclick={() => { untrapped = !untrapped; }}>Toggle Drawer modality</button>
  <input aria-label="Drawer outside field" />
  <ConfigProvider {theme} getPopupContainer={sample.mode === 'provider' ? getContainer : undefined}>
    {#if sample.outer}
      <div class="drawer-portal-world" style={sample.outer}>{@render scene()}</div>
    {:else}
      {@render scene()}
    {/if}
    {#if sample.mode !== 'inline' && sample.mode !== 'body'}{@render panel()}{/if}
  </ConfigProvider>
  <output aria-label="Drawer portal events">{events.join(',')}</output>
  <output aria-label="Drawer width at open">{initialWidth}</output>
</section>
