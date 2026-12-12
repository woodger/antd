<script lang="ts">
  import '../style/base.css';
  import '../vendor/avatar.css';
  import { untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { defaultIconPrefix } from '../icon/icon-prefix.engine';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { useToken, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { createBreakpoint } from '../grid/grid-breakpoint.model.svelte.js';
  import { getGridMediaQueries, gridBreakpoints, gridResponsiveValue } from '../grid/grid.engine';
  import RenderContent from '../RenderContent.svelte';
  import { resolveAvatarSize, normalizeAvatarGap } from './avatar.engine';
  import { connectAvatarText } from './avatar.dom';
  import { getAvatarIconMarginCss, getAvatarPrefixCss } from './avatar-prefix.engine';
  import { useAvatarGroup } from './avatar-group-context';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import type { AvatarProps } from './avatar.types';
  import type { GridBreakpoint } from '../grid/grid.types';
  import type { RenderEmptyContent } from '../types';

  let {
    src,
    srcSet,
    alt,
    crossOrigin,
    draggable,
    shape,
    size,
    gap = 4,
    icon,
    children,
    onError,
    onClick,
    onclick,
    nativeElement = $bindable(),
    id,
    title,
    role,
    dir,
    inert,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    'aria-describedby': ariaDescribedby,
    'aria-hidden': ariaHidden = false,
    class: className = '',
    rootClassName,
    prefixCls,
    style,
    ...attributes
  }: AvatarProps = $props();
  const config = useConfig();
  const group = useAvatarGroup();
  const componentTheme = useComponentTheme('Avatar');
  const theme = useToken();
  const breakpoint = createBreakpoint();
  let host = $derived(nativeElement);
  let prefix = $derived(config.getPrefixCls('avatar', prefixCls));
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getAvatarPrefixCss(prefix));
  let imageSnippet = $derived(typeof src === 'function' ? src : undefined);
  let sourceSrc = $derived(typeof src === 'string' ? src : undefined);
  let sourceSet = $derived(srcSet);
  let source = $derived({ src: sourceSrc, srcSet: sourceSet });
  let failed = $state.raw<typeof source>();
  let hasImage = $derived(Boolean(imageSnippet) || Boolean(source.src) && failed !== source);
  let hasIcon = $derived(isAvatarContent(icon));
  const iconPrefix = $derived(config.iconPrefixCls);
  // The head style blocks stay adjacent in the template to avoid whitespace beside the Avatar.
  const iconMarginCss = $derived(runtimeStyles && hasIcon && getAvatarIconMarginCss(iconPrefix));
  let hasChildren = $derived(isAvatarContent(children));
  let resolvedSize = $derived(resolveAvatarSize(size ?? group?.size, config.componentSize));
  let resolvedShape = $derived(shape ?? group?.shape ?? 'circle');
  let responsive = $derived(typeof resolvedSize === 'object'
    && Object.keys(resolvedSize).some(key => gridBreakpoints.includes(key as GridBreakpoint)));
  let responsiveSize = $derived(typeof resolvedSize === 'object'
    ? gridResponsiveValue(resolvedSize, breakpoint.screens) : undefined);
  $effect(() => {
    const view = host?.ownerDocument.defaultView;
    // In 6.6.8, useBreakpoint refreshes its subscription when refreshOnChange changes. A new token object alone has no effect.
    if (responsive && view) {
      return breakpoint.connect(view, untrack(() => getGridMediaQueries(theme.token)));
    }
  });
  let numericStyle = $derived(typeof resolvedSize === 'number'
    ? `width: ${resolvedSize}px;`
      + ` height: ${resolvedSize}px;`
      + ` font-size: ${hasIcon ? resolvedSize / 2 : 18}px`
    : undefined);
  let responsiveStyle = $derived(responsiveSize
    ? `width: ${responsiveSize}px;`
      + ` height: ${responsiveSize}px;`
      + ` font-size: ${hasIcon || hasChildren ? responsiveSize / 2 : 18}px`
    : undefined);
  let rootStyle = $derived(inlineStyleText(
    componentTheme.style,
    numericStyle,
    responsiveStyle,
    config.avatar?.style,
    style
  ) || undefined);
  let resolvedGap = $derived(normalizeAvatarGap(gap));
  let named = $derived(Boolean(ariaLabel || ariaLabelledby || alt));
  let hidden = $derived(ariaHidden || !imageSnippet && !named);

  /** Source presence controls the content branch and size even for zero and empty arrays. */
  function isAvatarContent(content: RenderEmptyContent) {
    return content != null && content !== false && content !== '';
  }

  function watchImage(node: HTMLImageElement, request: typeof source) {
    let reported = false;
    const error = () => {
      if (reported || request !== source) {
        return;
      }

      reported = true;
      const fallback = onError?.() !== false;
      if (fallback && request === source)
        failed = request;
    };
    node.addEventListener('error', error);
    if (node.complete && node.naturalWidth === 0)
      untrack(error);
    return () => {
      reported = true;
      node.removeEventListener('error', error);
    };
  }
  function fitText(node: HTMLSpanElement) {
    const container = host;
    const distance = resolvedGap;
    if (container) {
      return connectAvatarText(container, node, distance);
    }
  }
</script>

<style>
  .ant-avatar-css-var { flex-shrink: 0; }
  [data-ant-avatar-string] {
    display: inline-block;
    flex: none;
    transform-origin: center;
    white-space: nowrap;
  }
  .ant-avatar-icon-content {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1em;
    height: 1em;
  }
  .ant-avatar-icon-content :global(svg) {
    width: 1em;
    height: 1em;
  }
  /* The source reset reaches either a direct src or the direct child of our icon wrapper. */
  [data-ant-avatar-icon-prefix="anticon"] > :global(.anticon),
  [data-ant-avatar-icon-prefix="anticon"] > :where(.ant-avatar-icon-content) > :global(.anticon) {
    margin: 0;
  }
  @media (prefers-reduced-motion: reduce) {
    .ant-avatar-css-var, [data-ant-avatar-string] {
      animation: none;
      transition: none;
    }
  }
</style>

{#if prefixCss}<ThemeScopeStyle
  css={prefixCss} scope={`avatar-prefix:${prefix}`} />{/if}{#if iconMarginCss}<ThemeScopeStyle
  css={iconMarginCss} scope={`avatar-icons:${iconPrefix}`} />{/if}<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions, a11y_no_noninteractive_element_interactions (Avatar.onClick keeps the span. The owner supplies keyboard behavior.) --><span {...attributes} bind:this={nativeElement} {id} {title}
  role={role ?? (!hidden && named ? imageSnippet ? 'group' : 'img' : undefined)}
  aria-label={ariaLabel ?? (ariaLabelledby ? undefined : alt || undefined)}
  aria-labelledby={ariaLabelledby} aria-describedby={ariaDescribedby}
  aria-hidden={hidden || undefined} inert={inert || imageSnippet && ariaHidden || undefined}
  data-ant-avatar-icon-prefix={hasIcon ? iconPrefix : undefined}
  dir={dir ?? config.direction} onclick={onclick ?? onClick} class={[
    prefix,
    'ant-avatar-css-var',
    componentTheme.className,
    `${prefix}-${resolvedShape}`,
    resolvedSize === 'small' && `${prefix}-sm`,
    resolvedSize === 'large' && `${prefix}-lg`,
    hasImage && `${prefix}-image`,
    hasIcon && `${prefix}-icon`,
    config.avatar?.class,
    className,
    rootClassName
  ]} style={rootStyle}>
  {#if imageSnippet}{@render imageSnippet()}
  {:else if hasImage}{#key source}
    {@const request = source}
    <img src={request.src} srcset={request.srcSet} alt="" aria-hidden="true" {draggable}
      crossorigin={crossOrigin} {@attach node => watchImage(node, request)} />
  {/key}
  {:else if hasIcon}<span class="ant-avatar-icon-content" aria-hidden="true" inert>{#if typeof icon === 'function'}{@render icon()}{:else}<RenderContent value={icon} />{/if}</span>
  {:else}<span class={`${prefix}-string`} data-ant-avatar-string="" aria-hidden="true" inert {@attach fitText}>{#if typeof children === 'function'}{@render children()}{:else if hasChildren}<RenderContent value={children} />{/if}</span>
  {/if}
</span>
