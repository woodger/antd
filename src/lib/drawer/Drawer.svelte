<script lang="ts">
  import '../style/base.css';
  import '../vendor/drawer.css';
  // Coordinates Drawer's native dialog, mask, and content visibility. Close requests go through the
  // owner's callbacks.
  import NoCompactStyle from '../space/NoCompactStyle.svelte';
  import RenderContent from '../RenderContent.svelte';
  import DialogPanelContent from '../dialog/DialogPanelContent.svelte';
  import type { DialogPanelNodeProps } from '../dialog/dialog-panel.types';
  import DrawerPanel from './DrawerPanel.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { getDrawerPrefixCss } from './drawer-prefix.engine';
  import { flushSync, onDestroy, untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { isolateFormItemStyle } from '../form/form-item-status';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { provideZIndex, useZIndex } from '../popup/z-index-context.svelte';
  import { useWatermarkPanel } from '../watermark/watermark-context';
  import { createDrawerDialog, type DrawerTransitionOptions } from './drawer.dom';
  import type { CssMotionState } from '../motion/css-motion.dom';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import {
    DEFAULT_DRAWER_PUSH_DISTANCE, DEFAULT_DRAWER_SIZE,
    getDrawerPushDistance, getDrawerPushOffset, getDrawerSize, isDrawerHorizontal,
    resolveDrawerInteraction
  } from './drawer.engine';
  import { getDrawerAttributes, hasDrawerContent, resolveDrawerSemantics } from './drawer-panel.engine';
  import { provideDrawerPush, useDrawerPush } from './drawer-push-context';
  import { connectDrawerResize } from './drawer-resize.dom';
  import { createDialogContainer } from '../dialog/dialog-container.model.svelte.js';
  import type { DrawerProps } from './drawer.types';

  let {
    open = $bindable(false),
    panelRef = $bindable(),
    ...props
  }: DrawerProps = $props();
  let {
    prefixCls: customizePrefixCls,
    title,
    drawerRender,
    placement = 'right',
    size,
    defaultSize = DEFAULT_DRAWER_SIZE,
    maxSize,
    resizable = false,
    push,
    zIndex,
    keyboard = true,
    mask,
    motion,
    maskMotion,
    maskClassName,
    focusable,
    autoFocus = true,
    forceRender = false,
    destroyOnHidden = false,
    getContainer,
    onClose,
    afterOpenChange,
    id,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    'aria-modal': ariaModal,
    class: className = '',
    style,
    rootClassName,
    rootStyle
  } = $derived(props);

  const config = useConfig();
  isolateFormItemStyle();
  const interaction = $derived(resolveDrawerInteraction(mask, focusable, autoFocus, config.drawer));
  let componentPrefix = $derived(config.getPrefixCls('drawer', customizePrefixCls));
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getDrawerPrefixCss(componentPrefix));
  const componentTheme = useComponentTheme('Drawer');
  const designTheme = useDesignTokenContext();
  const transitionOptions = $derived({
    motion: motion && typeof motion !== 'function' ? { ...motion } : motion,
    maskMotion: maskMotion && { ...maskMotion },
    enabled: designTheme.state.token.motion !== false,
    forceRender,
    destroyOnHidden
  });
  const layer = useZIndex('container', () => zIndex);
  provideZIndex(() => layer.contextZIndex);
  const semanticProps = $derived<DrawerProps>({
    ...props,
    open,
    zIndex: layer.zIndex,
    defaultSize,
    push: push ?? { distance: DEFAULT_DRAWER_PUSH_DISTANCE },
    mask: interaction.mask.enabled,
    focusable: { trap: interaction.trap, focusTriggerAfterClose: interaction.restoreFocus }
  });
  const { classes, styles } = $derived(resolveDrawerSemantics(semanticProps, config.drawer, 'shell'));

  const parentDrawer = useDrawerPush();
  let pushedChildren = $state(0);
  const pushDistance = $derived(getDrawerPushDistance(push, parentDrawer?.distance));
  provideDrawerPush({
    get distance() { return pushDistance; },
    registerChild() {
      pushedChildren++;
      return () => { pushedChildren--; };
    }
  });
  const pushOffset = $derived(
    pushedChildren > 0 ? getDrawerPushOffset(placement, pushDistance) : undefined
  );
  let panelCss = $state.raw<CssMotionState>({});
  let maskCss = $state.raw<CssMotionState>({});
  let maskRequested = $state(false);
  let maskSeen = $state(false);
  const wrapperStyle = $derived(inlineStyleText(
    panelCss.style,
    pushOffset && `translate:${pushOffset}`,
    styles.wrapper
  ) || undefined);
  const watermarkPanel = useWatermarkPanel();
  const generatedId = $props.id();
  let dialog = $state<HTMLDialogElement>();
  let sectionNode: HTMLDivElement | undefined;
  let mounted = $state(false);
  let resizedSize = $state<number>();
  let resizing = $state(false);
  const panelSize = $derived(size ?? resizedSize ?? defaultSize);
  const allowZero = $derived(Boolean(resizable) || size === undefined);
  const sizeInCss = $derived(getDrawerSize(panelSize, allowZero));
  const horizontal = $derived(isDrawerHorizontal(placement));
  const resizeCallbacks = $derived(typeof resizable === 'object' ? resizable : undefined);
  // Tracks the phase of the running DOM animation independently of the requested open value.
  let closing = $state(false);
  let runtime = $state.raw<ReturnType<typeof createDrawerDialog>>();
  let backdropPointer: number | undefined;
  let active = true;
  let rootId = $derived(id ?? `ant-drawer-${generatedId}`);
  let titleId = $derived(`${rootId}-title`);
  const dialogLabelId = $derived(
    ariaLabelledby ?? (ariaLabel == null && hasDrawerContent(title) ? titleId : undefined)
  );
  const dialogModal = $derived(
    ariaModal === undefined ? interaction.mask.enabled && interaction.trap || undefined : ariaModal
  );
  const attributes = $derived(getDrawerAttributes(props));
  const sectionEvents = $derived({
    onclick: props.onclick,
    onmouseenter: props.onmouseenter,
    onmouseover: props.onmouseover,
    onmouseleave: props.onmouseleave,
    onkeydown: props.onkeydown,
    onkeyup: props.onkeyup,
    onfocusin: props.onfocusin
  });
  let renderContent = $derived(open || closing || forceRender || mounted && !destroyOnHidden);
  const sectionProps = $derived<DialogPanelNodeProps>({
    ...sectionEvents,
    class: [config.drawer?.class, classes.section].filter(Boolean).join(' '),
    style: styles.section,
    children: sectionContent
  });
  const computedSection = $derived.by(() => {
    if (!drawerRender || typeof drawerRender === 'function' || (!open && !renderContent)) {
      return undefined;
    }

    return drawerRender.render(section, sectionProps);
  });
  const movingOrVisibleMask = $derived(
    open && interaction.mask.enabled || maskRequested || Boolean(maskCss.phase)
  );
  const maskAfterLeave = $derived(
    !movingOrVisibleMask && maskMotion?.removeOnLeave === false && maskSeen
      ? maskMotion.leavedClassName : undefined
  );
  const renderMask = $derived(maskMotion ? renderContent && (
    movingOrVisibleMask || maskMotion.forceRender
    || maskMotion.removeOnLeave === false && (!maskMotion.leavedClassName || maskSeen)
  ) : interaction.mask.enabled);
  const maskStyle = $derived(inlineStyleText(
    maskCss.style,
    maskMotion && !movingOrVisibleMask && !maskAfterLeave ? 'display:none' : undefined,
    styles.mask
  ) || undefined);
  const dialogStyle = $derived(inlineStyleText(
    componentTheme.style,
    layer.style,
    styles.root,
    style,
    rootStyle
  ) || undefined);
  const container = createDialogContainer(() => ({
    component: 'drawer',
    open,
    renderContent,
    forceRender,
    getContainer,
    getPopupContainer: config.getPopupContainer,
    // Немедленное завершение должно вызвать afterOpenChange на текущем узле.
    resolveWhenClosed: (!destroyOnHidden || closing || forceRender)
      && !(closing && untrack(() => runtime?.settlingWithoutMotion)),
    portalByDefault: !interaction.native && (open || closing),
    style: dialogStyle,
    onPointerDown: handlePointerDown,
    onPointerUp: handlePointerUp,
    onPointerCancel: () => { backdropPointer = undefined; }
  }), () => Object.values(props));
  const localContainer = $derived(getContainer === false || container.target !== undefined);
  const scrollUnlocked = $derived.by(() => {
    if (!interaction.mask.enabled) return true;
    if (interaction.native) return false;

    const target = container.target;
    return target === false || target !== undefined && target !== dialog?.ownerDocument.body;
  });

  function connectRuntime(node: HTMLDialogElement) {
    closing = false;
    panelCss = {};
    maskCss = {};
    maskRequested = false;
    maskSeen = false;
    const current = createDrawerDialog(
      node,
      value => { closing = value; },
      next => afterOpenChange?.(next),
      () => interaction,
      {
        getSection: () => sectionNode,
        getStyle: () => dialogStyle,
        getOptions: getTransitionOptions,
        paint: paintMotion,
        maskVisibility: syncMaskVisibility
      }
    );
    runtime = current;
    return () => {
      current.destroy();
      if (runtime === current) runtime = undefined;
    };
  }

  function getTransitionOptions(): DrawerTransitionOptions {
    const { motion, ...options } = transitionOptions;
    return { ...options, motion: typeof motion === 'function' ? motion(placement) : motion };
  }

  function paintMotion(surface: 'panel' | 'mask', state: CssMotionState, commit?: boolean) {
    // Custom prepare measurements run after the class has been written to the DOM.
    function update() {
      if (surface === 'panel') {
        panelCss = state;
      }
      else {
        maskCss = state;
      }
    }

    if (commit) flushSync(update);
    else update();
  }

  function syncMaskVisibility(visible: boolean, present: boolean) {
    maskRequested = visible;
    if (visible) maskSeen = true;
    else if (!present) maskSeen = false;
  }

  function resizePanel(nextSize: number) {
    resizedSize = nextSize;
    resizeCallbacks?.onResize?.(nextSize);
  }

  function connectResizeHandle(node: HTMLElement) {
    const wrapper = node.parentElement;
    if (!wrapper) {
      return;
    }

    const connection = connectDrawerResize(node, wrapper, () => ({
      enabled: open && Boolean(dialog?.open) && Boolean(resizable),
      placement,
      size: sizeInCss,
      maxSize,
      onResizeStart: resizeCallbacks?.onResizeStart,
      onResize: resizePanel,
      onResizeEnd: resizeCallbacks?.onResizeEnd
    }), dragging => { resizing = dragging; });
    $effect(() => connection.sync(open && Boolean(resizable), placement));

    return connection.destroy;
  }

  // Content stays mounted until the panel finishes leaving.
  $effect.pre(() => {
    const node = dialog;
    const requested = open;
    const side = placement;
    if (node && !requested)
      untrack(() => runtime?.sync(false, side));
  });

  $effect(() => {
    const node = dialog;
    const requested = open;
    const side = placement;
    const current = runtime;
    // Changing mask or focusable must update the mode of an open dialog.
    void interaction;
    void transitionOptions;
    void dialogStyle;
    void localContainer;
    if (!node || !current || !container.connected || !node.isConnected) {
      return;
    }

    untrack(() => {
      current.sync(requested, side);
    });
  });

  $effect(() => {
    // The markup has already updated inline CSS. Explicit properties take precedence over the active animation.
    void styles.wrapper;
    void styles.mask;
    const current = runtime;
    if (current) untrack(current.syncStyles);
  });

  $effect(() => {
    if (parentDrawer && open && dialog && container.connected) {
      // Open children each release only their own registration.
      return untrack(() => parentDrawer.registerChild());
    }
  });

  onDestroy(() => {
    active = false;
  });

  function rememberContent() {
    mounted = true;
    return () => {
      mounted = false;
      resizedSize = undefined;
    };
  }

  function bindPanel(node: HTMLDivElement) {
    sectionNode = node;
    panelRef = node;
    return () => {
      if (sectionNode === node) sectionNode = undefined;
      if (panelRef === node) panelRef = undefined;
    };
  }

  function requestClose(event: Event) {
    if (!active || !open) {
      return;
    }

    // The binding setter may replace or remove the Drawer before the close is reported.
    const notifyClose = onClose;
    backdropPointer = undefined;
    container.notifyOwner(() => {
      open = false;
      notifyClose?.(event);
    });
  }

  function handleCancel(event: Event) {
    event.preventDefault();
    if (keyboard)
      requestClose(event);
  }

  function handlePointerDown(event: PointerEvent) {
    if (event.button === 0 && event.target === dialog && runtime?.projected) {
      // Clicking the transparent native backdrop must leave the active control focused.
      event.preventDefault();
    }
    backdropPointer = interaction.mask.enabled && event.button === 0 && isBackdrop(event)
      ? event.pointerId : undefined;
  }

  function isBackdrop(event: PointerEvent) {
    // The native backdrop retargets clicks to the dialog even beyond a local mask.
    return event.target === dialog && !runtime?.projected
      || event.target instanceof HTMLElement
      && event.target.hasAttribute('data-ant-drawer-mask')
      && event.target.parentElement === dialog;
  }

  function handlePointerUp(event: PointerEvent) {
    const dismiss = event.pointerId === backdropPointer && isBackdrop(event);
    backdropPointer = undefined;
    if (interaction.mask.enabled && interaction.mask.closable && dismiss)
      requestClose(event);
  }

  function handleClose(event: Event) {
    if (!active || event.currentTarget !== dialog || dialog?.open) {
      return;
    }

    runtime?.nativeClosed();
    open = false;
  }
