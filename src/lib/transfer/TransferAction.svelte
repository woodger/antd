<script lang="ts">
  import Button from '../button/Button.svelte';
  import { buttonLabel } from '../button/button.engine';
  import RenderContent from '../RenderContent.svelte';
  import TransferIcon from './TransferIcon.svelte';
  import type { TransferAction, TransferActionInfo, TransferDirection } from './transfer.types';

  let { action, direction, rtl, disabled = false, onMove, extra = false }: {
    action?: TransferAction;
    direction: TransferDirection;
    rtl: boolean;
    disabled?: boolean;
    onMove?: (event: MouseEvent) => void;
    extra?: boolean;
  } = $props();
  let { descriptor, content } = $derived.by(() => {
    if (typeof action === 'object' && action !== null && 'children' in action) {
      return { descriptor: action, content: action.children };
    }

    return { descriptor: undefined, content: action };
  });
  let label = $derived.by(() => {
    if (typeof content === 'function') {
      return undefined;
    }

    // Empty fragments keep the arrow-only button and its accessible name.
    if (Array.isArray(content) && !buttonLabel(content).parts.length) {
      return undefined;
    }

    return content ?? undefined;
  });
  let accessibleLabel = $derived(Array.isArray(label) ? undefined
    : typeof label === 'string' && label ? label : direction);
  let blocked = $derived(Boolean(descriptor?.disabled) || (!extra && disabled));
  let arrow = $derived(rtl
    ? direction === 'left' ? 'right' : 'left'
    : direction);
  let info: TransferActionInfo = $derived({
    disabled: blocked, direction, icon, onClick: handleClick
  });

  function handleClick(event: MouseEvent) {
    if (blocked) {
      event.preventDefault();
      return;
    }

    const move = extra ? undefined : onMove;
    descriptor?.onClick?.(event);
    move?.(event);
  }
</script>

{#snippet icon()}<TransferIcon name={arrow} />{/snippet}

{#if typeof content === 'function'}
  {@render content(info)}
{:else if extra}
  <RenderContent value={content} />
{:else}
  <Button
    type="primary"
    size="small"
    disabled={blocked}
    {icon}
    aria-label={accessibleLabel}
    onClick={handleClick}
    children={label}
  />
{/if}
