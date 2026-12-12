<script lang="ts">
  import '../style/base.css';
  import './transfer.css';
  // The first two actions move items. In one-way mode every action after the first is custom content.
  import TransferAction from './TransferAction.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import type { TransferOperationProps } from './transfer.types';

  let {
    class: className,
    style,
    actions,
    moveToLeft,
    moveToRight,
    leftActive,
    rightActive,
    disabled,
    direction,
    oneWay
  }: TransferOperationProps = $props();
  let rtl = $derived(direction === 'rtl');
  let extraActions = $derived(actions.slice(oneWay ? 1 : 2));
</script>

<div class={className} style={style == null ? undefined : inlineStyleText(style)}>
  <TransferAction
    action={actions[0]}
    direction="right"
    {rtl}
    disabled={disabled || !rightActive}
    onMove={moveToRight}
  />
  {#if !oneWay}
    <TransferAction
      action={actions[1]}
      direction="left"
      {rtl}
      disabled={disabled || !leftActive}
      onMove={moveToLeft}
    />
  {/if}
  {#each extraActions as action}
    <TransferAction {action} direction="right" {rtl} extra />
  {/each}
</div>
