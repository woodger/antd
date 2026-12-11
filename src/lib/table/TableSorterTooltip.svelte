<script lang="ts">
  // Attaches the shared Tooltip to an existing sort control. The anchor context belongs to this
  // tooltip alone.
  import { untrack } from 'svelte';
  import { createPopupOpenState } from '../popup/popup-open.model.svelte';
  import Tooltip, { provideTooltipAnchor } from '../tooltip/Tooltip.svelte';
  import type { TableSorterTooltipProps } from './table.types';

  let { anchor, description, disabled, options, connectClick, connectDescription }: {
    anchor?: HTMLElement;
    description: string;
    disabled: boolean;
    options?: TableSorterTooltipProps;
    connectClick: (handler: (event: MouseEvent) => void) => () => void;
    connectDescription?: (id: string) => () => void;
  } = $props();

  let releasedContent = $state(false);
  const openState = createPopupOpenState(
    () => options?.open ?? undefined,
    untrack(() => options?.defaultOpen ?? false),
    () => {
      if (!disabled) {
        releasedContent = true;
      }
    }
  );
  const open = $derived(!disabled && openState.value);
  const popupProps = $derived({ title: description, ...options });

  provideTooltipAnchor({
    element: () => anchor,
    enabled: () => !disabled,
    connectClick: handler => connectClick(handler),
    get connectDescription() { return connectDescription; },
    clearLocalOpen: () => openState.setLocal(false),
    get prepareHiddenPopup() { return releasedContent; },
    getSemanticProps: () => ({ open: options?.open })
  });

  $effect.pre(() => {
    if (disabled) {
      openState.setLocal(false);
    }
  });

  /** An open prop sends requests to its owner. Without open, local state is used. */
  function changeOpen(next: boolean) {
    if (disabled) {
      return;
    }

    openState.setLocal(next);
    options?.onOpenChange?.(next);
  }
</script>

{#snippet empty()}{/snippet}
<Tooltip {...popupProps} {open} onOpenChange={changeOpen} children={empty} />
