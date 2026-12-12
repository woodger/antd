<script lang="ts">
  import '../style/base.css';
  import '../vendor/space.css';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { getSpacePrefixCss } from './space-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import RenderContent from '../RenderContent.svelte';
  import { spaceEntries, spaceGap, spaceHasContent, spaceOrientation } from './space.engine';
  import { connectFeedbackFocus } from '../feedback.dom';
  import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import { serializeCssProperties } from '../style/inline-style.engine';
  import type { CSSStyle } from '../style/inline-style.types';
  import type { SpaceContent, SpaceProps, SpaceSlots } from './space.types';

  let {
    prefixCls,
    items,
    children,
    size: customizeSize,
    orientation,
    vertical,
    align,
    separator,
    wrap,
    classNames,
    styles,
    class: className = '',
    rootClassName = '',
    style,
    nativeElement = $bindable(),
    ...rest
  }: SpaceProps = $props();
  const config = useConfig();
  let componentPrefix = $derived(config.getPrefixCls('space', prefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(componentPrefix !== 'ant-space' || rootPrefix !== 'ant');
  let prefixCss = $derived(runtimeStyles && getSpacePrefixCss(componentPrefix, rootPrefix));
  const componentTheme = useComponentTheme('Space');
  let size = $derived(customizeSize === undefined ? config.space?.size ?? 'small' : customizeSize);
  let entries = $derived(spaceEntries(items, children));
  let latest = $derived(
    entries.reduce((index, item, next) => spaceHasContent(item.children) ? next : index, 0)
  );
  let actualOrientation = $derived(spaceOrientation(orientation, vertical));
  let actualAlign = $derived(
    align ?? (actualOrientation === 'horizontal' ? 'center' : undefined)
  );
  let actualSeparator = $derived(separator);
  let gap = $derived(spaceGap(size, componentPrefix));
  let info = $derived(
    {
      props: {
        ...rest,
        prefixCls,
        items,
        children,
        size,
        orientation: actualOrientation,
        vertical,
        align: actualAlign,
        separator,
        wrap,
        classNames,
        styles,
        class: className,
        rootClassName,
        style
      }
    }
  );
  let semantics = $derived.by(() => {
    const contextClasses = config.space?.classNames;
    const contextStyles = config.space?.styles;
    const inheritedClasses = typeof contextClasses === 'function'
      ? contextClasses(info) : contextClasses;
    const inheritedStyles = typeof contextStyles === 'function'
      ? contextStyles(info) : contextStyles;
    const localClasses = typeof classNames === 'function' ? classNames(info) : classNames;
    const localStyles = typeof styles === 'function' ? styles(info) : styles;
    const classes: SpaceSlots = {};
    const slots: SpaceSlots<CSSStyle> = {};

    for (const slot of ['root', 'item', 'separator'] as const) {
      classes[slot] = [inheritedClasses?.[slot], localClasses?.[slot]].filter(Boolean).join(' ');
      const layers = [
        inheritedStyles?.[slot],
        slot === 'root' ? config.space?.style : undefined,
        localStyles?.[slot],
        slot === 'root' ? style : undefined
      ];
      const value = mergeInlineStyleLayers(...layers);
      slots[slot] = value || (layers.includes('') ? '' : undefined);
    }

    return { classes, styles: slots };
  });
  let classes = $derived(semantics.classes);
  let slots = $derived(semantics.styles);
  let rootStyle = $derived.by(() => {
    const layoutStyle = { ...(wrap ? { flexWrap: 'wrap' } : undefined), ...gap.style };
    const root = slots.root;
    // Keep numeric gaps in object order when root styles include both gap and its longhands.
    const layoutLayer = typeof root === 'object' && root !== null
      ? layoutStyle : serializeCssProperties(layoutStyle);
    return inlineStyleText(componentTheme.style, layoutLayer, root);
  });
  let itemStyle = $derived(slots.item == null ? undefined : inlineStyleText(slots.item));
  let separatorStyle = $derived(
    slots.separator == null ? undefined : inlineStyleText(slots.separator)
  );
  let retainedFocus: HTMLElement | undefined;
  $effect.pre(() => {
    const host = nativeElement;
    const focused = host?.ownerDocument.activeElement;
    retainedFocus = entries.length
      && host
      && focused instanceof HTMLElement
      && host.contains(
        focused
      )
      ? focused
      : undefined;
  });
  $effect(() => {
    const host = nativeElement;
    const focused = retainedFocus;
    retainedFocus = undefined;
    // The keyed DOM stays mounted, but moving the input with before() drops browser focus.
    if (entries.length
      && host
      && focused?.isConnected
      && host.contains(focused)
      && host.ownerDocument.activeElement === host.ownerDocument.body
      && focused.getClientRects().length
      && !focused.matches(':disabled')
      && !focused.closest(
        '[inert]'
      )
      && host.ownerDocument.defaultView!.getComputedStyle(
        focused
      ).visibility === 'visible') {
      focused.focus({ preventScroll: true });
    }
  });
  $effect(() => {
    if (nativeElement) {
      return connectFeedbackFocus(nativeElement);
    }
  });
</script>

{#snippet value(node: SpaceContent)}
  {#if typeof node === 'function'}{@render node()}
  {:else if Array.isArray(node)}<RenderContent value={node} />
  {:else if typeof node !== 'boolean'}{node ?? ''}{/if}
{/snippet}
{#if entries.length}
  {#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`space-prefix:${componentPrefix}:${rootPrefix}`} />{/if}<div {...rest} bind:this={nativeElement} dir={config.direction} class={[
      `${componentPrefix} ant-space-css-var`,
      componentTheme.className,
      config.space?.class,
      `${componentPrefix}-${actualOrientation}`,
      config.direction === 'rtl' && `${componentPrefix}-rtl`,
      actualAlign && `${componentPrefix}-align-${actualAlign}`,
      gap.classes,
      className,
      rootClassName,
      classes.root
    ]} data-ant-space-prefix={hasCustomPrefix ? componentPrefix : undefined}
    data-ant-space-global={hasCustomPrefix ? rootPrefix : undefined}
    style={rootStyle}>
    {#each entries as item, index (item.key)}
      {#if spaceHasContent(item.children)}
        <div class={[`${componentPrefix}-item`, classes.item]} style={itemStyle}>{@render value(item.children)}</div>
        {#if index < latest && actualSeparator}<span class={[`${componentPrefix}-item-separator`, classes.separator]} style={separatorStyle}>{@render value(actualSeparator)}</span>{/if}
      {/if}
    {/each}
  </div>
{/if}
