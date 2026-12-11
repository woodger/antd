<script lang="ts">
  // Attaches the tooltip to the existing list item and describes the focusable rating control.
  import { untrack, type Snippet } from 'svelte';
  import { on } from 'svelte/events';
  import Tooltip, { provideTooltipAnchor } from '../tooltip/Tooltip.svelte';
  import type { TooltipProps } from '../tooltip/tooltip.types';

  let { anchor, options, children }: {
    anchor?: HTMLLIElement;
    options: string | Omit<TooltipProps, 'children'>;
    children?: Snippet;
  } = $props();

  const tooltip = $derived(typeof options === 'string' ? { title: options } : options);
  // Rate mounts a distinct branch for the authored trigger wrapper.
  const wrapped = untrack(() => Boolean(children));
  provideTooltipAnchor(wrapped ? { descriptionTarget } : {
    element: () => anchor,
    enabled: () => true,
    connectClick,
    descriptionTarget,
    standalone: true
  });

  /** Runs the Tooltip action at the list item after the radio button handles its rating click. */
  function connectClick(handler: (event: MouseEvent) => void) {
    return anchor ? on(anchor, 'click', handler) : () => {};
  }

  /** The radio is the keyboard target, while the list item supplies the popup geometry. */
  function descriptionTarget(star: Element) {
    return star.querySelector(':scope > button[role="radio"]');
  }
</script>

{#snippet empty()}{/snippet}
{#if children}
  <Tooltip {...tooltip} style={`display:contents;${tooltip.style ?? ''}`} {children} />
{:else}
  <Tooltip {...tooltip} children={empty} />
{/if}
