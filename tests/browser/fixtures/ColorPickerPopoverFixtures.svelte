<script lang="ts">
  import { untrack } from 'svelte';
  import { ColorPicker, ConfigProvider, type PopoverSemanticProps } from '@woodger/antd';
  import {
    colorPickerClock, colorPickerHoverCases, colorPickerPopoverCases, colorPickerPopoverStyles as css
  } from './color-picker-popover-cases';

  const query = new URLSearchParams(globalThis.location?.search);
  let { caseName = query.get('provider') ?? undefined }: { caseName?: string; } = $props();
  const hoverCase = untrack(() => colorPickerHoverCases.find(entry => entry.name === caseName));
  const sample = untrack(() => colorPickerPopoverCases.find(entry => entry.name === caseName)
    ?? colorPickerPopoverCases[0]);
  let open = $state(!hoverCase);
  let revised = $state(false);
  const requests = $state<{ open: boolean; time: number; }[]>([]);
  const theme = { token: { motion: false, ...sample.tokens } };
  const localStyles = { popup: { root: css.localPopup }, popupOverlayInner: css.localContainer };

  /** Records the settings passed through the ColorPicker to its Popover semantic callback. */
  function popoverClasses({ props }: { props: PopoverSemanticProps }) {
    const colorRoot = typeof props.classNames === 'object' ? props.classNames.root : undefined;
    const centered = typeof props.arrow === 'object' ? props.arrow.pointAtCenter : undefined;
    const markers = [
      `pp-open-${String(props.open)}`,
      `pp-trigger-${String(props.trigger)}`,
      `pp-placement-${props.placement}`,
      `pp-center-${String(centered)}`,
      `pp-enter-${props.mouseEnterDelay}`,
      `pp-leave-${props.mouseLeaveDelay}`,
      `pp-has-palette-${Boolean(props.content && props.children)}`,
      `pp-has-color-class-${Boolean(colorRoot?.includes('cp-popup-local'))}`
    ];
    return {
      root: [...markers, revised ? 'pp-root-live' : 'pp-root'].join(' '),
      container: revised ? 'pp-container-live' : 'pp-container',
      arrow: 'pp-arrow', content: 'pp-content', title: 'pp-title'
    };
  }

  /** Resolves the live styles for each Popover slot. */
  function popoverStyles() {
    return {
      root: revised ? css.updatedRoot : css.popoverRoot,
      container: revised ? css.updatedContainer : css.container,
      arrow: revised ? css.updatedArrow : css.arrow,
      content: revised ? css.updatedContent : css.content,
      title: 'color:rgb(231,232,233)'
    };
  }

  /** Records requests with the fixture clock and accepts them in the owner. */
  function changeOpen(next: boolean) {
    requests.push({ open: next, time: Date.now() - colorPickerClock });
    open = next;
  }

  const popover = $derived(hoverCase && !hoverCase.popover ? undefined : {
    ...hoverCase?.popover,
    trigger: 'contextMenu' as const,
    arrow: revised ? { pointAtCenter: false } : sample.popoverArrow,
    class: 'pp-config',
    style: revised ? css.updatedStyle : css.popoverStyle,
    classNames: popoverClasses,
    styles: popoverStyles
  });
  const tooltip = {
    class: 'tt-config', style: css.tooltip, trigger: 'hover' as const,
    mouseEnterDelay: 0.02, mouseLeaveDelay: 0.03, arrow: false,
    classNames: { root: 'tt-root', container: 'tt-container', arrow: 'tt-arrow' },
    styles: { root: css.tooltip, container: css.tooltip, arrow: css.tooltip }
  };
</script>

<style>
  .anchor {
    position: absolute;
    left: 320px;
    top: 258px;
  }
  .outside {
    position: absolute;
    left: 870px;
    top: 40px;
  }
</style>

<ConfigProvider {popover} {tooltip} {theme} colorPicker={{
  arrow: sample.colorArrow, class: 'cp-config', style: css.colorTrigger,
  classNames: { popup: { root: 'cp-popup-provider' } },
  styles: { popup: { root: css.colorPopup } }
}}>
  <section id="color-picker-popover-fixture">
    <div class="anchor">
      <ColorPicker {open} defaultValue="#1677ff" trigger={hoverCase?.trigger}
        arrow={sample.localArrow} onOpenChange={changeOpen} style={css.trigger}
        rootClassName="cp-root-name" classNames={{ popup: { root: 'cp-popup-local' } }}
        styles={sample.localStyle === 'callback' ? () => localStyles
          : sample.localStyle === 'object' ? localStyles : undefined}
        data-color-provider-trigger="" />
    </div>
    <button class="outside" type="button" data-color-provider-update
      onclick={() => { revised = true; }}>Update provider</button>
    <output data-color-provider-requests>{JSON.stringify(requests)}</output>
  </section>
</ConfigProvider>