</script>

<style>
  :global(html:has(dialog.ant-svelte-drawer[open]:not([data-ant-dialog-unlocked]))) {
    overflow: hidden;
  }
  .ant-svelte-drawer {
    width: 100%;
    height: 100dvh;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    overflow: hidden;
    background: transparent;
    pointer-events: auto;
    outline: none;
  }
  .ant-svelte-drawer[data-ant-drawer-maskless] { pointer-events: none; }
  .ant-svelte-drawer > [data-ant-drawer-mask-passive] { pointer-events: none; }
  .ant-svelte-drawer[data-ant-drawer-local] {
    width: auto;
    height: auto;
  }
  .ant-svelte-drawer[data-ant-drawer-inline]:not(:modal) {
    position: absolute;
  }
  .ant-svelte-drawer:not([open]) { display: none; }
  .ant-svelte-drawer::backdrop { background: transparent; }
  .ant-svelte-drawer > [data-ant-drawer-content-wrapper] {
    max-width: 100%;
    max-height: 100%;
    transition: translate var(--ant-motion-duration-slow);
  }
  .ant-svelte-drawer > [data-ant-drawer-content-wrapper][data-ant-drawer-dragging] {
    transition: none;
    user-select: none;
    will-change: width, height;
  }
  [data-ant-drawer-placement="left"] > [data-ant-drawer-content-wrapper], [data-ant-drawer-placement="right"] > [data-ant-drawer-content-wrapper] {
    width: min(var(--ant-svelte-drawer-size), 100%);
    height: 100%;
  }
  [data-ant-drawer-placement="top"] > [data-ant-drawer-content-wrapper], [data-ant-drawer-placement="bottom"] > [data-ant-drawer-content-wrapper] {
    width: 100%;
    height: min(var(--ant-svelte-drawer-size), 100%);
  }
  [data-ant-drawer-section] { min-height: 0; }
  [data-ant-drawer-dragging] > [data-ant-drawer-section] { pointer-events: none; }
  [data-ant-drawer-dragger] {
    position: absolute;
    background: transparent;
    touch-action: none;
    pointer-events: auto;
    z-index: 1;
  }
  [data-ant-drawer-dragger]:hover {
    background: var(--ant-color-primary);
    opacity: 0.2;
  }
  [data-ant-drawer-dragging] > [data-ant-drawer-dragger] {
    background: var(--ant-color-primary);
    opacity: 0.3;
  }
  [data-ant-drawer-placement="left"] > [data-ant-drawer-content-wrapper] > [data-ant-drawer-dragger],
  [data-ant-drawer-placement="right"] > [data-ant-drawer-content-wrapper] > [data-ant-drawer-dragger] {
    top: 0;
    bottom: 0;
    width: var(--ant-drawer-dragger-size);
    cursor: col-resize;
  }
  [data-ant-drawer-placement="top"] > [data-ant-drawer-content-wrapper] > [data-ant-drawer-dragger],
  [data-ant-drawer-placement="bottom"] > [data-ant-drawer-content-wrapper] > [data-ant-drawer-dragger] {
    inset-inline: 0;
    height: var(--ant-drawer-dragger-size);
    cursor: row-resize;
  }
  [data-ant-drawer-placement="left"] > [data-ant-drawer-content-wrapper] > [data-ant-drawer-dragger] { right: 0; }
  [data-ant-drawer-placement="right"] > [data-ant-drawer-content-wrapper] > [data-ant-drawer-dragger] { left: 0; }
  [data-ant-drawer-placement="top"] > [data-ant-drawer-content-wrapper] > [data-ant-drawer-dragger] { bottom: 0; }
  [data-ant-drawer-placement="bottom"] > [data-ant-drawer-content-wrapper] > [data-ant-drawer-dragger] { top: 0; }
  @media (prefers-reduced-motion: reduce) {
    .ant-svelte-drawer > [data-ant-drawer-content-wrapper] { transition: none; }
  }
