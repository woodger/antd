<script lang="ts">
  // Adapts Slider's visibility and thumb refs to Tooltip. Each mounted handle tooltip owns its
  // captured point. The active range tooltip follows its current thumb without capturing hover.
  import { useConfig } from '../config-provider/config-context';
  import { getPopupEventPoint, type PopupPoint } from '../popup/popup-geometry.dom';
  import { getTooltipActions } from '../tooltip/tooltip.engine';
  import type { SliderTooltipConfig, TooltipPlacement } from '../tooltip/tooltip.types';
  import TooltipPopup from '../tooltip/TooltipPopup.svelte';

  let {
    options,
    anchor,
    trigger,
    ownerClassName,
    title,
    open,
    placement,
    trackHoverPoint = false,
    onDismiss,
    onHoverChange
  }: {
    options?: SliderTooltipConfig | false;
    anchor?: HTMLDivElement;
    trigger?: HTMLInputElement;
    ownerClassName: string;
    title: string;
    open: boolean;
    placement: TooltipPlacement;
    trackHoverPoint?: boolean;
    onDismiss: () => void;
    onHoverChange?: (hovered: boolean) => void;
  } = $props();

  const config = useConfig();
  const tooltip = $derived(options === false ? undefined : options);
  const actions = $derived(getTooltipActions(config.tooltip?.trigger ?? 'hover'));
  let anchorPoint = $state.raw<PopupPoint>();

  $effect(() => {
    const input = trigger;
    anchorPoint = undefined;
    if (!input || !trackHoverPoint) {
      return;
    }

    // Record entry even while alignPoint is false so a later update can use the same event.
    function captureEntry(event: PointerEvent) {
      if (actions.show.has('hover')) {
        anchorPoint = getPopupEventPoint(event);
      }
    }

    input.addEventListener('pointerenter', captureEntry);
    return () => input.removeEventListener('pointerenter', captureEntry);
  });
</script>

<TooltipPopup {title} {open} {anchor} describe={trigger} {trigger} {placement}
  {ownerClassName} alignPoint={tooltip?.alignPoint} {anchorPoint}
  arrow={options === false ? false : tooltip?.arrow}
  color={tooltip?.color} prefixCls={tooltip?.prefixCls} openClassName={tooltip?.openClassName}
  fresh={tooltip?.fresh} id={tooltip?.id} disabled={tooltip?.disabled}
  unique={tooltip?.unique} forceRender={tooltip?.forceRender} zIndex={tooltip?.zIndex}
  align={tooltip?.align} builtinPlacements={tooltip?.builtinPlacements}
  onPopupAlign={tooltip?.onPopupAlign} destroyOnHidden={tooltip?.destroyOnHidden}
  autoAdjustOverflow={tooltip?.autoAdjustOverflow}
  getPopupContainer={tooltip?.getPopupContainer || config.getPopupContainer}
  {onDismiss} {onHoverChange} />
