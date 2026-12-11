<script lang="ts">
  // The mask has its own motion and shares the popup's physical container.
  import { onMount } from 'svelte';
  import { on } from 'svelte/events';
  import { useCssMotion } from '../motion/css-motion.svelte';
  import { registerPopupMask } from './popup-ownership.dom';
  import type { PopupMaskOptions } from './popup-mask.types';

  let {
    open,
    prefix,
    popup,
    container,
    zIndex,
    forceRender = false,
    motion,
    motionEnabled = true
  }: {
    open: boolean;
    prefix: string;
    popup?: HTMLElement;
    container?: HTMLElement | ShadowRoot;
    zIndex?: number;
    forceRender?: boolean;
    motion?: PopupMaskOptions['maskMotion'];
    motionEnabled?: boolean;
  } = $props();

  let element = $state<HTMLDivElement>();
  let mounted = $state(false);
  let visited = $state(false);
  let reduced = $state(false);

  onMount(() => { mounted = true; });

  $effect.pre(() => {
    if (mounted && open) visited = true;
  });

  $effect(() => {
    const view = popup?.ownerDocument.defaultView;
    if (!view) return;

    const preference = view.matchMedia('(prefers-reduced-motion: reduce)');

    /** Shares the user's current motion preference with the mask controller. */
    function update() {
      reduced = preference.matches;
    }

    update();
    return on(preference, 'change', update);
  });

  const maskMotion = useCssMotion(() => popup, () => element, () => ({
    // Trigger forces appear for the mask and applies its phase classes.
    motion: { ...motion, motionAppear: true },
    visible: mounted && open,
    present: mounted && (open || visited || forceRender),
    enabled: motionEnabled && !reduced,
    settleWithoutAnimation: true
  }));

  /** Places the mask before the popup without calling the consumer's container getter twice. */
  function attachMask(node: HTMLDivElement) {
    const release = registerPopupMask(node, () => popup);
    const target = container;
    const next = popup?.parentNode === target ? popup : null;
    if (!target || node.parentNode === target && next === node.nextElementSibling) {
      return release;
    }

    const marker = node.ownerDocument.createComment('popup-mask');
    node.before(marker);
    target.insertBefore(node, next ?? null);

    /** Restores the logical position during retargeting and drops unused nodes on teardown. */
    return () => {
      release();
      if (marker.isConnected && node.isConnected) marker.after(node);
      else node.remove();
      marker.remove();
    };
  }
</script>

{#if mounted && (open || maskMotion.state.phase === 'leave')}
  <div bind:this={element} {@attach attachMask} aria-hidden="true"
    class={[`${prefix}-mask`, maskMotion.state.className]} style:z-index={zIndex}
    onanimationend={maskMotion.end} ontransitionend={maskMotion.end}></div>
{/if}
