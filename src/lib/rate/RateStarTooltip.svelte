<script lang="ts">
  // Attaches the tooltip to the existing list item and describes the focusable rating control.
  import { untrack } from 'svelte';
  import { on } from 'svelte/events';
  import { createPopupOpenState } from '../popup/popup-open.model.svelte';
  import Tooltip, { provideTooltipAnchor } from '../tooltip/Tooltip.svelte';
  import { connectTooltipDescription } from '../tooltip/tooltip.dom';
  import type { TooltipProps } from '../tooltip/tooltip.types';

  let { anchor, options }: {
    anchor?: HTMLLIElement;
    options: string | Omit<TooltipProps, 'children'>;
  } = $props();

  const tooltip = $derived(typeof options === 'string' ? { title: options } : options);
  const openState = createPopupOpenState(
    () => tooltip.open, untrack(() => tooltip.defaultOpen ?? false)
  );
  provideTooltipAnchor({
    element: () => anchor,
    enabled: () => true,
    connectClick,
    connectDescription,
    useWrapperDefaults: true,
    getSemanticProps: () => ({ open: tooltip.open })
  });

  /** Runs the Tooltip action at the list item after the radio button handles its rating click. */
  function connectClick(handler: (event: MouseEvent) => void) {
    return anchor ? on(anchor, 'click', handler) : () => {};
  }

  /** The radio is the keyboard target, while the list item supplies the popup geometry. */
  function connectDescription(id: string) {
    const button = anchor?.querySelector(':scope > button[role="radio"]');
    return button ? connectTooltipDescription(button, id) : () => {};
  }

  /** Updates local visibility before publishing a request to the tooltip owner. */
  function changeOpen(next: boolean) {
    const notify = tooltip.onOpenChange;
    openState.setLocal(next);
    notify?.(next);
  }
</script>

{#snippet empty()}{/snippet}
<Tooltip {...tooltip} open={openState.value} onOpenChange={changeOpen} children={empty} />
