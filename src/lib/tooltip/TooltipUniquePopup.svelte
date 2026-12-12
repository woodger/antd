<script lang="ts">
  import '../style/base.css';
  import '../vendor/tooltip.css';
  import '../popup/overlay-motion.css';
  import '../vendor/overlay-color.css';
  // One native surface supplies a shared background for tooltips and cards. Content mounts in the
  // selected trigger's context. Changing owners reconnects only alignment.
  import { untrack } from 'svelte';
  import TooltipUniqueContent from './TooltipUniqueContent.svelte';
  import { connectInlineStyle } from '../style/inline-style.dom';
  import { serializeInlineStyleLayers } from '../style/inline-style.engine';
  import { resolveInlineStyleLayers } from '../style/inline-style-layers.engine';
  import { getPopupMotionStyle, useOverlayMotion } from '../popup/overlay-motion.svelte';
  import { createOverlayStyle } from '../popup/overlay-style.model.svelte';
  import { createPopupContainer } from '../popup/popup-container.model.svelte';
  import {
    connectPopup, isPopupFocusWithin, watchPortaledPopupLeave, type PopupConnection
  } from '../popup/popup.dom';
  import { notifyPopupClick } from '../popup/popup-ownership.dom';
  import PopupMask from '../popup/PopupMask.svelte';
  import { usePopupClick } from '../popup/popup-click.model.svelte';
  import { resolvePopupBodyOverride } from '../popup/popup-surface.engine';
  import { usePopupAlignmentClass } from '../popup/popup-alignment-class.model.svelte';
  import { getPopupPlacement } from '../popup/popup-position.engine';
  import { defaultTooltipContainer } from './tooltip.dom';
  import type { TooltipPosition } from './tooltip.engine';
  import { connectTooltipUniqueBackground } from './tooltip-unique-background.dom';
  import type { TooltipUnique, TooltipUniqueOwner } from './tooltip-unique.model.svelte';

  let { group }: { group: TooltipUnique; } = $props();
  let popup = $state<HTMLDivElement>();
  let background = $state<HTMLSpanElement>();
  let backgroundReady = $state(false);
  let shownOwner = $state.raw<TooltipUniqueOwner>();
  let layout = $state.raw<{ owner: TooltipUniqueOwner; position: TooltipPosition; }>();
  let connection: PopupConnection | undefined;
  let connectedOwner: TooltipUniqueOwner | undefined;
  let backgroundLayout: ReturnType<typeof connectTooltipUniqueBackground<TooltipUniqueOwner>> | undefined;

  const owner = $derived(group.owner);
  const view = $derived(owner?.view);
  const alignment = $derived(group.alignment ?? view);
  const overrides = $derived(group.surfaceOverrides);
  const bodyOverride = $derived(resolvePopupBodyOverride(overrides, owner !== undefined));
  const hasBackgroundClass = $derived(
    overrides && Object.hasOwn(overrides, 'uniqueContainerClassName')
  );
  const hasBackgroundStyle = $derived(
    overrides && Object.hasOwn(overrides, 'uniqueContainerStyle')
  );
  const backgroundClasses = $derived(hasBackgroundClass
    ? overrides?.uniqueContainerClassName : view?.backgroundClasses);
  const activeMask = $derived(group.activeMask);
  const alignmentClass = usePopupAlignmentClass(() => group.classFromAlignment);
  usePopupClick(() => popup, () => view?.onPopupClick);
  const tooltip = $derived(view?.kind === 'tooltip');
  const visible = $derived(Boolean(group.open && view?.available));
  const rootLayers = $derived(view?.rootLayers ?? []);
  const initialStyle = untrack(() => serializeInlineStyleLayers(rootLayers));
  const popupStyle = createOverlayStyle(() => [
    getPopupMotionStyle(motion.style, view?.zIndex),
    ...rootLayers
  ]);
  const motion = useOverlayMotion(() => popup, () => ({
    visible,
    forceRender: false,
    enabled: view?.motion ?? false,
    defaultName: view?.defaultMotionName,
    customName: view?.motionName,
    surface: group.surfaceOverrides,
    hiddenClassName: view && `${view.prefix}-hidden`,
    preparePosition: () => connection?.align(),
    afterOpenChange: settleVisibility
  }));
  const backgroundMotion = useOverlayMotion(() => background, () => ({
    visible,
    forceRender: false,
    enabled: view?.motion ?? false,
    defaultName: motion.direct ? view?.defaultMotionName : undefined,
    surface: group.surfaceOverrides,
    hiddenClassName: view && `${view.prefix}-unique-container-hidden`,
    background: true,
    afterOpenChange: settleBackground
  }));
  const painted = $derived(visible || motion.leaving);
  const backgroundOnly = $derived(!painted && backgroundMotion.leaving);
  const presented = $derived(painted || backgroundMotion.leaving);
  const moveBackground = $derived(motion.direct ? backgroundReady : group.ready);
  const portal = createPopupContainer(() => ({
    open: presented,
    reference: view?.anchor,
    getPopupContainer: defaultTooltipContainer,
    themeStyle: serializeInlineStyleLayers(rootLayers)
  }));
  const popupPortalAttributes = portal.prepareAttributes();
  const placement = $derived.by(() => {
    if (alignment && group.classFromAlignment) {
      return getPopupPlacement(alignment.placements, alignmentClass.alignment);
    }
    const position = layout?.owner === owner ? layout?.position : undefined;
    if (alignment?.sourceAlign) {
      const align = position?.sourceAlign;
      return align ? getPopupPlacement(alignment.placements, align) : undefined;
    }

    return group.open && position ? position.placement : alignment?.placement;
  });
  const placementClass = $derived(
    view && placement ? `${view.prefix}-placement-${placement}` : undefined
  );

  // After movement, restores ordinary geometry and allows the queued owner change.
  function settleVisibility(next: boolean) {
    if (next) {
      connection?.align();
    }
    else if (!backgroundMotion.leaving) {
      backgroundLayout?.stop();
    }
    group.settled(next);
  }

  // The shared background can finish its leave after the foreground callback.
  function settleBackground(next: boolean) {
    backgroundReady = next;
    if (!next && !motion.leaving) {
      backgroundLayout?.stop();
    }
  }

  function attachContainer(node: HTMLElement) {
    const update = connectInlineStyle(node);
    $effect(() => update(view?.containerLayers ?? []));
  }

  function attachBackground(node: HTMLElement) {
    const update = connectInlineStyle(node);
    let size: readonly (readonly [string, string])[] | undefined;
    let measuredOwner = $state.raw<TooltipUniqueOwner>();
    const geometry = connectTooltipUniqueBackground(
      node,
      () => Boolean(moveBackground && view?.motion),
      (width, height, selected: TooltipUniqueOwner) => {
        measuredOwner = selected;
        size = [['width', `${width}px`], ['height', `${height}px`]];
        applyStyle();
      }
    );
    backgroundLayout = geometry;
    $effect(applyStyle);
    $effect(geometry.syncMotion);

    return () => {
      geometry.destroy();
      backgroundLayout = undefined;
    };

    // Author container styles are applied above motion and the measured dimensions.
    function applyStyle() {
      // Alignment samples the old painted frame before applying an incoming owner's styles.
      if (measuredOwner && owner && measuredOwner !== owner) {
        return;
      }

      if (hasBackgroundStyle) {
        const layers = resolveInlineStyleLayers([
          size, backgroundMotion.style, overrides?.uniqueContainerStyle
        ]);
        update(layers);
        return;
      }

      update([size, backgroundMotion.style, ...(view?.containerLayers ?? [])]);
    }
  }

  export function getPopupElement() {
    return popup;
  }

  export function isShowing() {
    return owner !== undefined && owner === shownOwner;
  }

  export function forceAlign() {
    connection?.forceAlign();
  }

  $effect.pre(() => {
    const surface = popup;
    const next = owner;
    const previous = connectedOwner;
    if (surface && previous && previous !== next) {
      // Transfers focus before removing the previous owner's snippet.
      untrack(() => previous.view.onTransfer?.(surface));
    }
  });

  $effect(() => {
    const surface = popup;
    const current = owner;
    const selected = current?.view;
    const reference = selected?.anchor;
    const trigger = selected?.trigger;
    if (!surface || !current || !selected || !reference || !presented) {
      return;
    }

    const geometry = group.alignment ?? selected;
    shownOwner = undefined;
    let bounds: DOMRect | undefined;
    // Upstream computes right and bottom coordinates for a separate panel. The shared background
    // moves from its top-left corner and preserves the caller's placements.
    const placements = $derived(Object.fromEntries(
      Object.entries(geometry.placements).map(([key, align]) => [
        key, { ...align, dynamicInset: false }
      ])
    ));
    const disconnect = untrack(() => connectPopup(surface, reference, {
      trigger,
      preserveFocus: selected.kind === 'tooltip',
      maxWidth: selected.kind === 'dialog' ? '100vw' : undefined,
      get interactive() { return visible && group.owner === current; },
      get outsideEvents() { return selected.outsideEvents; },
      get outsidePointerPress() { return selected.outsidePointerPress; },
      get mask() { return Boolean(activeMask); },
      // The shared Trigger has no outside-press handler for its mask.
      maskClosable: false,
      get placement() { return geometry.placement; },
      get placementName() { return geometry.placementName; },
      get autoAdjustOverflow() { return selected.autoAdjustOverflow; },
      get sourcePlacement() { return selected.sourcePlacement; },
      get sourceAlign() { return geometry.sourceAlign; },
      get builtinPlacements() { return placements; },
      gap: () => selected.gap,
      pauseAlignment: () => motion.pauseAlignment || backgroundOnly,
      onDismiss: selected.onDismiss,
      isRelatedTarget: target => isPopupFocusWithin(surface, target),
      measurePopup: () => (bounds = surface.getBoundingClientRect()),
      applyPosition: position => {
        if (bounds && backgroundLayout) {
          backgroundLayout.position(position, bounds, popupStyle.position, current);
        }
        else {
          popupStyle.position(position);
        }
      },
      onPlacement: (_next, position) => {
        layout = { owner: current, position };
        alignmentClass.update(position.sourceAlign);
      },
      onVisibilityChange: next => {
        if (next) {
          shownOwner = current;
        }
        else if (shownOwner === current) {
          shownOwner = undefined;
          selected.onHidden?.();
        }
      }
    }));
    connection = disconnect;
    connectedOwner = current;

    return () => {
      connection = undefined;
      connectedOwner = undefined;
      disconnect(true);
    };
  });

  $effect(() => {
    const surface = popup;
    const current = owner;
    if (!surface || !visible || !current?.view.onHoverChange) {
      return;
    }

    const root = portal.getTarget()?.getRootNode() ?? surface.getRootNode();
    return watchPortaledPopupLeave(surface, root, () => {
      if (group.owner === current && visible) {
        current.view.onHoverChange?.(false);
      }
    });
  });
