<script lang="ts">
  import '../style/base.css';
  import './layout.css';
  import { onDestroy, tick, untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { provideSider, useLayout } from './layout-context';
  import { layoutSiderWidth } from './layout.engine';
  import { connectSiderBreakpoint } from './layout.dom';
  import { getLayoutPrefixCss } from './layout-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { serializeCssProperties } from '../style/inline-style.engine';
  import { connectFeedbackFocus } from '../feedback.dom';
  import { focusAfterNotice } from '../notice/notice.dom';
  import RenderContent from '../RenderContent.svelte';
  import OutlinedIcon from '../icon/OutlinedIcon.svelte';
  import { ruRU } from '../types';
  import type { LayoutCollapseType, LayoutSiderProps } from './layout.types';

  let {
    children,
    prefixCls,
    collapsed = $bindable<boolean | undefined>(),
    collapsed: providedCollapsed,
    defaultCollapsed = false,
    collapsible = false,
    reverseArrow = false,
    width = 200,
    collapsedWidth = 80,
    breakpoint,
    theme = 'dark',
    trigger,
    zeroWidthTriggerStyle,
    expandLabel,
    collapseLabel,
    onCollapse,
    onBreakpoint,
    classNames,
    styles,
    class: className = '',
    rootClassName = '',
    style,
    nativeElement = $bindable(),
    ...rest
  }: LayoutSiderProps = $props();
  const config = useConfig();
  let componentPrefix = $derived(config.getPrefixCls('layout-sider', prefixCls));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(componentPrefix !== 'ant-layout-sider');
  let prefixCss = $derived(runtimeStyles && getLayoutPrefixCss(componentPrefix, 'sider'));
  const componentTheme = useComponentTheme('Layout');
  const layout = useLayout();
  const id = $props.id();
  let internalCollapsed = $state<boolean | undefined>(untrack(() => defaultCollapsed));
  let previousProvidedCollapsed = untrack(() => providedCollapsed);
  const selected = $derived(providedCollapsed ?? internalCollapsed);
  const responsiveBreakpoint = $derived(breakpoint);
  let below = $state(false);
  let body = $state<HTMLDivElement>();
  let button = $state<HTMLButtonElement>();
  let active = true;
  let actualWidth = $derived(layoutSiderWidth(selected ? collapsedWidth : width));
  let zero = $derived(Number.parseFloat(actualWidth) === 0);
  let zeroTrigger = $derived(Number.parseFloat(String(collapsedWidth || 0)) === 0);
  let showTrigger = $derived(trigger !== null && (collapsible || below && zeroTrigger));
  let reverseIcon = $derived((config.direction === 'rtl') === !reverseArrow);
  const triggerIcon = $derived.by(() => {
    if (zeroTrigger) {
      return 'bars';
    }
    if (selected) {
      return reverseIcon ? 'left' : 'right';
    }
    return reverseIcon ? 'right' : 'left';
  });
  let strings = $derived({ ...ruRU.layout, ...config.locale.layout });
  let info = $derived(
    {
      props: {
        ...rest,
        children,
        prefixCls,
        collapsed: selected,
        defaultCollapsed,
        collapsible,
        reverseArrow,
        width,
        collapsedWidth,
        breakpoint,
        theme,
        trigger,
        zeroWidthTriggerStyle,
        expandLabel,
        collapseLabel,
        onCollapse,
        onBreakpoint,
        classNames,
        styles,
        class: className,
        rootClassName,
        style
      }
    }
  );
  let classes = $derived(typeof classNames === 'function' ? classNames(info) : classNames ?? {});
  let slots = $derived(typeof styles === 'function' ? styles(info) : styles ?? {});
  let siderStyle = $derived.by(() => {
    const width = actualWidth;
    const layoutStyle = { flex: `0 0 ${width}`, maxWidth: width, minWidth: width, width };
    const layers = [componentTheme.style, slots.root, style];

    // Calculated properties replace matching object keys in their original order.
    const layoutLayer = layers.some(layer => typeof layer === 'object' && layer !== null)
      ? layoutStyle : serializeCssProperties(layoutStyle);
    return inlineStyleText(...layers, layoutLayer);
  });
  let bodyStyle = $derived(slots.body == null ? undefined : inlineStyleText(slots.body));
  let triggerStyle = $derived(
    zeroWidthTriggerStyle == null ? undefined : inlineStyleText(zeroWidthTriggerStyle)
  );
  provideSider({
    get collapsed() {
      return Boolean(selected);
    }
  });
  onDestroy(() => {
    active = false;
  });
  $effect.pre(() => {
    const next = providedCollapsed;
    // rc-util resets its internal value when the owner releases control.
    if (previousProvidedCollapsed !== undefined && next === undefined) {
      internalCollapsed = undefined;
      // A trigger or breakpoint can immediately request a previously cached value again.
      untrack(() => collapsed);
    }
    previousProvidedCollapsed = next;
  });
  $effect(() => untrack(() => layout?.register(id)));
  $effect(() => {
    // The internal DOM does not depend on the parent updating the public ref.
    const node = body?.parentElement;
    if (node) {
      return connectFeedbackFocus(node);
    }
  });
  $effect.pre(() => {
    const element = body;
    if (!zero || !element?.contains(element.ownerDocument.activeElement)) {
      return;
    }
    const host = element.parentElement;
    const document = element.ownerDocument;
    void tick().then(() => {
      if (!active || !host?.isConnected) {
        return;
      }
      if (document.activeElement !== document.body
        && !element.contains(document.activeElement)) {
        return;
      }
      if (button?.getClientRects().length) {
        button.focus({ preventScroll: true });
      }
      else {
        focusAfterNotice(host, true);
      }
    });
  });
  $effect(() => {
    // Replacing callbacks through a prop spread keeps the current media subscription.
    const key = responsiveBreakpoint;
    if (!key) {
      return;
    }
    return untrack(() => connectSiderBreakpoint(window, key, handleBreakpoint));
  });

  function handleBreakpoint(broken: boolean) {
    if (!active) {
      return;
    }
    const previous = selected;
    const notify = onCollapse;
    below = broken;
    onBreakpoint?.(broken);

    if (previous !== broken) {
      requestCollapse(broken, 'responsive', notify);
    }
  }

  function handleTrigger() {
    if (active) requestCollapse(!selected, 'clickTrigger', onCollapse);
  }

  function requestCollapse(
    next: boolean,
    source: LayoutCollapseType,
    notify: LayoutSiderProps['onCollapse']
  ) {
    if (active && selected !== next) {
      const uncontrolled = providedCollapsed === undefined;
      collapsed = next;
      // The bound setter can reject the assignment or take control during delivery.
      if (active && uncontrolled && providedCollapsed === undefined && collapsed === next) {
        internalCollapsed = next;
      }
    }

    // The original request can finish after a callback has replaced or removed the owner.
    notify?.(next, source);
  }
</script>

<style>
  button {
    border: 0;
    padding: 0;
    font: inherit;
  }
  button:focus-visible, [data-ant-layout-sider]:focus-visible {
    outline: var(--ant-line-width-focus) solid var(--ant-color-primary-border);
    outline-offset: -2px;
  }
  [data-ant-layout-compact] [data-ant-layout-zero-trigger] { font-size: 16px; }
  @media (prefers-reduced-motion: reduce) { [data-ant-layout-sider], button, button::after { transition: none; } }
</style>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`layout-sider-prefix:${componentPrefix}`} />{/if}<aside {...rest} bind:this={nativeElement} dir={config.direction} data-ant-layout-sider=""
  data-ant-layout-prefix={hasCustomPrefix ? 'sider' : undefined}
  data-ant-layout-compact={config.theme.compact ? '' : undefined}
  class={[
      componentPrefix, 'ant-layout-css-var',
      componentTheme.className,
      `${componentPrefix}-${theme}`,
      config.theme.compact && `${componentPrefix}-compact`,
      selected && `${componentPrefix}-collapsed`,
      collapsible && trigger !== null && !zeroTrigger && `${componentPrefix}-has-trigger`,
      below && `${componentPrefix}-below`,
      zero && `${componentPrefix}-zero-width`,
      className,
      rootClassName,
      classes.root
    ]}
  style={siderStyle}>
  <div id={`ant-layout-sider-body-${id}`} bind:this={body}
    class={[`${componentPrefix}-children`, classes.body]}
    style={bodyStyle} inert={zero || undefined}>{@render children?.()}</div>
  {#if showTrigger}
    <button bind:this={button} type="button" aria-controls={`ant-layout-sider-body-${id}`} aria-expanded={!selected} aria-label={selected
        ? expandLabel ?? strings.expand
        : collapseLabel ?? strings.collapse}
      data-ant-layout-zero-trigger={zeroTrigger ? '' : undefined}
      class={zeroTrigger
          ? `${componentPrefix}-zero-width-trigger ${componentPrefix}-zero-width-trigger-${reverseArrow
            ? 'right'
            : 'left'}`
          : `${componentPrefix}-trigger`}
      style={zeroTrigger ? triggerStyle : `width:${actualWidth}`}
      onclick={handleTrigger}>
      {#if trigger}<RenderContent value={trigger} />
      {:else}<OutlinedIcon name={triggerIcon} />{/if}
    </button>
  {/if}
</aside>
