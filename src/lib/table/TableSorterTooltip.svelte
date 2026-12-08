<script lang="ts">
  // Attaches the shared Tooltip to an existing sort control. The anchor context belongs to this
  // tooltip alone.
  import { untrack } from 'svelte';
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

  let localOpen = $state(untrack(() => options?.defaultOpen ?? false));
  const open = $derived(!disabled && (options?.open ?? localOpen));
  const popupProps = $derived({ title: description, ...options });

  provideTooltipAnchor({
    element: () => anchor,
    enabled: () => !disabled,
    connectClick: handler => connectClick(handler),
    get connectDescription() { return connectDescription; },
    getSemanticProps: () => ({ open: options?.open })
  });

  $effect.pre(() => {
    if (disabled) {
      localOpen = false;
    }
  });

  /** An open prop sends requests to its owner. Without open, local state is used. */
  function changeOpen(next: boolean) {
    if (disabled) {
      return;
    }

    localOpen = next;
    options?.onOpenChange?.(next);
  }
</script>

{#snippet empty()}{/snippet}
<Tooltip {...popupProps} {open} onOpenChange={changeOpen} children={empty} />
