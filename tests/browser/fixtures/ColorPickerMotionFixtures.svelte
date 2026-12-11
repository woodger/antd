<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { ColorPicker, ConfigProvider } from '@woodger/antd';
  import { colorPickerMotionCases } from './color-picker-motion-cases';

  const query = new URLSearchParams(globalThis.location?.search);
  let { caseName = query.get('motion') ?? undefined, customContainer = false }: {
    caseName?: string;
    customContainer?: boolean;
  } = $props();
  const sample = untrack(() => colorPickerMotionCases.find(entry => entry.name === caseName)
    ?? colorPickerMotionCases[0]);
  const motion = sample.motion ?? true;
  const token = sample.duration ? { motion, motionDurationMid: sample.duration } : { motion };
  const theme = { token };
  let open = $state(Boolean(sample.initiallyOpen));
  let portal = $state<HTMLDivElement>();
  const requests = $state<boolean[]>([]);

  /** Accepts the visibility requested by the picker and records the callback order. */
  function changeOpen(next: boolean) {
    requests.push(next);
    open = next;
  }

  /** Lets the portal use the owner document until the fixture host is bound. */
  function getPopupContainer(trigger: HTMLElement) {
    return portal ?? trigger.ownerDocument.body;
  }
</script>

{#snippet draftPanel(panel: Snippet)}
  <input data-color-motion-draft aria-label="Palette draft" defaultValue="Initial draft" />
  {@render panel()}
{/snippet}

<ConfigProvider prefixCls={sample.rootPrefix} {theme}>
  <section id="color-picker-motion-fixture">
    <div class="motion-anchor">
      <ColorPicker {open} onOpenChange={changeOpen} destroyOnHidden={sample.destroy}
        defaultValue="#1677ff" panelRender={draftPanel} placement={sample.placement}
        prefixCls={sample.localPrefix} classNames={{ popup: { root: 'motion-audit-popup' } }}
        getPopupContainer={sample.portal || customContainer ? getPopupContainer : undefined}>
        <button type="button" data-color-motion-trigger>Toggle palette</button>
      </ColorPicker>
    </div>
    <div data-color-motion-portal bind:this={portal}></div>
    <output data-color-motion-requests>{JSON.stringify(requests)}</output>
  </section>
</ConfigProvider>

<style>
  .motion-anchor {
    position: absolute;
    left: 360px;
    top: 472px;
  }
</style>