</style>

{#snippet sectionContent()}<DrawerPanel {props} prefix={componentPrefix} {titleId} {requestClose} />{/snippet}

{#snippet sectionElement({
  children, class: sectionClass, style, ontransitionend, onanimationend, ...attributes
}: DialogPanelNodeProps)}
  <div {...attributes} data-ant-drawer-section class={[`${componentPrefix}-section`, sectionClass]}
    style={inlineStyleText(style) || undefined}
    {@attach bindPanel} {@attach watermarkPanel}
    ontransitionend={event => {
      runtime?.end('panel', event);
      ontransitionend?.(event);
    }}
    onanimationend={event => {
      runtime?.end('panel', event);
      onanimationend?.(event);
    }}>
    {#if children === sectionContent}{@render sectionContent()}
    {:else}<RenderContent value={children} />{/if}
  </div>
{/snippet}

{#snippet section()}{@render sectionElement(sectionProps)}{/snippet}
{#snippet copySection(attributes: DialogPanelNodeProps)}
  {@render sectionElement({ ...sectionProps, ...attributes })}
{/snippet}

<!-- The keyed range contains only the dialog being moved. The head style anchors stay outside. -->
<NoCompactStyle>
{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`drawer-prefix:${componentPrefix}`} />{/if}
{@render container.hydrationMarker?.()}{#key container.key}<dialog
  {...attributes.dialog}
  data-ant-drawer-prefix={componentPrefix}
  data-ant-drawer-placement={placement}
  data-ant-drawer-maskless={!interaction.mask.enabled || undefined}
  data-ant-drawer-inline={getContainer === false || undefined}
  data-ant-drawer-local={localContainer || undefined}
  data-ant-dialog-unlocked={scrollUnlocked || undefined}
  closedby="closerequest"
  tabindex={interaction.native ? undefined : -1}
  bind:this={dialog} id={rootId} class={[
    `${componentPrefix} ant-drawer-css-var ant-svelte-drawer`,
    componentTheme.className,
    designTheme.enabled && 'drawer-source-theme',
    `${componentPrefix}-${placement}`,
    !interaction.mask.enabled && 'no-mask',
    config.direction === 'rtl' && `${componentPrefix}-rtl`,
    rootClassName,
    classes.root,
    className
  ]} style={dialogStyle} style:--ant-svelte-drawer-size={sizeInCss} dir={config.direction}
    aria-modal={dialogModal} aria-labelledby={dialogLabelId}
    oncancel={handleCancel} onclose={handleClose}
    {...container.portalAttributes} {@attach connectRuntime}>
  {#if renderMask}<div data-ant-drawer-mask
    data-ant-drawer-mask-passive={maskMotion && !interaction.mask.enabled || undefined} class={[
    `${componentPrefix}-mask`, interaction.mask.blur && `${componentPrefix}-mask-blur`,
    maskCss.className, maskAfterLeave, classes.mask, maskClassName
  ]} style={maskStyle} aria-hidden="true"
    ontransitionend={event => runtime?.end('mask', event)}
    onanimationend={event => runtime?.end('mask', event)}></div>{/if}
  <div {...attributes.wrapper} data-ant-drawer-content-wrapper
    data-ant-drawer-dragging={resizing || undefined} class={[
    `${componentPrefix}-content-wrapper`,
    resizing && `${componentPrefix}-content-wrapper-dragging`,
    classes.wrapper,
    !resizing && panelCss.className
  ]} style={wrapperStyle}
    {@attach renderContent && container.contentReady ? rememberContent : undefined}>
    {#if renderContent && container.contentReady}
      {#if resizable}<div data-ant-drawer-dragger aria-hidden="true" class={[
        `${componentPrefix}-resizable-dragger`,
        `${componentPrefix}-resizable-dragger-${placement}`,
        `${componentPrefix}-resizable-dragger-${horizontal ? 'horizontal' : 'vertical'}`,
        resizing && `${componentPrefix}-resizable-dragger-dragging`,
        classes.dragger
      ]} style={inlineStyleText(styles.dragger) || undefined} {@attach connectResizeHandle}></div>{/if}
      {#if typeof drawerRender === 'function'}{@render drawerRender(section)}
      {:else if drawerRender}<DialogPanelContent value={computedSection} copy={copySection} />
      {:else}{@render section()}{/if}
    {/if}
  </div>
</dialog>
{/key}
</NoCompactStyle>