</script>

<style>
  [data-ant-tooltip-unique] {
    position: fixed;
    inset: auto;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    overflow: visible;
  }
  [data-ant-tooltip-unique][hidden], [data-ant-tooltip-unique]:not(:popover-open) { display: none; }
  [data-ant-tooltip-unique-background-only] {
    visibility: hidden !important;
  }
  [data-ant-tooltip-unique-background-only] > [data-ant-tooltip-unique-background] {
    visibility: visible;
  }
  [data-ant-tooltip-unique-content] {
    display: block;
    box-sizing: border-box;
    max-height: calc(100dvh - 16px);
    overflow: auto;
    overflow-wrap: anywhere;
    background: transparent !important;
    box-shadow: none !important;
  }
  [data-ant-tooltip-unique-background] {
    position: absolute;
    inset: 0 auto auto 0;
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    border-radius: var(--ant-border-radius);
    background: var(--ant-tooltip-unique-color, var(--ant-color-bg-spotlight));
    pointer-events: none;
    z-index: -1;
  }
  [data-ant-tooltip-unique-background][data-ant-tooltip-unique-sizing] {
    width: auto;
    height: auto;
    min-width: calc(var(--ant-border-radius, 6px) * 2 + var(--ant-size-popup-arrow, 16px));
    min-height: var(--ant-control-height, 32px);
    padding: calc(var(--ant-padding-sm, 12px) / 2) var(--ant-padding-xs, 8px);
  }
  [data-ant-popover] > [data-ant-tooltip-unique-background] {
    border-radius: var(--ant-border-radius-lg);
    background: var(--ant-tooltip-unique-color, var(--ant-color-bg-elevated));
  }
  [data-ant-popover][data-ant-custom-prefix] :global([data-ant-popover-title]) {
    min-width: min(var(--ant-popover-title-min-width), calc(100vw - 48px));
  }
  @media (prefers-reduced-motion: no-preference) {
    [data-ant-tooltip-unique-fade] {
      animation: tooltip-unique-fade var(--ant-motion-duration-mid, 0.2s) linear both;
    }
  }
  @keyframes tooltip-unique-fade {
    from { opacity: 0; }
    to { opacity: 1; }
  }
