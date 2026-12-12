<script lang="ts">
  import { ConfigProvider, Tabs, type TabsMoreAlign, type TabsMoreProps } from '@woodger/antd';
  import {
    tabsMorePortalCases,
    tabsMorePortalCss,
    tabsMorePortalStage,
    tabsMorePortalWrapText
  } from './tabs-more-portal-cases';
  import './tabs-more-position.css';

  const params = new URLSearchParams(typeof window === 'undefined' ? '' : location.search);
  const name = params.get('sample') ?? 'plain';
  const entry = tabsMorePortalCases.find(value => value.name === name);
  if (!entry) throw new Error('Missing Tabs portal geometry case');

  const sample = entry;
  const theme = { cssVar: { key: 'tabs-more-position' }, token: { motion: params.has('motion') } };
  const items = Array.from({ length: 10 }, (_, index) => ({
    key: String(index), label: `Tab ${index + 1}`
  }));
  let target = $state<HTMLDivElement>();
  let secondTarget = $state<HTMLDivElement>();
  let retargeted = $state(false);
  let aligned = $state<TabsMoreAlign>();
  let calls = $state(0);
  let beforePaint = $state<HTMLOutputElement>();
  let selected = $state('0');
  const width = sample.wrap ? undefined : `width:${sample.width ?? 180}px;`;
  const retarget = params.has('retarget');
  const transitionName = params.get('transition');
  const autoDestroy = params.has('destroy');
  const more: TabsMoreProps = {
    icon: 'Position More',
    trigger: 'click',
    ...sample.more,
    ...(transitionName ? { transitionName } : {}),
    ...(autoDestroy ? { autoDestroy } : {}),
    getPopupContainer: () => (retargeted ? secondTarget : target) ?? document.body,
    popupRender: sample.menu ? undefined : content,
    onPopupAlign: rememberAlignment
  };

  /** Records the alignment and optionally measures the live panel before its next paint. */
  function rememberAlignment(node: HTMLDivElement, value: TabsMoreAlign) {
    aligned = value;
    calls += 1;
    if (!beforePaint?.hasAttribute('data-capture')) return;

    const { x, y, width, height } = node.getBoundingClientRect();
    beforePaint.value = JSON.stringify({ x, y, width, height });
    beforePaint.removeAttribute('data-capture');
  }
</script>

{#snippet content()}
  <div class="position-content" data-position-content tabindex="-1" role="group"
    aria-label="Position overlay" style={width} data-wrap={sample.wrap || undefined}>
    <input aria-label="Position draft" value="Position draft" />
    <button type="button">Position command</button>
    {#if sample.wrap}<p>{tabsMorePortalWrapText}</p>{/if}
  </div>
{/snippet}

<svelte:head>
  {@html `<style>${tabsMorePortalCss}</style>`}
</svelte:head>

<div id="tabs-more-portal-fixture">
  <div class="position-canvas"></div>
  <div style={sample.frame}>
    <div class="position-container" bind:this={target} style={sample.portal} data-portal="first">
      {#if sample.scroll || retarget}<div style="height:560px;"></div>{/if}
    </div>
    {#if retarget}
      <div class="position-container" bind:this={secondTarget} data-portal="second"
        style="
          left:365px;
          top:220px;
          overflow:auto;
          transform:scale(.86,1.14);
        ">
        <div style="height:560px;"></div>
      </div>
    {/if}
  </div>
  <div class="position-stage" style={sample.stage ?? tabsMorePortalStage}>
    <ConfigProvider direction={sample.rtl ? 'rtl' : 'ltr'} {theme}>
      <Tabs id="tabs-more-position-main" {items} {more}
        classNames={{ popup: { root: 'position-arrow-custom motion-audit-popup' } }}
        onChange={key => { selected = key; }} />
    </ConfigProvider>
  </div>
  <output aria-label="Tabs portal alignment">{JSON.stringify(aligned ?? null)}</output>
  <output aria-label="Tabs portal alignment calls">{calls}</output>
  <output bind:this={beforePaint} aria-label="Tabs portal box before alignment"></output>
  <output aria-label="Tabs portal active key">{selected}</output>
  {#if retarget}
    <button type="button" onclick={() => { retargeted = true; }}>Change tabs portal</button>
  {/if}
</div>
