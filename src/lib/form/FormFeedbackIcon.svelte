<script lang="ts">
  import type { FormFeedbackIcon } from './form-feedback-context';
  import { formFeedbackIcons } from './form-feedback-icons';
  import { useConfig } from '../config-provider/config-context';
  import { defaultIconPrefix, prefixedIconClass } from '../icon/icon-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import RenderContent from '../RenderContent.svelte';

  let { descriptor }: { descriptor?: FormFeedbackIcon } = $props();
  // The control can receive feedback inside a different provider from its owning FormItem.
  const config = useConfig();
  const runtimeStyles = useRuntimeStyles();
  let customIcons = $derived(config.iconPrefixCls !== defaultIconPrefix);
  const icons = {
    success: 'check-circle', error: 'close-circle',
    warning: 'exclamation-circle', validating: 'loading'
  } as const;
</script>

<style>
  [data-form-feedback-glyph] {
    color:inherit;
    font-style:normal;
    line-height:0;
    text-align:center;
    text-transform:none;
    vertical-align:-0.125em;
    display:inline-flex;
    align-items:center;
  }
  svg {
    display:inline-block;
    width:1em;
    height:1em;
    fill:currentColor;
  }
  .spin { animation:ant-svelte-form-feedback-spin 1s linear infinite; }
  @keyframes ant-svelte-form-feedback-spin { to { transform:rotate(360deg); } }
  @media (prefers-reduced-motion:reduce) { .spin { animation-duration:2s; } }
</style>

{#if descriptor}
  <span data-ant-form-prefix={descriptor.prefixScope} class={[
    `${descriptor.prefixCls}-item-feedback-icon`, `${descriptor.prefixCls}-item-feedback-icon-${descriptor.status}`
  ]}>
    {#if descriptor.content !== undefined}<RenderContent value={descriptor.content} />{:else}
      {@const glyph = formFeedbackIcons[descriptor.status]}
      {@const glyphName = icons[descriptor.status]}
      {@const validating = descriptor.status === 'validating'}
      <span data-form-feedback-glyph
        class={prefixedIconClass(config.iconPrefixCls, glyphName, validating && customIcons)}
        class:spin={validating && (!customIcons || !runtimeStyles)} role="img" aria-label={glyphName}>
        <svg viewBox={glyph.viewBox} aria-hidden="true" focusable="false"><path d={glyph.path} /></svg>
      </span>{/if}
  </span>
{/if}
