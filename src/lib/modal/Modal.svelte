<script lang="ts">
  import '../style/base.css';
  import './modal.css';
  // Keeps the native dialog until the panel finishes. A named mask can finish its transition after
  // the modal state ends. Loading replaces content independently of visibility.
  import { flushSync, tick, untrack, type Snippet } from 'svelte';
  import { on } from 'svelte/events';
  import RenderContent from '../RenderContent.svelte';
  import { captureRenderContent } from '../render-content.engine';
  import NoCompactStyle from '../space/NoCompactStyle.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { getModalPrefixCss } from './modal-prefix.engine';
  import { useConfig } from '../config-provider/config-context';
  import { isolateFormItemStyle } from '../form/form-item-status';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { resolveModalClose } from './modal-close.engine';
  import { getModalLayout } from './modal-layout.engine';
  import { connectModalLocalLayout } from './modal-local-layout.dom';
  import { getModalScrollport } from './modal-origin.dom';
  import { resolveModalPart, resolveModalSemantics, type ModalSemanticBody }
    from './modal-semantic.engine';
  import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import { serializeInlineStyleLayers } from '../style/inline-style.engine';
  import { provideZIndex, useZIndex } from '../popup/z-index-context.svelte';
  import { useWatermarkPanel } from '../watermark/watermark-context';
  import { createDialogContainer } from '../dialog/dialog-container.model.svelte.js';
  import DialogPanelContent from '../dialog/DialogPanelContent.svelte';
  import type { DialogPanelNodeProps, DialogPanelRenderResult } from '../dialog/dialog-panel.types';
  import { connectDialogFocus } from '../dialog/dialog-focus.dom';
  import { resolveDialogFocusable, resolveDialogMask } from '../dialog/dialog-interaction.engine';
  import { createModalMotion, type ModalMotionPart, type ModalMotionSettings }
    from './modal-motion.dom';
  import type { CssMotionState } from '../motion/css-motion.dom';
  import type { CssMotionEvent } from '../motion/css-motion.types';
  import { getPopupActiveElement, isPopupFocusWithin } from '../popup/popup.dom';
  import type { ModalButtonProps, ModalContent, ModalProps as ModalComponentProps } from './modal.types';
  import ModalActionButton from './ModalActionButton.svelte';
  import ModalComputedFooter, { isModalFooterRenderer } from './ModalComputedFooter.svelte';
  import ModalFooterScope from './ModalFooterScope.svelte';
  import CloseOutlined from '../icon/CloseOutlined.svelte';
  import { defaultIconPrefix } from '../icon/icon-prefix.engine';
  import Skeleton from '../skeleton/Skeleton.svelte';

  export type ModalProps = ModalComponentProps;

  let {
    open = $bindable(false),
    panelRef = $bindable(),
    _renderSemanticContent,
    ...props
  }: ModalProps & {
    /** @internal A confirmation applies the body slot to its own content. */
    _renderSemanticContent?: Snippet<[body: ModalSemanticBody]>;
  } = $props();
  let {
    prefixCls: customizePrefixCls,
    title,
    children,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    footer,
    width = 520,
    height,
    centered,
    zIndex,
    closable,
    closeIcon,
    keyboard = true,
    mask,
    focusable,
    scrollLock = true,
    confirmLoading = false,
    loading = false,
    forceRender,
    destroyOnHidden,
    transitionName,
    maskTransitionName,
    mousePosition,
    okText,
    cancelText,
    okType = 'primary',
    okButtonProps,
    cancelButtonProps,
    onOk,
    onCancel,
    afterClose,
    afterOpenChange,
    getContainer,
    class: className = '',
    rootClassName,
    rootStyle,
    wrapClassName,
    wrapProps,
    bodyProps,
    maskProps,
    modalRender,
    style: contentStyle
  } = $derived(props);

  const config = useConfig();
  isolateFormItemStyle();
  const closeControl = $derived(resolveModalClose(closable, closeIcon, config.modal));
  const closeCallbacks = $derived(typeof closable === 'object' ? closable : undefined);
  const interaction = $derived.by(() => {
    const mergedMask = resolveDialogMask(mask, config.modal?.mask);
    const focus = resolveDialogFocusable(focusable, config.modal?.focusable, mergedMask.enabled);
    const restoreFocus = mergedMask.enabled && focus.restoreFocus;

    return {
      mask: mergedMask,
      trap: focus.trap,
      restoreFocus,
      focusTriggerAfterClose: focus.restoreFocus,
      native: focus.trap && restoreFocus,
      autoFocus: true
    };
  });
  let componentPrefix = $derived(config.getPrefixCls('modal', customizePrefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  const iconPrefix = $derived(config.iconPrefixCls);
  const customIconPrefix = $derived(iconPrefix === defaultIconPrefix ? undefined : iconPrefix);
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(
    runtimeStyles && getModalPrefixCss(componentPrefix, rootPrefix, iconPrefix)
  );
  const prefixScope = $derived(customIconPrefix
    ? `modal-prefix:${componentPrefix}:${rootPrefix}:${customIconPrefix}`
    : `modal-prefix:${componentPrefix}:${rootPrefix}`);
  const componentTheme = useComponentTheme('Modal');
  const designTheme = useDesignTokenContext();
  const placement = $derived(centered ?? config.modal?.centered);
  const layout = $derived(getModalLayout(
    width, height, placement, componentPrefix, designTheme.state.token, runtimeStyles
  ));
  const layer = useZIndex('container', () => zIndex);
  provideZIndex(() => layer.contextZIndex);
  const { classes, styles }: ReturnType<typeof resolveModalSemantics> = $derived.by(() => {
    const provider = config.modal;
    if (!provider?.classNames && !provider?.styles && !props.classNames && !props.styles) {
      return { classes: {}, styles: {} };
    }

    return resolveModalSemantics({
      ...props,
      open,
      width,
      mask: interaction.mask.enabled,
      focusable: {
        ...provider?.focusable, ...focusable,
        trap: interaction.trap, focusTriggerAfterClose: interaction.focusTriggerAfterClose
      },
      zIndex: layer.zIndex
    }, provider);
  });
  const wrapper = $derived.by(() => {
    const wrapperStyle = mergeInlineStyleLayers(layer.style, styles.wrapper);
    return resolveModalPart<HTMLDialogElement>(
      wrapProps, [wrapClassName, classes.wrapper], wrapperStyle || undefined
    );
  });
  const dialogStyle = $derived.by(() => {
    const layoutStyle = serializeInlineStyleLayers([layout.variables]);
    return inlineStyleText(
      componentTheme.style, rootStyle, styles.root, wrapper.style, layoutStyle
    ) || undefined;
  });
  const dialogLabel = $derived(ariaLabel ?? wrapper.attributes['aria-label']);
  const dialogLabelledBy = $derived(ariaLabelledBy ?? wrapper.attributes['aria-labelledby']);
  const semanticBody = $derived({
    className: classes.body,
    style: inlineStyleText(styles.body) || undefined
  });
  const body = $derived(resolveModalPart<HTMLDivElement>(
    bodyProps, [`${componentPrefix}-body`, !_renderSemanticContent && classes.body],
    _renderSemanticContent ? undefined : styles.body
  ));
  const watermarkPanel = useWatermarkPanel();
  const generatedId = $props.id();
  const titleId = `ant-modal-${generatedId}`;
  let dialog = $state<HTMLDialogElement>();
  let backdrop = $state<HTMLDivElement>();
  let backdropPointer: number | undefined;
  let presented = $state(false);
  let closingNode = $state.raw<HTMLDialogElement>();
  let openingTrigger: HTMLElement | undefined;
  let visited = $state(false);
  let panelMotion = $state.raw<CssMotionState>({});
  let maskMotion = $state.raw<CssMotionState>({});
  let transformOrigin = $state<string>();
  const maskLeaving = $derived(maskMotion.phase === 'leave');
  const modalRenderer = $derived(typeof modalRender === 'function' ? undefined : modalRender);
  // У сниппетов сохраняется прежний eager SSR. Вычисляемый рендер ждёт открытия или forceRender.
  const preload = $derived(forceRender ?? (
    destroyOnHidden === undefined && !modalRenderer && !isModalFooterRenderer(footer)
  ));
  const requestedOpen = $derived(open && !closingNode);
  const renderPanel = $derived(requestedOpen || presented || preload || (visited && !destroyOnHidden));
  const renderDialog = $derived(renderPanel || maskLeaving);
  const panelNodeProps = $derived<DialogPanelNodeProps>({
    class: [`${componentPrefix}-container`, classes.container].filter(Boolean).join(' '),
    style: styles.container,
    children: modalParts
  });
  const livePanel = $derived.by(() => ({
    renderer: modalRender,
    computed: Boolean(modalRenderer),
    node: panelNodeProps,
    content: modalRenderer && (open || renderPanel)
      ? modalRenderer.render(modalContent, panelNodeProps)
      : undefined
  }));
  const authored = $derived({
    title,
    children,
    footer,
    loading,
    close: closeControl,
    okText,
    cancelText,
    okButtonProps,
    cancelButtonProps,
    inheritedOk: config.modal?.okButtonProps,
    inheritedCancel: config.modal?.cancelButtonProps
  });
  let retained = $state.raw<typeof authored>();
  let retainedPanel = $state.raw<typeof livePanel>();
  const cacheContent = $derived(!open && !preload && visited);
  const sections = $derived(cacheContent ? retained ?? authored : authored);
  const panelLoading = $derived(isModalFooterRenderer(sections.footer) ? sections.loading : loading);
  const panel = $derived(cacheContent && (modalRenderer || retainedPanel?.computed)
    ? retainedPanel ?? livePanel
    : livePanel);
  const hasTitle = $derived(!_renderSemanticContent
    && sections.title != null && sections.title !== false && sections.title !== '');

  $effect.pre(() => {
    if (!renderPanel) {
      retained = undefined;
      retainedPanel = undefined;
    }
    else {
      // Как в rc-dialog, рендер вычисляется и в скрытом состоянии, а показывается снимок.
      const current = livePanel;
      if (!cacheContent) {
        retained = captureContent();
        retainedPanel = { ...current, content: capturePanelContent(current.content) };
      }
    }
  });

  /** Кэширует состав результата и атрибуты копий без копирования Snippet. */
  function capturePanelContent(value: DialogPanelRenderResult): DialogPanelRenderResult {
    if (Array.isArray(value)) {
      return value.map(capturePanelContent);
    }
    if (value && typeof value === 'object' && 'panel' in value) {
      const props = { ...value.panel };
      if (props.style && typeof props.style === 'object') {
        props.style = inlineStyleText(props.style);
      }
      if (Array.isArray(props.children)) {
        props.children = captureRenderContent(props.children);
      }
      return { panel: props };
    }

    return value;
  }

  function captureContent(): typeof authored {
    const current = authored;
    const close = current.close;
    const closeIcon = close?.icon;
    const savedCloseIcon = Array.isArray(closeIcon)
      ? closeIcon.map(part => captureRenderContent(part)) : closeIcon;
    return {
      title: captureRenderContent(current.title),
      children: captureRenderContent(current.children),
      footer: Array.isArray(current.footer) ? captureRenderContent(current.footer) : current.footer,
      loading: current.loading,
      close: close && { ...close, icon: savedCloseIcon },
      okText: captureRenderContent(current.okText),
      cancelText: captureRenderContent(current.cancelText),
      okButtonProps: captureButton(current.okButtonProps),
      cancelButtonProps: captureButton(current.cancelButtonProps),
      inheritedOk: captureButton(current.inheritedOk),
      inheritedCancel: captureButton(current.inheritedCancel)
    };
  }

  // Keep absent overrides absent so the retained local settings still inherit correctly.
  function captureButton(options: ModalButtonProps | undefined) {
    if (!options) {
      return undefined;
    }
    const saved = { ...options };
    if (Array.isArray(saved.icon)) {
      saved.icon = captureRenderContent(saved.icon);
    }
    const loading = saved.loading;
    if (loading && typeof loading === 'object' && Array.isArray(loading.icon)) {
      saved.loading = { ...loading, icon: captureRenderContent(loading.icon) };
    }
    return saved;
  }

  const motionToken = $derived(designTheme.state.token);
  const namedMotion = $derived(transitionName !== undefined || maskTransitionName !== undefined);
  const motionSettings = $derived<ModalMotionSettings>({
    token: motionToken,
    named: namedMotion,
    masked: interaction.mask.enabled,
    forceRender: forceRender === true,
    rootPrefix,
    transitionName,
    maskTransitionName,
    mousePosition
  });
  const cssMask = $derived(namedMotion || Boolean(maskMotion.phase));
  const customMask = $derived(Boolean(classes.mask || inlineStyleText(styles.mask) || maskProps));
  const elementBackdrop = $derived((cssMask || customMask) && (open || presented || maskLeaving));
  const backdropVisible = $derived(cssMask && elementBackdrop
    ? (open && interaction.mask.enabled) || maskLeaving
    : interaction.mask.enabled);
  const semanticMaskStyle = $derived(mergeInlineStyleLayers(
    customMask ? layer.style : undefined, styles.mask
  ) || undefined);
  const maskPart = $derived(resolveModalPart<HTMLDivElement>(
    maskProps, [elementBackdrop && `${componentPrefix}-mask`, classes.mask], semanticMaskStyle
  ));
  const maskStyle = $derived(inlineStyleText(
    maskMotion.style, backdropVisible ? maskPart.style : undefined
  ) || undefined);
  const panelStyle = $derived(inlineStyleText(
    panelMotion.style, config.modal?.style, contentStyle,
    transformOrigin ? `transform-origin:${transformOrigin}` : undefined,
    layout.height === undefined ? undefined : 'height:100%'
  ) || undefined);
  const stockZoom = $derived(transitionName === undefined || transitionName === `${rootPrefix}-zoom`);
  const stockFade = $derived(maskTransitionName === undefined || maskTransitionName === `${rootPrefix}-fade`);
  const zoomFrame = $derived(stockZoom ? stockFrame(panelMotion) : undefined);
  const fadeFrame = $derived(stockFade ? stockFrame(maskMotion) : undefined);
  let runtime = $state.raw<{
    sync(open: boolean, settings: ModalMotionSettings, movingMask: boolean): void;
    closed(): void;
    closeDetached(): void;
    canAnimateClose(options: ModalMotionSettings): boolean;
    end(part: ModalMotionPart, event: CssMotionEvent): void;
    readonly projected: boolean;
  }>();
  const container = createDialogContainer(() => ({
    component: 'modal',
    open: requestedOpen,
    renderContent: renderPanel,
    forceRender,
    getContainer,
    getPopupContainer: config.getPopupContainer,
    // A detached panel or an immediate close settles on the current attachment.
    resolveWhenClosed: !closingNode && (!destroyOnHidden || renderDialog) && (
      requestedOpen || !presented || untrack(() =>
        dialog?.isConnected === true && runtime?.canAnimateClose(motionSettings) !== false)
    ),
    portalByDefault: !interaction.native && (open || presented || maskLeaving),
    style: dialogStyle,
    onPointerDown: handlePointerDown,
    onPointerUp: handlePointerUp,
    onPointerCancel: () => { backdropPointer = undefined; }
  }), () => Object.values(props));
  // Сохраняет поверхность для проекции, если локальный контейнер меняется во время fade.
  const localBackdrop = $derived(interaction.native && container.target !== undefined
    && (open || presented));
  const scrollUnlocked = $derived.by(() => {
    if (!scrollLock) {
      return true;
    }
    if (interaction.native) {
      return false;
    }

    const target = container.target;
    return target === false || target !== undefined && target !== dialog?.ownerDocument.body;
  });

  $effect(() => {
    const current = runtime;
    const node = dialog;
    const connected = container.connected;
    const requested = requestedOpen;
    const completingClose = closingNode === node;
    const settings = motionSettings;
    const movingMask = maskLeaving;
    if (!current || !node) {
      return;
    }

    if (!node.isConnected) {
      if (!requested) {
        queueMicrotask(() => {
          if (runtime === current && !requestedOpen && !node.isConnected) {
            current.closeDetached();
          }
        });
      }
      return;
    }

    if (connected && !completingClose) untrack(() => current.sync(requested, settings, movingMask));
  });

  $effect(() => {
    if (!open && !presented && destroyOnHidden && !preload) {
      visited = false;
    }
  });

  function connectDialog(node: HTMLDialogElement) {
    const focus = connectDialogFocus(node, () => interaction, controls => {
      const autofocus = controls.find(control => control.hasAttribute('autofocus'));
      return autofocus ?? (interaction.trap ? controls[0] : undefined);
    });
    const motion = createModalMotion(node, {
      settled,
      paint,
      origin: value => { transformOrigin = value; }
    });
    const localLayout = connectModalLocalLayout(node, () => ({
      local: container.target !== undefined, style: dialogStyle,
      width: layout.width, height: layout.height
    }));
    let shown = false;
    let passiveMask = false;
    let pendingRestore: (() => void) | undefined;

    function sync(visible: boolean, options: ModalMotionSettings, movingMask: boolean) {
      if (visible) {
        releaseMask();
        if (node.open) {
          focus.sync();
        }
        else {
          openingTrigger = focus.open(openingTrigger);
        }

        shown = node.open;
        if (shown) {
          pendingRestore = undefined;
          presented = true;
        }
      }
      localLayout.sync();
      if (node.open || movingMask) {
        motion.sync(visible, options);
      }
    }

    function paint(part: ModalMotionPart, state: CssMotionState, commit?: boolean) {
      if (runtime !== current) {
        return;
      }
      function apply() {
        if (part === 'panel') {
          panelMotion = state;
        }
        else {
          maskMotion = state;
          if (state.phase !== 'leave') releaseMask();
        }
      }

      if (commit) flushSync(apply);
      else apply();
    }

    function presentMask(keepNativeLayer: boolean) {
      passiveMask = true;
      node.inert = true;
      node.setAttribute('aria-hidden', 'true');
      // The top dialog's mask stays above the previous dialog while preserving access to its elements.
      if (keepNativeLayer && typeof node.showPopover === 'function') {
        node.popover = 'manual';
        node.showPopover();
      }
    }

    function releaseMask() {
      if (!passiveMask) {
        return;
      }

      passiveMask = false;
      if (typeof node.hidePopover === 'function' && node.matches(':popover-open')) {
        node.hidePopover();
      }
      node.removeAttribute('popover');
      node.removeAttribute('aria-hidden');
      node.inert = false;
    }

    function settled(visible: boolean) {
      if (!node.open || open !== visible) {
        return;
      }
      if (visible) {
        afterOpenChange?.(true);
      }
      else {
        const keepNativeLayer = maskLeaving && focus.ownsNativeLayer();
        // The queued close event finishes this phase before another opening uses the node.
        closingNode = node;
        pendingRestore = focus.close();
        if (maskLeaving && node.isConnected) presentMask(keepNativeLayer);
        localLayout.sync();
      }
    }

    function closed() {
      // Changing the mode also creates a close event. Notify the owner when the dialog actually closes.
      if (node.open || !shown) {
        return;
      }

      shown = false;
      const restore = pendingRestore ?? focus.close();
      pendingRestore = undefined;
      openingTrigger = undefined;
      motion.closed();
      const destroy = destroyOnHidden === true && forceRender !== true;
      const afterCloseButton = closeCallbacks?.afterClose;
      const completingClose = closingNode === node;
      const reopen = completingClose && open;
      try {
        finishClose(destroy, reopen);
        restore?.();
        afterCloseButton?.();
        afterClose?.();
        afterOpenChange?.(false);
      }
      finally {
        // With destroyOnHidden, callbacks can still access the mask before it is removed with the wrapper.
        if (destroy) motion.reset();
        if (completingClose) closingNode = undefined;
      }
    }

    /** Completes an owner-requested close when removing the portal prevents a native close event. */
    function closeDetached() {
      if (!shown) {
        return;
      }

      pendingRestore ??= focus.close();
      motion.reset();
      closed();
    }

    const current = {
      sync, closed, closeDetached, canAnimateClose: motion.canAnimateClose, end: motion.end,
      get projected() { return localLayout.projected; }
    };
    panelMotion = {};
    maskMotion = {};
    visited = true;
    runtime = current;
    return () => {
      const document = node.ownerDocument;
      const active = getPopupActiveElement(node);
      const restore = pendingRestore ?? focus.close();
      releaseMask();
      localLayout.reset();
      motion.reset();
      if (runtime === current) {
        runtime = undefined;
        presented = false;
        if (!open) openingTrigger = undefined;
      }

      if (active && active !== document.body && !isPopupFocusWithin(node, active)) {
        return;
      }
      if (restore) {
        void tick().then(() => {
          const focused = document.activeElement;
          if (!focused || focused === document.body || focused === node) {
            restore();
          }
        });
      }
    };
  }

  function finishClose(destroy: boolean, reopen: boolean) {
    if (destroy) {
      // afterClose sees the children removed and cleanup complete.
      flushSync(() => {
        if (open && !reopen) open = false;
        presented = false;
        visited = false;
      });
    }
    else {
      if (open && !reopen) open = false;
      presented = false;
    }
  }

  function bindPanel(node: HTMLDivElement) {
    const owner = node.closest('dialog');
    if (!owner) {
      return;
    }

    panelRef = owner;
    return () => {
      if (panelRef === owner) panelRef = undefined;
    };
  }

  function stockFrame(motion: CssMotionState) {
    if (!motion.phase) {
      return undefined;
    }
    if (motion.step === 'active') {
      return motion.phase === 'leave' ? 'leave' : 'enter';
    }

    return motion.phase === 'leave' ? undefined : 'before';
  }

  function handleEndPanelMotion(event: CssMotionEvent) {
    runtime?.end('panel', event);
  }

  function listenForAnimationCancel(node: HTMLElement) {
    return on(node, 'animationcancel', event => runtime?.end('panel', event));
  }

  function listenForMaskMotion(node: HTMLDivElement) {
    const events = ['animationend', 'animationcancel', 'transitionend', 'transitioncancel'] as const;
    const listeners = events.map(type => on(node, type, event => runtime?.end('mask', event)));
    return () => {
      for (const remove of listeners) remove();
    };
  }

  function handleClose(event: Event) {
    if (event.currentTarget === dialog) runtime?.closed();
  }

  function handleCancelRequest() {
    if (confirmLoading) {
      return;
    }

    // Both callbacks belong to the render that started the dismissal.
    const notifyCancel = onCancel;
    const notifyClose = closeCallbacks?.onClose;
    container.notifyOwner(() => {
      open = false;
      notifyCancel?.();
      notifyClose?.();
    });
  }

  function handleCancel(event: Event) {
    event.preventDefault();

    if (keyboard) {
      handleCancelRequest();
    }
  }

  function handlePointerDown(event: PointerEvent) {
    if (event.button === 0 && event.target === dialog && runtime?.projected) {
      // Прозрачный нативный backdrop получает клики за границей локальной маски.
      event.preventDefault();
    }
    backdropPointer = event.button === 0 && isBackdrop(event)
      && !(event.defaultPrevented && (wrapProps || maskProps)) ? event.pointerId : undefined;
  }

  function isBackdrop(event: PointerEvent) {
    const node = dialog;
    if (!node) return false;

    const projected = runtime?.projected;
    const target = projected ? physicalPointerTarget(node, event) : event.target;
    const maskLayer = backdrop?.parentElement;
    if (target === backdrop || target === maskLayer && maskLayer?.hasAttribute('data-ant-modal-mask-layer')) {
      return true;
    }
    const scrolling = projected && node.hasAttribute('data-ant-modal-scrolling');
    if (scrolling && target === getModalScrollport(node)) {
      return true;
    }
    if (projected || target !== node || !node.matches(':modal')) {
      return false;
    }

    const bounds = node.getBoundingClientRect();

    return event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom;
  }

  /** Проверяет отсечённую область и при неявном pointer capture у touch. */
  function physicalPointerTarget(node: HTMLDialogElement, event: PointerEvent) {
    const root = node.getRootNode();
    const document = node.ownerDocument;
    const view = document.defaultView;
    const scope = view && root instanceof view.ShadowRoot ? root : document;
    return scope.elementFromPoint(event.clientX, event.clientY);
  }

  function handlePointerUp(event: PointerEvent) {
    const start = backdropPointer;
    backdropPointer = undefined;
    // In the upstream wrapper, substituting these handlers takes over background dismissal.
    if ((wrapProps && ('onclick' in wrapProps || 'onmousedown' in wrapProps))
      || (event.defaultPrevented && (wrapProps || maskProps))) {
      return;
    }

    if (start === event.pointerId && interaction.mask.closable && isBackdrop(event)) {
      handleCancelRequest();
    }
  }

  function handleOk() {
    const notifyOk = onOk;
    const notifyClose = closeCallbacks?.onClose;
    container.notifyOwner(() => {
      if (notifyOk) notifyOk();
      else open = false;
      notifyClose?.();
    });
  }
</script>

<style>
  :global(html:has(dialog.ant-svelte-dialog[open]:not([data-ant-dialog-unlocked]))) {
    overflow: hidden;
  }
  .ant-svelte-dialog {
    max-width: calc(100vw - 32px);
    max-height: calc(100dvh - 48px);
    padding: 0;
    border: 0;
    overflow: visible;
    background: transparent;
    color: var(--ant-color-text);
  }
  .ant-svelte-dialog {
    --ant-svelte-modal-offset: 24px;
    --ant-svelte-modal-content-max-height: calc(100dvh - var(--ant-svelte-modal-offset) - 24px);
    z-index: var(--ant-z-index-popup-base, 1000);
  }
  .ant-svelte-dialog[data-ant-modal-managed] {
    position: fixed;
    inset: 0;
    margin: auto;
  }
  .ant-svelte-dialog[data-ant-modal-layout] { max-width: var(--ant-svelte-modal-max-width); }
  .ant-svelte-dialog[data-ant-modal-layout='static'] {
    --ant-svelte-modal-max-width: calc(100vw - 2 * var(--ant-margin, 16px));
    --ant-svelte-modal-top: 100px;
    --ant-svelte-modal-active-sm: initial;
    --ant-svelte-modal-active-md: initial;
    --ant-svelte-modal-active-lg: initial;
    --ant-svelte-modal-active-xl: initial;
    --ant-svelte-modal-active-xxl: initial;
    --ant-svelte-modal-active-xxxl: initial;
    --ant-svelte-modal-width: var(--ant-svelte-modal-active-xxxl,
      var(--ant-svelte-modal-active-xxl,
      var(--ant-svelte-modal-active-xl,
      var(--ant-svelte-modal-active-lg,
      var(--ant-svelte-modal-active-md,
      var(--ant-svelte-modal-active-sm,
      var(--ant-svelte-modal-width-xs, var(--ant-svelte-modal-width-fallback))))))));
  }
  @media (max-width: 767px) {
    .ant-svelte-dialog[data-ant-modal-layout='static'] {
      --ant-svelte-modal-max-width: calc(100vw - 16px);
      --ant-svelte-modal-top: calc(100px + var(--ant-margin-xs, 8px));
    }
  }
  @media (min-width: 576px) {
    .ant-svelte-dialog[data-ant-modal-layout='static'] {
      --ant-svelte-modal-active-sm: var(--ant-svelte-modal-width-sm);
    }
  }
  @media (min-width: 768px) {
    .ant-svelte-dialog[data-ant-modal-layout='static'] {
      --ant-svelte-modal-active-md: var(--ant-svelte-modal-width-md);
    }
  }
  @media (min-width: 992px) {
    .ant-svelte-dialog[data-ant-modal-layout='static'] {
      --ant-svelte-modal-active-lg: var(--ant-svelte-modal-width-lg);
    }
  }
  @media (min-width: 1200px) {
    .ant-svelte-dialog[data-ant-modal-layout='static'] {
      --ant-svelte-modal-active-xl: var(--ant-svelte-modal-width-xl);
    }
  }
  @media (min-width: 1600px) {
    .ant-svelte-dialog[data-ant-modal-layout='static'] {
      --ant-svelte-modal-active-xxl: var(--ant-svelte-modal-width-xxl);
    }
  }
  @media (min-width: 1920px) {
    .ant-svelte-dialog[data-ant-modal-layout='static'] {
      --ant-svelte-modal-active-xxxl: var(--ant-svelte-modal-width-xxxl);
    }
  }
  .ant-svelte-dialog[data-ant-modal-top] {
    --ant-svelte-modal-offset: min(var(--ant-svelte-modal-top, 100px), max(0px, 100dvh - 96px));
    inset-block-start: var(--ant-svelte-modal-offset);
    inset-block-end: auto;
    margin-block: 0;
    max-height: calc(100dvh - var(--ant-svelte-modal-offset) - 24px);
  }
  .ant-svelte-dialog::backdrop { background: var(--ant-color-bg-mask); }
  .ant-svelte-dialog[data-ant-modal-mask-blur]::backdrop,
  [data-ant-modal-mask][data-ant-modal-mask-blur],
  .ant-svelte-dialog[data-ant-modal-projected][data-ant-modal-local-mask]
    > [data-ant-modal-scroll] > [data-ant-modal-mask-layer]
    > [data-ant-modal-backdrop][data-ant-modal-mask-blur] {
    backdrop-filter: blur(4px);
  }
  .ant-svelte-dialog[data-ant-modal-element-mask]::backdrop,
  .ant-svelte-dialog[data-ant-modal-projected]::backdrop {
    background: transparent;
    backdrop-filter: none;
  }
  .ant-svelte-dialog[data-ant-modal-mask-tail]:not([open]) {
    display: block;
    position: fixed;
    pointer-events: none;
  }
  .ant-svelte-dialog[data-ant-modal-mask-tail]:not([open])
    > [data-ant-modal-scroll] > [data-ant-modal-scroll-content] { display: none; }
  [data-ant-modal-backdrop] {
    position: fixed;
    inset: 0;
    z-index: -1;
  }
  [data-ant-modal-mask-layer] {
    position: fixed;
    inset: 0;
    z-index: -1;
  }
  .ant-svelte-dialog:not([data-ant-modal-managed]) > [data-ant-modal-scroll] > [data-ant-modal-mask-layer],
  [data-ant-modal-mask-layer] > [data-ant-modal-backdrop] { pointer-events: none; }
  .ant-svelte-dialog[data-ant-modal-local-mask]:not([data-ant-modal-projected])
    > [data-ant-modal-scroll] > [data-ant-modal-mask-layer] { visibility: hidden; }
  .ant-svelte-dialog[data-ant-modal-projected]:not([data-ant-modal-scrolling])
    > [data-ant-modal-scroll] > [data-ant-modal-mask-layer],
  .ant-svelte-dialog[data-ant-modal-scrolling] > [data-ant-modal-scroll] {
    position: absolute;
    inset: var(--ant-svelte-modal-local-mask-top) auto auto var(--ant-svelte-modal-local-mask-left);
    width: var(--ant-svelte-modal-local-mask-width);
    height: var(--ant-svelte-modal-local-mask-height);
    transform-origin: 0 0;
    transform: var(--ant-svelte-modal-local-mask-transform);
    pointer-events: auto;
  }
  /* Share the mask's coordinate plane while letting the browser scroll and focus the live panel. */
  [data-ant-modal-scroll],
  [data-ant-modal-scroll-content] { display: contents; }
  .ant-svelte-dialog[data-ant-modal-scrolling] > [data-ant-modal-scroll] {
    display: block;
    overflow: auto;
  }
  .ant-svelte-dialog[data-ant-modal-scrolling]
    > [data-ant-modal-scroll] > [data-ant-modal-scroll-content] {
    display: block;
    position: absolute;
    top: var(--ant-svelte-modal-scroll-top);
    left: var(--ant-svelte-modal-scroll-left);
    width: var(--ant-svelte-modal-scroll-width);
    min-width: var(--ant-svelte-modal-scroll-min-width, 0px);
    max-width: var(--ant-svelte-modal-scroll-max-width, none);
    height: var(--ant-svelte-modal-scroll-height);
    margin-right: var(--ant-svelte-modal-scroll-right-margin, 0px);
    margin-bottom: var(--ant-svelte-modal-scroll-bottom);
    transform-origin: 0 0;
    transform: var(--ant-svelte-modal-scroll-transform);
  }
  /* A sticky mask keeps its paint and native event target as the content scrolls over it. */
  .ant-svelte-dialog[data-ant-modal-scrolling]
    > [data-ant-modal-scroll] > [data-ant-modal-mask-layer] {
    position: sticky;
    top: 0;
    width: 100%;
    height: 0;
  }
  .ant-svelte-dialog[data-ant-modal-scrolling]
    > [data-ant-modal-scroll] > [data-ant-modal-mask-layer] > [data-ant-modal-backdrop] {
    position: absolute;
    height: var(--ant-svelte-modal-local-mask-height);
  }
  .ant-svelte-dialog[data-ant-modal-local-content] { --ant-svelte-modal-content-max-height: none; }
  [data-ant-modal-mask],
  .ant-svelte-dialog[data-ant-modal-projected][data-ant-modal-local-mask]
    > [data-ant-modal-scroll] > [data-ant-modal-mask-layer]
    > [data-ant-modal-backdrop] { background: var(--ant-color-bg-mask); }
  [data-ant-modal-zoom='before'] { opacity: 0; }
  [data-ant-modal-zoom='enter'] { animation: antZoomIn var(--ant-svelte-modal-zoom-in) both; }
  [data-ant-modal-zoom='leave'] { animation: antZoomOut var(--ant-svelte-modal-zoom-out) both; }
  [data-ant-modal-fade='before'] { opacity: 0; }
  [data-ant-modal-fade='enter'] { animation: antFadeIn var(--ant-svelte-modal-fade) linear both; }
  [data-ant-modal-fade='leave'] { animation: antFadeOut var(--ant-svelte-modal-fade) linear both; }
  @keyframes antZoomIn {
    from {
      transform: scale(0.2);
      opacity: 0;
    }
    to {
      transform: scale(1);
      opacity: 1;
    }
  }
  @keyframes antZoomOut {
    from {
      transform: scale(1);
      opacity: 1;
    }
    to {
      transform: scale(0.2);
      opacity: 0;
    }
  }
  @keyframes antFadeIn {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
  @keyframes antFadeOut {
    from {
      opacity: 1;
    }
    to {
      opacity: 0;
    }
  }
  [data-ant-modal-panel] {
    top: auto;
    max-width: none;
    width: 100%;
    margin: 0;
    padding: 0;
  }
  [data-ant-modal-container] {
    max-height: var(--ant-svelte-modal-content-max-height);
    overflow: auto;
  }
  [data-ant-modal-title] { padding-inline-end: 32px; }
  [data-ant-modal-close] {
    display: flex;
    align-items: center;
    justify-content: center;
  }
</style>

{#snippet CloseIcon(icon: ModalContent | undefined)}
  {#if icon === undefined}<CloseOutlined class={`${componentPrefix}-close-icon`} />
  {:else}<RenderContent value={icon} />{/if}
{/snippet}

{#snippet OkBtn()}
  <ModalActionButton
    inherited={sections.inheritedOk}
    options={sections.okButtonProps}
    type={okType}
    loading={confirmLoading}
    text={sections.okText === undefined ? config.locale.okText : sections.okText}
    action={handleOk}
  />
{/snippet}

{#snippet CancelBtn()}
  <ModalActionButton
    inherited={sections.inheritedCancel}
    options={sections.cancelButtonProps}
    disabled={confirmLoading}
    text={sections.cancelText === undefined ? config.locale.cancelText : sections.cancelText}
    action={handleCancelRequest}
  />
{/snippet}

{#snippet defaultFooter()}
  {@render CancelBtn()}{@render OkBtn()}
{/snippet}

{#snippet backdropSurface()}
  <div
    data-ant-modal-backdrop
    aria-hidden="true"
    {...backdropVisible ? maskPart.attributes : {}}
    data-ant-modal-mask={backdropVisible && (!interaction.native || elementBackdrop) || undefined}
    data-ant-modal-mask-blur={interaction.mask.blur || undefined}
    data-ant-modal-fade={fadeFrame}
    class={[backdropVisible && maskPart.classes, maskMotion.className]}
    style={maskStyle}
    {@attach listenForMaskMotion}
    bind:this={backdrop}
  ></div>
{/snippet}

{#snippet modalParts()}
    {#if sections.close}
      <button type="button" data-ant-modal-close
        class={[`${componentPrefix}-close`, classes.close]}
        style={inlineStyleText(styles.close) || undefined}
        aria-label={config.locale.closeText} {...sections.close.attributes}
        disabled={confirmLoading || sections.close.disabled} onclick={handleCancelRequest}>
        {#if sections.close.icon !== null}
          {#if designTheme.enabled}
            <span data-ant-modal-close-x class={`${componentPrefix}-close-x`}>
              {@render CloseIcon(sections.close.icon)}
            </span>
          {:else}
            {@render CloseIcon(sections.close.icon)}
          {/if}
        {/if}
      </button>
    {/if}
    {#if hasTitle}
      <div data-ant-modal-header class={[`${componentPrefix}-header`, classes.header]}
        style={inlineStyleText(styles.header) || undefined}>
        <h2 id={titleId} data-ant-modal-title class={[`${componentPrefix}-title`, classes.title]}
          style={inlineStyleText(styles.title) || undefined}><RenderContent value={sections.title} /></h2>
      </div>
    {/if}
    <div {...body.attributes} data-ant-modal-body class={body.classes}
      style={inlineStyleText(body.style) || undefined}>
      {#if panelLoading}
        <Skeleton active title={false} paragraph={{ rows: 4 }}
          rootClassName={`${componentPrefix}-body-skeleton`} />
      {:else if _renderSemanticContent}
        {@render _renderSemanticContent(semanticBody)}
      {:else}
        <RenderContent value={sections.children} />
      {/if}
    </div>
    {#if sections.footer !== null && !panelLoading}
      <div data-ant-modal-footer class={[`${componentPrefix}-footer`, classes.footer]}
        style={inlineStyleText(styles.footer) || undefined}>
        <ModalFooterScope>
          {#if sections.footer === undefined}
            {@render defaultFooter()}
          {:else if typeof sections.footer === 'function'}
            {@render sections.footer(defaultFooter, { OkBtn, CancelBtn })}
          {:else if isModalFooterRenderer(sections.footer)}
            <ModalComputedFooter renderer={sections.footer} original={defaultFooter}
              buttons={{ OkBtn, CancelBtn }} retain={cacheContent} />
          {:else}
            <RenderContent value={sections.footer} />
          {/if}
        </ModalFooterScope>
      </div>
    {/if}
{/snippet}

{#snippet containerNode({ children, style, ...attributes }: DialogPanelNodeProps)}
  <div {...attributes} data-ant-modal-container style={inlineStyleText(style) || undefined}
    {@attach panel.renderer ? undefined : watermarkPanel}>
    {#if children === modalParts}{@render modalParts()}
    {:else}<RenderContent value={children} />{/if}
  </div>
{/snippet}

{#snippet modalContent()}{@render containerNode(panel.node)}{/snippet}
{#snippet copyContainer(attributes: DialogPanelNodeProps)}
  {@render containerNode({ ...panel.node, ...attributes })}
{/snippet}

<!-- The keyed range contains only the dialog being moved. The head style anchors stay outside. -->
<NoCompactStyle>
{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={prefixScope} />{/if}{#if layout.css && layout.scope}<ThemeScopeStyle css={layout.css} scope={layout.scope} />{/if}
{@render container.hydrationMarker?.()}{#if renderDialog}{#key container.key}<dialog
  {...wrapper.attributes}
  data-ant-modal-prefix={componentPrefix} data-ant-modal-root-prefix={rootPrefix}
  data-ant-modal-icon-prefix={customIconPrefix}
  data-ant-modal-layout={layout.scope}
  data-ant-modal-top={placement === false || undefined}
  data-ant-modal-managed={!interaction.native || undefined}
  data-ant-modal-element-mask={elementBackdrop || undefined}
  data-ant-modal-local-mask={localBackdrop && !elementBackdrop || undefined}
  data-ant-modal-mask-tail={maskLeaving || undefined}
  data-ant-modal-mask-blur={interaction.mask.enabled && interaction.mask.blur || undefined}
  data-ant-dialog-unlocked={scrollUnlocked || undefined}
  bind:this={dialog}
  tabindex={wrapper.attributes.tabindex ?? (interaction.native ? undefined : -1)}
  class={[
    'ant-svelte-dialog ant-modal-css-var',
    componentTheme.className,
    placement && `${componentPrefix}-centered`,
    className,
    rootClassName,
    classes.root,
    wrapper.classes
  ]}
  style={dialogStyle}
  style:width={layout.width}
  style:height={layout.height}
  style:--ant-svelte-modal-zoom-in={zoomFrame ? `${motionToken.motionDurationSlow} ${motionToken.motionEaseOutCirc}` : undefined}
  style:--ant-svelte-modal-zoom-out={zoomFrame ? `${motionToken.motionDurationMid} ${motionToken.motionEaseInOutCirc}` : undefined}
  style:--ant-svelte-modal-fade={fadeFrame ? motionToken.motionDurationMid : undefined}
  dir={wrapper.attributes.dir ?? config.direction}
  aria-label={dialogLabel}
  aria-labelledby={dialogLabelledBy ?? (dialogLabel?.trim() ? undefined : hasTitle ? titleId : undefined)}
  aria-modal={interaction.trap || undefined}
  oncancel={handleCancel}
  onclose={handleClose}
  {...container.portalAttributes}
  {@attach connectDialog}
>
  <div data-ant-modal-scroll>
  {#if !interaction.native || elementBackdrop || localBackdrop}
    {#if localBackdrop || elementBackdrop && (customMask || container.target !== undefined)}
      <div data-ant-modal-mask-layer>{@render backdropSurface()}</div>
    {:else}
      {@render backdropSurface()}
    {/if}
  {/if}
  {#if renderPanel && container.contentReady}<div data-ant-modal-scroll-content><div
    data-ant-modal-panel data-ant-modal-prefix={componentPrefix}
    data-ant-modal-root-prefix={rootPrefix}
    data-ant-modal-icon-prefix={customIconPrefix}
    class={[componentPrefix, config.modal?.class, panelMotion.className]}
    data-ant-modal-zoom={zoomFrame}
    style={panelStyle}
    {@attach bindPanel}
    {@attach listenForAnimationCancel}
    onanimationend={handleEndPanelMotion}
    ontransitionend={handleEndPanelMotion} ontransitioncancel={handleEndPanelMotion}>
    {#if panel.renderer}
      <div data-ant-modal-render class={`${componentPrefix}-render`} {@attach watermarkPanel}>
        {#if typeof panel.renderer === 'function'}{@render panel.renderer(modalContent)}
        {:else}<DialogPanelContent value={panel.content} copy={copyContainer} />{/if}
      </div>
    {:else}
      {@render modalContent()}
    {/if}
  </div></div>{/if}
  </div>
</dialog>
{/key}{/if}
</NoCompactStyle>
