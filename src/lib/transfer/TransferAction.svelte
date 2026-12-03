<script lang="ts">
  import Button from '../button/Button.svelte';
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
  let descriptor = $derived(typeof action === 'object' && action !== null ? action : undefined);
  let content = $derived(descriptor?.children ?? action);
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
  {#if typeof content !== 'boolean'}{content}{/if}
{:else}
  <Button
    type="primary"
    size="small"
    disabled={blocked}
    {icon}
    aria-label={typeof content === 'string' && content ? content : direction}
    onClick={handleClick}
    children={typeof content === 'string' || typeof content === 'number'
      || typeof content === 'boolean' ? content : undefined}
  />
{/if}
