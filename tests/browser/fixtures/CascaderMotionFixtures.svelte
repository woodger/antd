<script lang="ts">
  import { untrack } from 'svelte';
  import { Cascader, ConfigProvider } from '@woodger/antd';
  import { cascaderMotionCases, cascaderMotionCss, cascaderMotionOptions } from './cascader-motion-cases';

  const query = new URLSearchParams(globalThis.location?.search);
  let { caseName = query.get('motion') ?? undefined }: { caseName?: string } = $props();
  const sample = untrack(() => cascaderMotionCases.find(entry => entry.name === caseName)
    ?? cascaderMotionCases[0]);
  let open = $state(sample.initialOpen ?? false);
  let transitionName = $state(sample.transitionName);
  let host = $state<HTMLDivElement>();
  const theme = sample.motion === undefined ? undefined : { token: { motion: sample.motion } };
  let settings = $derived({ animation: sample.animation, transitionName });

  function getContainer(trigger: HTMLElement) {
    return host ?? trigger.ownerDocument.body;
  }
</script>

<style>
  .motion-anchor {
    position: absolute;
    left: 140px;
    top: 320px;
    width: 240px;
  }

  .motion-popup-host {
    position: absolute;
    left: 20px;
    top: 100px;
  }
</style>

<svelte:head>{@html `<style>${cascaderMotionCss}</style>`}</svelte:head>

<ConfigProvider prefixCls={sample.prefix} {theme}>
  <section id="cascader-motion-fixture" data-cascader-motion-case>
    <button type="button" data-cascader-motion-open onclick={() => { open = true; }}>Open</button>
    <button type="button" data-cascader-motion-close onclick={() => { open = false; }}>Close</button>
    <button type="button" data-cascader-motion-rename
      onclick={() => { transitionName = 'audit-cascader-renamed'; }}>Rename transition</button>
    <div class="motion-anchor">
      <Cascader
        {...settings}
        prefixCls={sample.localPrefix}
        placement={sample.placement}
        options={cascaderMotionOptions}
        aria-label="Cascader motion"
        style="width:100%"
        showSearch
        popupMatchSelectWidth
        {open}
        onOpenChange={value => { open = value; }}
        classNames={{ popup: { root: 'motion-audit-popup' } }}
        getPopupContainer={sample.portal ? getContainer : undefined}
      >
        {#snippet popupRender(menu)}
          {@render menu()}
          <input data-motion-draft aria-label="Panel draft" defaultValue="Initial draft" />
        {/snippet}
      </Cascader>
    </div>
    <div class="motion-popup-host" bind:this={host}></div>
  </section>
</ConfigProvider>
