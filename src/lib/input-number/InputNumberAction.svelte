<script lang="ts">
  import { useConfig } from '../config-provider/config-context';
  import { ruRU } from '../types';
  import { connectInputNumberStep } from './input-number.dom';
  import type { InputNumberContent } from './input-number.types';
  import Icon from '../icon/Icon.svelte';
  import RenderContent from '../RenderContent.svelte';

  let {
    prefixCls,
    action,
    disabled,
    controlId,
    content,
    spinner,
    fallbackToPlaceholder,
    class: className,
    style,
    onStep
  }: {
    prefixCls: string;
    action: 'up' | 'down';
    disabled: boolean;
    controlId: string;
    content?: InputNumberContent;
    spinner: boolean;
    fallbackToPlaceholder: boolean;
    class?: string;
    style?: string;
    onStep: () => void;
  } = $props();
  const config = useConfig();
  const spinnerGlyphs = { up: 'plus', down: 'minus' } as const;
  let glyph = $derived(spinner ? spinnerGlyphs[action] : action);
  let locale = $derived(config.locale.inputNumber ?? ruRU.inputNumber);
</script>

<style>
  button {
    padding: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
    font: inherit;
  }
  button:focus-visible {
    outline: 2px solid var(--ant-color-primary);
    outline-offset: -2px;
  }
  .action-icon { display: inline-flex; }
  .up-icon { transform: rotate(180deg); }
  @media (prefers-reduced-motion: reduce) { button { transition: none; } }
</style>

<button type="button" tabindex="-1" {disabled} aria-controls={controlId}
  aria-label={action === 'up' ? locale.increase ?? ruRU.inputNumber.increase
    : locale.decrease ?? ruRU.inputNumber.decrease}
  class={[`${prefixCls}-action`, `${prefixCls}-action-${action}`,
    disabled && `${prefixCls}-action-${action}-disabled`, className]}
  {style} {@attach element => connectInputNumberStep(element, () => onStep())}
  onclick={event => {
    if (event.detail === 0) onStep();
  }}>
  {#if content}<RenderContent value={content} />
  {:else if fallbackToPlaceholder}
    <span class={`${prefixCls}-action-${action}-inner`}></span>
  {:else}
    <span class={['action-icon', !spinner && action === 'up' && 'up-icon']}>
      <Icon name={glyph === 'up' ? 'down' : glyph} iconName={glyph} />
    </span>
  {/if}
</button>