</style>

{#if view && activeMask}
  <PopupMask open={visible} prefix={view.prefix} {popup} container={portal.getTarget()}
    zIndex={view.zIndex} motion={activeMask.motion} motionEnabled={view.motion} />
{/if}<!-- svelte-ignore a11y_no_noninteractive_tabindex
  (Only the dialog receives a negative tabindex.) --><div {...popupPortalAttributes} bind:this={popup}
  id={view?.id}
  role={view?.kind ?? 'tooltip'}
  tabindex={tooltip ? undefined : -1}
  dir={view?.direction}
  aria-label={view?.ariaLabel}
  aria-labelledby={view?.ariaLabelledby}
  aria-describedby={view?.ariaDescribedby}
  aria-busy={view?.ariaBusy}
  popover="manual" hidden inert={motion.leaving || backgroundMotion.leaving || undefined}
  data-ant-tooltip-unique=""
  data-ant-tooltip-unique-background-only={backgroundOnly || undefined}
  data-ant-tooltip={tooltip ? '' : undefined}
  data-ant-popover={tooltip ? undefined : ''}
  data-ant-custom-prefix={view && view.prefix !== (tooltip ? 'ant-tooltip' : 'ant-popover') || undefined}
  data-ant-placement={placement}
  data-ant-overlay-motion={motion.zoom}
  class={[
    view?.rootClasses,
    placementClass,
    alignmentClass.className,
    view && `${view.prefix}-unique-controlled`,
    !backgroundOnly && motion.className
  ]}
  style={initialStyle} {@attach popupStyle.attach} {@attach portal}
  onpointerenter={event => {
    if (event.pointerType !== 'touch') view?.onHoverChange?.(true);
  }}
  onpointerleave={event => {
    if (event.pointerType !== 'touch'
      && !isPopupFocusWithin(event.currentTarget, event.relatedTarget)) {
      view?.onHoverChange?.(false);
    }
  }}
  onfocusin={event => view?.onFocusIn?.(event)}
  onfocusout={event => view?.onFocusOut?.(event)}
  onclick={notifyPopupClick}
  onanimationend={motion.end} ontransitionend={motion.end}>
  <span bind:this={background} data-ant-tooltip-unique-background="" aria-hidden="true"
    hidden={motion.direct && !backgroundMotion.renderContent || undefined}
    data-ant-tooltip-unique-sizing={tooltip && hasBackgroundStyle && !hasBackgroundClass || undefined}
    data-ant-overlay-motion={backgroundMotion.zoom}
    class={[
      backgroundClasses,
      view && `${view.prefix}-unique-container`,
      placementClass,
      alignmentClass.className,
      view && moveBackground && `${view.prefix}-unique-container-visible`,
      view && !motion.direct && !presented && `${view.prefix}-unique-container-hidden`,
      backgroundMotion.className
    ]}
    style:--ant-tooltip-unique-color={view?.presetBackground}
    {@attach attachBackground}
    onanimationend={backgroundMotion.end} ontransitionend={backgroundMotion.end}></span>
  {#key owner}{#if view && motion.renderContent}{#if bodyOverride}<TooltipUniqueContent
    context={owner?.context} content={bodyOverride.content} />
  {:else}<svelte:element this={tooltip ? 'span' : 'div'}
    data-ant-tooltip-unique-content=""
    data-ant-tooltip-container={tooltip ? '' : undefined}
    data-ant-popover-container={tooltip ? undefined : ''}
    data-ant-tooltip-unique-fade={view.motion || undefined}
    data-ant-overlay-color={view.customColor || undefined}
    tabindex={tooltip ? -1 : undefined}
    class={view.containerClasses}
    {@attach attachContainer}><TooltipUniqueContent
    context={owner?.context} content={view.content} />
  </svelte:element>{/if}{/if}{/key}
</div>
