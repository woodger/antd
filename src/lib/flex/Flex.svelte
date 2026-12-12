<script lang="ts" generics="Props extends object = {}">
  import '../style/base.css';
  import '../vendor/flex.css';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { getFlexPrefixCss } from './flex-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import type { FlexComponentProps, FlexRootProps } from './flex.types';

  let {
    children,
    orientation,
    vertical,
    wrap,
    justify,
    align,
    flex,
    gap,
    prefixCls,
    component = 'div',
    class: className = '',
    rootClassName = '',
    style,
    nativeElement = $bindable(),
    ...rest
  }: FlexComponentProps<Props> = $props();
  const config = useConfig();
  const componentTheme = useComponentTheme('Flex');
  let prefix = $derived(config.getPrefixCls('flex', prefixCls));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(prefix !== 'ant-flex');
  let prefixCss = $derived(runtimeStyles && getFlexPrefixCss(prefix));
  let isVertical = $derived(orientation ? orientation === 'vertical'
    : vertical ?? config.flex?.vertical ?? false);
  let wrapping = $derived(wrap === true ? 'wrap' : wrap);
  let alignment = $derived(align || (isVertical ? 'stretch' : undefined));
  let presetGap = $derived(
    typeof gap === 'string' && ['small', 'medium', 'large'].includes(gap)
  );
  let rootStyle = $derived.by(() => {
    const layers = [componentTheme.style, config.flex?.style, style];
    const customGap = presetGap || gap == null ? undefined
      : typeof gap === 'number' ? `${gap}px` : gap;

    if (layers.some(layer => typeof layer === 'object' && layer !== null)) {
      // Overwriting flex or gap keeps its position relative to authored longhands.
      const layoutStyle = {
        ...(flex == null ? undefined : { flex }),
        ...(customGap === undefined ? undefined : { gap: customGap })
      };
      return inlineStyleText(...layers, layoutStyle);
    }

    return [
      ...layers,
      flex == null ? undefined : `flex:${flex}`,
      customGap === undefined ? undefined : `gap:${customGap}`
    ].filter(value => value != null).join(';');
  });
  let rootProps = $derived({
    ...rest,
    dir: config.direction,
    class: [
      prefix,
      'ant-flex-css-var',
      componentTheme.className,
      className,
      rootClassName,
      config.flex?.class,
      isVertical && `${prefix}-vertical`,
      config.direction === 'rtl' && `${prefix}-rtl`,
      wrapping && `${prefix}-wrap-${wrapping}`,
      alignment && `${prefix}-align-${alignment}`,
      justify && `${prefix}-justify-${justify}`,
      presetGap && `${prefix}-gap-${gap}`
    ],
    style: rootStyle,
    'data-ant-flex-prefix': hasCustomPrefix ? prefix : undefined
  });
  let Root = $derived(typeof component === 'string' ? undefined : component);
  // Optional ref forwarding keeps the accessor out of the root's DOM spread without $bindable. TS
  // loses the link between rest and generic Props after removing layout fields.
  let componentProps = $derived(Object.defineProperty({ ...rootProps, children }, 'nativeElement', {
    get: () => nativeElement,
    set: (next: HTMLElement | undefined) => { nativeElement = next; },
    configurable: true
  }) as unknown as Props & FlexRootProps);
</script>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`flex-prefix:${prefix}`} />{/if}{#if typeof component === 'string'}<svelte:element this={component}
  {...rootProps}
  bind:this={nativeElement}
>{#if children}{@render children()}{/if}</svelte:element>{:else if Root}<Root {...componentProps} />{/if}
