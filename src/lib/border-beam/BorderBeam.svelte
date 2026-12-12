<script lang="ts">
  import '../style/base.css';
  import '../vendor/border-beam.css';
  import { untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { createBorderBeamRuntime } from './border-beam.dom';
  import { getBorderBeamPrefixCss } from './border-beam-prefix.engine';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import type { BorderBeamProps } from './border-beam.types';

  let {
    prefixCls,
    target,
    children,
    color,
    count = 1,
    duration,
    lineWidth,
    outset,
    size,
    class: className,
    style
  }: BorderBeamProps = $props();

  const config = useConfig();
  const componentTheme = useComponentTheme('BorderBeam');
  const tokens = useDesignTokenContext();
  let rootPrefix = $derived(config.getPrefixCls());
  let prefix = $derived(config.getPrefixCls('border-beam', prefixCls));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(prefix !== 'ant-border-beam' || rootPrefix !== 'ant');
  let prefixCss = $derived(runtimeStyles && getBorderBeamPrefixCss(prefix, rootPrefix));
  let runtime = $state.raw<ReturnType<typeof createBorderBeamRuntime>>();
  let options = $derived({
    color: Array.isArray(color) ? color.map(item => ({ ...item })) : color,
    count,
    rootPrefix,
    duration,
    lineWidth,
    outset,
    size,
    className: [
      prefix,
      componentTheme.className,
      config.borderBeam?.class,
      className,
      'ant-border-beam-css-var'
    ].filter(Boolean).join(' '),
    prefix: hasCustomPrefix ? prefix : undefined,
    // The portal target can be outside the owner's DOM scope.
    themeStyle: tokens.enabled
      ? [tokens.element ? undefined : tokens.state.style, componentTheme.style].filter(Boolean)
        .join(';')
      : undefined,
    themeOrigin: tokens.enabled ? tokens.element : undefined,
    // Read authored properties before the untracked DOM controller update.
    contextStyle: mergeInlineStyleLayers(config.borderBeam?.style),
    style: mergeInlineStyleLayers(style)
  });

  $effect(() => {
    if (!(target instanceof HTMLElement)) {
      return;
    }

    const controller = createBorderBeamRuntime(target);
    runtime = controller;

    return () => {
      controller.destroy();
      runtime = undefined;
    };
  });

  $effect(() => {
    const controller = runtime;
    const next = options;

    untrack(() => controller?.configure(next));
  });
</script>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`border-beam-prefix:${prefix}`} />{/if}{#if typeof children === 'function'}{@render children()}{:else if typeof children !== 'boolean'}{children ?? ''}{/if}
