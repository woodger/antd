<script lang="ts">
  // Displays hidden tabs in a popup. A change in list state cancels pending focus and hover
  // requests.
  import { flushSync, onDestroy, tick, untrack, type Snippet } from 'svelte';
  import { createAttachmentKey } from 'svelte/attachments';
  import type { FocusEventHandler, TouchEventHandler } from 'svelte/elements';
  import { on } from 'svelte/events';
  import RenderContent from '../RenderContent.svelte';
  import { useConfig } from '../config-provider/config-context';
  import { encodeDomIdKey } from '../dom-id';
  import {
    connectPopup, getPopupActiveElement, isNativeOutsidePress, isPopupFocusWithin, watchPopupMouseLeave
  } from '../popup/popup.dom';
  import { notifyPopupClick } from '../popup/popup-ownership.dom';
  import PopupMask from '../popup/PopupMask.svelte';
  import { usePopupClick } from '../popup/popup-click.model.svelte';
  import { usePopupContentCache } from '../popup/popup-content.model.svelte';
  import { usePopupAlignmentClass } from '../popup/popup-alignment-class.model.svelte';
  import { connectPopupPortal } from '../popup/popup-portal.dom';
  import { captureRenderContent } from '../render-content.engine';
  import { resolveDropdownMotionName } from '../dropdown/dropdown.engine';
  import { getTooltipDelay } from '../tooltip/tooltip.engine';
  import { getPopupPlacement, type PopupFlipCache } from '../popup/popup-position.engine';
  import { getTabsMoreActions, getTabsMorePlacements } from './tabs-more.engine';
  import { watchTabsMoreScroll } from './tabs-more.dom';
  import { createTabsMoreAlignment } from './tabs-more-alignment.dom';
  import { getTabsClickEvent } from './tabs.dom';
  import { createTabsPaneMotion, type TabsPaneMotionState } from './tabs-motion.dom';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import type { CSSStyle } from '../style/inline-style.types';
  import { useToken } from '../theme/theme-context.svelte';
  import { getTabsMoreNavigationKey, isTabsMobileDevice } from './tabs-overflow.engine';
  import { getTabsNavigationKey, isTabsItemRemovable } from './tabs.engine';
  import TabsEditIcon from './TabsEditIcon.svelte';
  import type {
    TabsContent,
    TabsItem,
    TabsLocale,
    TabsMoreProps,
    TabsMoreRenderInfo,
    TabsMoreTrigger
  } from './tabs.types';

  type MoreMouseEvent = MouseEvent & { currentTarget: HTMLButtonElement };

  type TabsMoreContent = {
    items: readonly TabsItem[];
  } & (
    | { kind: 'menu' }
    | { kind: 'overlay'; overlay?: Snippet }
    | { kind: 'snippet'; renderer: Snippet<[Snippet, TabsMoreRenderInfo]> }
    | { kind: 'value'; value: TabsContent }
  );

  let {
    prefixCls = 'ant-tabs',
    rootPrefixCls = 'ant',
    nativeElement = $bindable<HTMLDivElement | undefined>(),
    rootId,
    ownerId,
    mobile: mobileOverride,
    rtl,
    items,
    editable,
    locale,
    more,
    defaultMoreIcon,
    removeIcon,
    removeClassName,
    removeStyle,
    popupClassName,
    popupStyle,
    getPopupContainer,
    tabBarGutter,
    themeClassName,
    themeStyle,
    panelId,
    onSelect,
    onRemove,
    onUnavailable
  }: {
    prefixCls?: string;
    rootPrefixCls?: string;
    nativeElement?: HTMLDivElement;
    rootId: string;
    ownerId?: string;
    mobile?: boolean;
    rtl?: boolean;
    items: readonly TabsItem[];
    editable: boolean;
    locale?: TabsLocale;
    more?: TabsMoreProps;
    defaultMoreIcon?: TabsContent;
    removeIcon?: TabsContent;
    removeClassName?: string;
    removeStyle?: string;
    popupClassName?: string;
    popupStyle?: CSSStyle;
    getPopupContainer?: (trigger: HTMLElement) => HTMLElement | ShadowRoot;
    tabBarGutter?: number;
    themeClassName?: string;
    themeStyle?: string;
    panelId: (key: string) => string;
    onSelect: (key: string, event: MouseEvent) => void;
    onRemove: (item: TabsItem, event: MouseEvent) => void;
    onUnavailable: () => void;
  } = $props();

  const config = useConfig();
  const tokens = useToken();
  let button = $state<HTMLButtonElement>();
  let popup = $state<HTMLDivElement>();
  let placedPopup = $state<HTMLDivElement>();
  let list = $state<HTMLUListElement>();
  let open = $state(false);
  let triggerOpen = $state(untrack(() => more?.defaultPopupVisible ?? false));
  // Клик по панели меняет состояние rc-dropdown отдельно от состояния Trigger.
  let popupVisibilityRequest: boolean | undefined;
  let shown = $state(false);
  let rendered = $state(false);
  let mounted = $state(false);
  let runtime = $state<ReturnType<typeof createTabsPaneMotion>>();
  let motionState = $state<TabsPaneMotionState>({ running: false });
  const motionStyle = $derived(inlineStyleText(motionState.style) || undefined);
  let motionStarted = $state(false);
  let controlledRelease = $state<'prepare' | 'leave'>();
  let mobileDevice = $state(false);
  let mobile = $derived(mobileOverride ?? mobileDevice);
  let selectedKey = $state<string | null>(null);
  let menuKey = $state<string | undefined>();
  let repairFocus = $state(false);
  let actualPlacement = $state<string>();
  let aligned = $state(false);
  let mousePoint = $state<{ left: number; top: number; }>();
  let focusAttempted = false;
  let focusSession = false;
  let keyboardClick = false;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let focusFrame = 0;
  let focusView: Window | undefined;
  let active = true;
  let renderedBlurListener: FocusEventHandler<HTMLButtonElement> | undefined;

  $effect.pre(() => {
    // Native blur can run while the owning reactive scope is being removed.
    const options = more;
    renderedBlurListener = options?.onBlur?.bind(options);
  });

  usePopupClick(() => popup, captured => {
    if (!active) return;

    const options = more;
    const notify = options?.onOverlayClick;
    // Синтетический click стандартной вкладки здесь переносит выбор с клавиатуры.
    const updatesRequest = captured && visible && !keyboardClick;
    const refreshHost = updatesRequest
      ? untrack(() => captureRequestHost(false, popupVisibilityRequest !== false))
      : undefined;

    return event => {
      if (updatesRequest && active) popupVisibilityRequest = false;
      notify?.call(options, event);
      refreshHost?.();
    };
  });
  let touched = false;
  let detachPortal: (() => void) | undefined;
  let motionProperties: string[] = [];
  let alignmentFlips: PopupFlipCache = {};
  let popupId = $derived(`${rootId}-more-popup`);
  let dropdownPrefix = $derived(`${prefixCls}-dropdown`);
  // OperationNode supplies its menu prefix before spreading the raw Dropdown props.
  let triggerPrefix = $derived(more && Object.hasOwn(more, 'prefixCls')
    ? more.prefixCls ?? 'rc-dropdown' : dropdownPrefix);
  let available = $derived(items.length > 0 && !mobile);
  let dropdownVisible = $derived(more && Object.hasOwn(more, 'visible')
    ? more.visible : Boolean(items.length && open));
  let previousDropdownVisible = untrack(() => dropdownVisible);
  let visible = $derived(!mobile && (dropdownVisible ?? triggerOpen));
  let focusReady = $derived(visible && shown && dropdownVisible !== undefined);
  let actions = $derived(getTabsMoreActions(more ?? {}));
  let autoDestroy = $derived(more?.autoDestroy === true);
  const forceRender = $derived(more?.forceRender === true);
  const destroyWhenHidden = $derived(autoDestroy && !forceRender);
  let containerGetter = $derived(more && Object.hasOwn(more, 'getPopupContainer')
    ? more.getPopupContainer : getPopupContainer);
  let customContainer = $derived(containerGetter !== undefined);
  let initialPortal = $state.raw<{ target: HTMLElement | ShadowRoot; settling?: boolean }>();
  let contentReady = $state(false);
  const contentRequested = $derived(mounted && (rendered || forceRender));
  const contentRendered = $derived(contentRequested && (!customContainer || contentReady));
  let portalRevision = $state(0);
  const readPopupContent = usePopupContentCache(
    getPopupContent,
    () => contentRendered,
    () => visible || more?.fresh === true,
    capturePopupContent,
    () => portalRevision
  );
  let motionName = $derived(resolveDropdownMotionName(triggerPrefix, more));
  let present = $derived(visible || motionState.running);
  let motionConfig = $derived({
    motionName,
    onAppearPrepare: () => {},
    onEnterPrepare: () => {},
    onVisibleChanged: completeVisibility
  });
  let icon = $derived(more?.icon === undefined ? 'More' : more.icon);
  let placement = $derived(more?.placement ?? 'bottomLeft');
  let placements = $derived(getTabsMorePlacements(more));
  let popupAlign = $derived(more?.align);
  let alignPoint = $derived(Boolean(more?.alignPoint));
  let point = $derived(alignPoint ? mousePoint : undefined);
  let alignmentKey = $derived(JSON.stringify(
    { placement, placements, align: popupAlign, alignPoint },
    (_key, value) => value === undefined ? '#undefined' : value
  ));
  let initialPlacement = $derived(getPopupPlacement(
    placements,
    placements[placement] ?? {},
    alignPoint
  ));
  const alignmentClass = usePopupAlignmentClass(
    () => more?.getPopupClassNameFromAlign, () => placements[placement]
  );
  let portalTarget = $state<HTMLElement | ShadowRoot>();
  const portalAttributes = { [createAttachmentKey()]: attachPortal };
  let overlayStyle = $derived.by(() => {
    const style = more && Object.hasOwn(more, 'overlayStyle') ? more.overlayStyle : popupStyle;

    return inlineStyleText({ zIndex: more?.zIndex }, style) || undefined;
  });
  let ownOverlayClass = $derived(Boolean(more && Object.hasOwn(more, 'overlayClassName')));
  let popupDirection = $derived(ownOverlayClass || rtl === undefined
    ? config.direction : rtl ? 'rtl' : 'ltr');
  const portalOwner = $derived.by(() => {
    // Reactive item fields can change while the owner keeps the same list.
    for (const item of items) {
      void item.label;
      void item.disabled;
      void item.closable;
      void item.closeIcon;
    }

    return {
      more, visible, containerGetter, triggerPrefix, popupClassName, overlayStyle,
      popupDirection, editable, locale, removeIcon, removeClassName, removeStyle,
      // rc-trigger перерисовывает портал после записи новой точки открытия.
      mousePoint
    };
  });
  let previousPortalOwner: typeof portalOwner | undefined;
  let previousPortalTarget: HTMLElement | ShadowRoot | undefined;
  const initialStyle = untrack(() => [themeStyle, overlayStyle].filter(Boolean).join(';') || undefined);
  let initialStyleElement: HTMLDivElement | undefined;
  let matchWidth = $derived(more && Object.hasOwn(more, 'minOverlayWidthMatchTrigger')
    ? Boolean(more.minOverlayWidthMatchTrigger) : !alignPoint);
  const keyboardItem = $derived(items.find(item => item.key === selectedKey && !item.disabled));
  const selectedId = $derived(keyboardItem ? optionId(keyboardItem.key) : undefined);

  $effect(() => {
    mobileDevice = isTabsMobileDevice(window.navigator.userAgent);
    mounted = true;
  });

  $effect.pre(() => {
    // Alignment reads the rendered content and its portal on the first open.
    if (visible) rendered = true;
  });

  $effect.pre(() => {
    // Return a prepared portal before removal of the shell's Svelte range.
    if (!contentRendered) {
      if (detachPortal) untrack(detachPortal);
      placedPopup = undefined;
    }
  });

  $effect.pre(() => {
    const getter = containerGetter;
    if (!forceRender || !getter || getter.length !== 0) {
      initialPortal = undefined;
      return;
    }

    // forceRender может вызвать getter без аргументов до привязки кнопки More.
    if (!button) {
      const resolveInitialHost = getter as () => HTMLElement | ShadowRoot;
      initialPortal = { target: resolveInitialHost() ?? document.body };
    }
  });

  $effect(() => {
    if (!contentRequested) {
      contentReady = false;
      return;
    }
    if (contentReady) return;
    if (!customContainer || initialPortal) {
      contentReady = true;
      return;
    }

    // После обновления владелец успевает привязать хост, созданный вместе с открытием.
    let current = true;
    void tick().then(() => {
      if (current) contentReady = true;
    });
    return () => { current = false; };
  });

  $effect(() => {
    const source = button;
    if (!source || !contentRendered) {
      previousPortalOwner = undefined;
      previousPortalTarget = undefined;
      portalTarget = undefined;
      return;
    }

    resolvePortal(source);
  });

  /** Разрешает назначение после обновления DOM, сохраняя временную панель до её монтажа. */
  function resolvePortal(source: HTMLButtonElement) {
    const initial = initialPortal;
    if (initial) {
      if (!initial.settling) {
        initial.settling = true;
        setPortalTarget(initial.target, initial.target, false);
        void tick().then(() => {
          if (initialPortal === initial) initialPortal = undefined;
        });
      }
      return initial.target;
    }

    const owner = portalOwner;
    const getter = owner.containerGetter;
    const requested = getter?.(source);
    const modal = getter ? null : source.closest<HTMLDialogElement>('dialog:modal');
    const destination = requested ?? modal ?? source.ownerDocument.body;
    const ownerChanged = owner !== previousPortalOwner;
    previousPortalOwner = owner;

    // A getter that reacts on its own moves the existing panel with its live state.
    setPortalTarget(requested, destination, ownerChanged);
    return requested;
  }

  $effect.pre(() => {
    const next = dropdownVisible;
    const previous = previousDropdownVisible;
    if (next === previous) return;

    // Trigger briefly renders its stored open state before resetting it on control release.
    const release = previous === false && next === undefined
      && untrack(() => triggerOpen && !mobile);
    controlledRelease = release ? 'prepare' : undefined;
    if (release) rendered = true;

    triggerOpen = next ?? false;
    previousDropdownVisible = next;
  });

  $effect.pre(() => {
    if (!visible) alignmentFlips = {};
  });

  $effect(() => {
    if (!focusReady) {
      focusSession = false;
      cancelFocus();
    }
    else if (!focusSession) {
      focusSession = true;
      // As with useAccessibility, changing autoFocus or align during an open session does not refocus.
      if (untrack(() => more?.autoFocus)) untrack(scheduleFocus);
    }
  });

  $effect(() => {
    const surface = popup;
    if (!surface) {
      return;
    }

    const controller = createTabsPaneMotion(surface, (next, commit) => {
      if (commit) {
        flushSync(() => { motionState = next; });
      }
      else {
        motionState = next;
      }
    });
    runtime = controller;
    return () => {
      controller.destroy();
      runtime = undefined;
      motionState = { running: false };
      motionStarted = false;
    };
  });

  $effect.pre(() => {
    const controller = runtime;
    const next = visible;
    const options = motionConfig;
    const ready = shown;
    const release = controlledRelease;
    const enabled = tokens.token.motion !== false && (ready || release !== undefined);
    if (controller && release === 'prepare') {
      controlledRelease = 'leave';
      motionStarted = true;
      untrack(() => {
        // Feed both states before the prepared opening can complete.
        controller.sync(true, options, enabled);
        controller.sync(false, options, enabled);
      });
    }
    else if (controller && (motionStarted || ready)) {
      motionStarted = true;
      untrack(() => controller.sync(next, options, enabled));
    }
    else if (!next && destroyWhenHidden && !release) rendered = false;
  });

  $effect(() => {
    if (destroyWhenHidden && rendered && !visible && motionStarted && !motionState.running
      && !controlledRelease && !more?.afterOpenChange) {
      untrack(destroyPopup);
    }
  });

  $effect.pre(() => {
    // An option that returns to the enabled overflow list needs a fresh keyboard selection.
    if (selectedKey !== null && (!open || !keyboardItem)) {
      selectedKey = null;
    }
  });

  $effect.pre(() => {
    const focused = popup ? getPopupActiveElement(popup) : button?.ownerDocument.activeElement;
    const canShow = available;
    const current = items;
    if (!canShow) {
      cancelPending();
      if (!visible && focused && (focused === button || popup?.contains(focused)))
        untrack(onUnavailable);
    }
    else if (focused instanceof HTMLElement && popup?.contains(focused)
      && focused.dataset.tabsOverflowKey !== undefined
      && !current.some(item => item.key === focused.dataset.tabsOverflowKey && !item.disabled)) {
      repairFocus = true;
    }
    if (!open) {
      focusAttempted = false;
    }
  });

  $effect(() => {
    const element = button;
    if (repairFocus && element) {
      repairFocus = false;
      if (element.ownerDocument.activeElement === element.ownerDocument.body)
        element.focus({ preventScroll: true });
    }
  });

  /** Подключает портал до запуска эффектов меню и пользовательского содержимого. */
  function attachPortal(surface: HTMLDivElement) {
    const source = button;
    const origin = nativeElement;
    const container = portalTarget;
    const custom = customContainer;
    const cssText = overlayStyle;
    const inherited = themeStyle;
    if (!source || !origin || !contentRendered) {
      return;
    }

    return untrack(() => {
      const target = previousPortalTarget === undefined ? resolvePortal(source) : container;
      // Markup includes initial styles before first open, by which point props may have changed.
      if (initialStyleElement !== surface) {
        const initial = surface.ownerDocument.createElement('span').style;
        initial.cssText = initialStyle ?? '';
        for (const name of initial) surface.style.removeProperty(name);
        initialStyleElement = surface;
      }
      const css = surface.ownerDocument.createElement('span').style;
      css.cssText = cssText ?? '';
      const names = Array.from(css);
      const inheritedCSS = surface.ownerDocument.createElement('span').style;
      inheritedCSS.cssText = inherited ?? '';
      const inheritedNames = Array.from(inheritedCSS);
      for (const name of inheritedNames)
        surface.style.setProperty(name, inheritedCSS.getPropertyValue(name));
      const marker = surface.ownerDocument.createComment('tabs-popup');
      surface.before(marker);
      const disconnect = connectPopupPortal(surface, {
        getPopupContainer: custom ? () => target ?? source.ownerDocument.body : undefined,
        reference: source,
        origin,
        marker,
        autoLock: false,
        restoreOnDestroy: true,
        preserveVariables: names.filter(name => name.startsWith('--'))
      });
      for (const name of names)
        surface.style.setProperty(name, css.getPropertyValue(name), css.getPropertyPriority(name));

      let connected = true;
      const cleanup = () => {
        if (!connected) {
          return;
        }
        connected = false;
        for (const name of names) surface.style.removeProperty(name);
        for (const name of inheritedNames) surface.style.removeProperty(name);
        disconnect();
        marker.remove();
      };
      detachPortal = cleanup;
      placedPopup = surface;
      return () => {
        cleanup();
        if (detachPortal === cleanup) detachPortal = undefined;
      };
    });
  }

  $effect(() => {
    const surface = popup;
    const cssText = motionStyle;
    const authorStyle = overlayStyle;
    if (!surface) {
      return;
    }

    const css = surface.ownerDocument.createElement('span').style;
    const author = surface.ownerDocument.createElement('span').style;
    css.cssText = cssText ?? '';
    author.cssText = authorStyle ?? '';
    for (const name of new Set([...motionProperties, ...css])) {
      const source = css.getPropertyValue(name) ? css : author;
      surface.style.setProperty(
        name,
        source.getPropertyValue(name),
        source.getPropertyPriority(name)
      );
    }
    motionProperties = Array.from(css);
  });

  $effect(() => {
    const surface = popup;
    const source = button;
    const show = present;
    void alignmentKey;
    const placementOptions = untrack(() => ({
      placement,
      placements,
      align: popupAlign,
      alignPoint
    }));
    const requestedPoint = point;
    const authorStyle = overlayStyle;
    const match = matchWidth;
    // Геометрия читается после переноса оболочки, когда доступны масштабы её контейнера.
    if (!surface || surface !== placedPopup || !source || !show || !contentRendered) {
      return;
    }

    return untrack(() => connectMorePosition(surface, source));

    function connectMorePosition(surface: HTMLDivElement, source: HTMLButtonElement) {
      const alignment = createTabsMoreAlignment(surface, {
        placement: placementOptions,
        point: requestedPoint,
        authorStyle,
        matchWidth: match,
        getStyleLayers: () => [themeStyle, overlayStyle, motionStyle],
        getContainer: () => customContainer
          ? portalTarget ?? surface.ownerDocument.body : undefined,
        getFlips: () => alignmentFlips,
        isVisible: () => visible,
        getMotion() {
          const name = motionName;
          const slide = name === rootPrefixCls + '-slide-up' ? 'up'
            : name === rootPrefixCls + '-slide-down' ? 'down' : undefined;
          const custom = Boolean(name && !slide && tokens.token.motion !== false);
          return { className: motionState.className, slide, custom };
        },
        onAlign(result) {
          alignmentFlips = result.flips;
          more?.onPopupAlign?.(surface, result.align);
          if (active) {
            actualPlacement = result.placement;
            alignmentClass.update(result.align);
            aligned = true;
          }
        }
      });
      let parent: ParentNode | null | undefined;
      let stopWatch: (() => void) | undefined;
      const disconnect = connectPopup(surface, source, {
        placement: 'bottom',
        autoAdjustOverflow: false,
        maxWidth: false,
        preserveFocus: false,
        // Dropdown dismisses on mouse events and includes child popups mounted in other portals.
        outsideEvents: 'mouse',
        outsidePointerPress: isNativeOutsidePress,
        get mask() { return more?.mask; },
        get maskClosable() { return more?.maskClosable; },
        isRelatedTarget: target => isMorePopupTarget(surface, target),
        allowOffscreenAnchor: Boolean(requestedPoint),
        getPosition(anchor) {
          if (parent !== surface.parentNode) {
            stopWatch?.();
            parent = surface.parentNode;
            stopWatch = watchTabsMoreScroll(surface, source, handleScroll);
            alignment.invalidate();
          }

          return alignment.measure(anchor);
        },
        applyPosition: alignment.apply,
        onPlacement: () => {},
        onDismiss: reason => {
          if (!visible) {
            return;
          }
          if (reason === 'escape') source.focus({ preventScroll: true });
          if (reason === 'escape' || actions.hide.has('click')
            || actions.hide.has('contextMenu') || actions.hide.has('touch')) {
            requestVisible(false, 0, reason === 'escape');
          }
        },
        onKeydown: event => {
          if (!visible || event.key !== 'Tab' || dropdownVisible === undefined) {
            return;
          }
          const overlay = more && Object.hasOwn(more, 'overlay')
            ? popup?.querySelector(':scope > :not([data-ant-tabs-part="dropdown-arrow"])') : list;
          if (!focusAttempted && overlay instanceof HTMLElement) {
            overlay.focus({ preventScroll: true });
            focusAttempted = true;
            event.preventDefault();
          }
          else {
            source.focus({ preventScroll: true });
            requestVisible(false);
          }
        },
        onVisibilityChange: next => {
          shown = next;
        }
      });
      return () => {
        stopWatch?.();
        alignment.clearProjection();
        disconnect();
      };

      function handleScroll() {
        alignment.invalidate();
        if (visible && placementOptions.alignPoint
          && (actions.hide.has('click') || actions.hide.has('contextMenu'))) {
          requestVisible(false);
        }
      }
    }
  });

  $effect(() => {
    const surface = popup;
    if (!surface || !present) {
      return;
    }

    const root = portalTarget?.getRootNode() ?? surface.getRootNode();
    const removeMouseOver = on(surface, 'mouseover', enterPopup);
    const removeMouseOut = actions.hide.has('hover')
      ? watchPopupMouseLeave(
        surface, root, target => isMorePopupTarget(surface, target), event => hover(false, event)
      ) : undefined;

    return () => {
      removeMouseOver();
      removeMouseOut?.();
    };
  });

  $effect(() => {
    const id = selectedId;
    if (id && list) {
      const item = Array.from(list.querySelectorAll<HTMLElement>('[id]'))
        .find(element => element.id === id);
      if (item) untrack(() => item.scrollIntoView(false));
    }
  });

  onDestroy(() => {
    active = false;
    initialPortal = undefined;
    cancelPending();
    cancelFocus();
    detachPortal?.();
  });

  /** Resolves the authored body separately from portal placement and motion. */
  function getPopupContent(): TabsMoreContent {
    const options = more;
    const restTabs = items;
    if (options && Object.hasOwn(options, 'overlay')) {
      return { items: restTabs, kind: 'overlay', overlay: options.overlay };
    }

    const renderer = options?.popupRender;
    if (!renderer) {
      return { items: restTabs, kind: 'menu' };
    }
    if (typeof renderer === 'function') {
      return { items: restTabs, kind: 'snippet', renderer };
    }

    const value = renderer.render(menu, { restTabs, onClose: closePopupContent });
    return { items: restTabs, kind: 'value', value };
  }

  /** Retains the list and any produced output without replacing mounted Snippets. */
  function capturePopupContent(content: TabsMoreContent): TabsMoreContent {
    const items = content.items.map(item => ({
      ...item,
      label: captureRenderContent(item.label),
      closeIcon: captureRenderContent(item.closeIcon),
      children: captureRenderContent(item.children),
      icon: captureRenderContent(item.icon)
    }));
    if (content.kind === 'value') {
      return { ...content, items, value: captureRenderContent(content.value) };
    }
    return { ...content, items };
  }

  /** Requests closing through the Tabs More state, including for custom content. */
  function closePopupContent() {
    open = false;
  }

  function destroyPopup() {
    // Svelte removes the conditional range once the portal returns to its original position.
    detachPortal?.();
    rendered = false;
  }

  /** Сохраняет панель на прежней цели и пересоздаёт её при смене хоста владельцем. */
  function setPortalTarget(
    requested: typeof portalTarget,
    destination: NonNullable<typeof previousPortalTarget>,
    ownerChanged: boolean
  ) {
    const remount = ownerChanged && previousPortalTarget && destination !== previousPortalTarget;
    previousPortalTarget = destination;

    if (remount) untrack(remountPopup);
    portalTarget = requested;
  }

  /** Starts a fresh menu and mask when an owner update changes the portal's host. */
  function remountPopup() {
    detachPortal?.();
    placedPopup = undefined;
    portalRevision++;
    alignmentFlips = {};
    aligned = false;
    alignmentClass.update(placements[placement]);
    if (!visible && !forceRender) rendered = false;
  }

  /** Lets the current listener inspect the settled panel before autoDestroy removes it. */
  function completeVisibility(next: boolean) {
    if (!active || visible !== next) return;

    if (!next && controlledRelease === 'leave') controlledRelease = undefined;
    const notify = more?.afterOpenChange;
    try {
      notify?.(next);
    }
    finally {
      if (active && !next && !visible && destroyWhenHidden) destroyPopup();
    }
  }

  function cancelPending() {
    if (pending !== undefined) clearTimeout(pending);
    pending = undefined;
  }

  function cancelFocus() {
    if (focusFrame) focusView?.cancelAnimationFrame(focusFrame);
    focusFrame = 0;
    focusView = undefined;
  }

  function scheduleFocus() {
    cancelFocus();
    let frames = 3;
    const view = button!.ownerDocument.defaultView!;
    focusView = view;
    function focus() {
      if (!active || !visible) {
        focusFrame = 0;
        return;
      }
      if (--frames) {
        focusFrame = view.requestAnimationFrame(focus);
      }
      else if (active && visible) {
        focusFrame = 0;
        const overlay = more && Object.hasOwn(more, 'overlay')
          ? popup?.querySelector(':scope > :not([data-ant-tabs-part="dropdown-arrow"])') : list;
        if (overlay instanceof HTMLElement) {
          overlay.focus({ preventScroll: true });
          focusAttempted = true;
        }
      }
    }
    focusFrame = view.requestAnimationFrame(focus);
  }

  function supports(kind: TabsMoreTrigger | 'touch', show: boolean) {
    return (show ? actions.show : actions.hide).has(kind);
  }

  function handleMoreFocus(event: FocusEvent & { currentTarget: HTMLButtonElement }) {
    const options = more;
    const notify = options?.onFocus;
    if (supports('focus', true)) {
      requestVisible(true, getTooltipDelay(options?.focusDelay, 0));
    }
    notify?.call(options, event);
  }

  function handleMoreBlur(event: FocusEvent & { currentTarget: HTMLButtonElement }) {
    const notify = renderedBlurListener;
    const source = event.currentTarget;
    const withoutTarget = event.relatedTarget === null;
    if (withoutTarget) {
      // Removing the focused trigger can dispatch blur before the component's cleanup runs.
      queueMicrotask(closeOnBlur);
    }
    else {
      closeOnBlur();
    }
    notify?.(event);

    function closeOnBlur() {
      if (!active || withoutTarget && getPopupActiveElement(source) === source) return;

      if (supports('focus', false)) requestVisible(false, getTooltipDelay(more?.blurDelay, 0));
    }
  }

  function handleMoreClick(event: MoreMouseEvent) {
    // A visibility request can replace the listener or remove the button during this click.
    const options = more;
    const notify = options?.onClick;

    if (!visible && supports('click', true)) {
      mousePoint = { left: event.clientX, top: event.clientY };
    }
    if (visible ? supports('click', false) || supports('contextMenu', false)
      : supports('click', true)) {
      requestVisible(!visible);
    }
    if (active && (supports('click', true) || supports('click', false)
      || supports('contextMenu', false))) {
      touched = false;
    }

    notify?.call(options, event);
  }

  function handleMoreContextMenu(event: MoreMouseEvent) {
    const options = more;
    const notify = options?.onContextMenu;
    if (supports('contextMenu', true)) {
      event.preventDefault();
      if (!visible || !supports('contextMenu', false)) {
        mousePoint = { left: event.clientX, top: event.clientY };
      }
      requestVisible(visible && supports('contextMenu', false) ? false : true);
    }
    notify?.call(options, event);
  }

  const handleMoreTouch: TouchEventHandler<HTMLButtonElement> = event => {
    const options = more;
    const notify = options?.onTouchStart;
    if (supports('touch', true) || supports('touch', false)) {
      touched = true;
      if (supports('touch', !visible)) {
        requestVisible(!visible);
      }
    }
    notify?.call(options, event);
  };

  /** Проверяет хост после DOM-обновления, пока владелец удерживает видимость. */
  function captureRequestHost(next: boolean, reread: boolean) {
    const source = button;
    const getter = containerGetter;
    if (!contentRendered || !source || !getter) return;

    const previous = reread ? undefined : getter(source) ?? source.ownerDocument.body;
    return () => {
      void tick().then(() => {
        if (!active || !contentRendered || visible === next || button !== source
          || !source.isConnected || containerGetter !== getter) {
          return;
        }

        const requested = getter(source);
        const destination = requested ?? source.ownerDocument.body;
        if (reread || destination !== previous) setPortalTarget(requested, destination, true);
      });
    };
  }

  /** Сохраняет исходный порядок запроса и обработчиков кнопки. */
  function publishVisibility(next: boolean, fromEscape: boolean) {
    const options = more;
    // Escape повторно проверяет хост даже при прежнем значении запроса.
    const reread = fromEscape || popupVisibilityRequest !== next || triggerOpen !== next;
    popupVisibilityRequest = next;

    let refreshHost: (() => void) | undefined;
    try {
      refreshHost = untrack(() => captureRequestHost(next, reread));
    }
    finally {
      triggerOpen = next;
      if (options && 'onVisibleChange' in options) {
        options.onVisibleChange?.(next);
      }
      else {
        open = next;
      }
    }
    refreshHost?.();
  }

  function requestVisible(next: boolean, delay = 0, fromEscape = false) {
    cancelPending();
    if (delay === 0) {
      deliver();
    }
    else {
      pending = setTimeout(deliver, delay);
    }

    function deliver() {
      pending = undefined;
      if (!active || next === visible) {
        return;
      }

      publishVisibility(next, fromEscape);
    }
  }

  function hover(next: boolean, event: MouseEvent) {
    const fromTouch = 'pointerType' in event && event.pointerType === 'touch';
    if (fromTouch || touched || !supports('hover', next)
      || !available && !visible) {
      return;
    }

    if (next && event.currentTarget === button) {
      mousePoint = { left: event.clientX, top: event.clientY };
    }
    const seconds = next ? more?.mouseEnterDelay : more?.mouseLeaveDelay;
    const fallback = next && more && Object.hasOwn(more, 'mouseEnterDelay') ? 0 : 0.1;
    requestVisible(next, getTooltipDelay(seconds, fallback));
  }

  function hoverFromMouse(next: boolean, event: MoreMouseEvent) {
    // rc-trigger also handles compatibility mouse events at the surface boundary.
    const relatedTarget = event.relatedTarget;
    if (relatedTarget instanceof Node && event.currentTarget.contains(relatedTarget)) {
      return;
    }

    const options = more;
    const notify = next ? options?.onMouseEnter : options?.onMouseLeave;
    hover(next, event);
    notify?.call(options, event);
  }

  function isMorePopupTarget(surface: HTMLElement, target: EventTarget | null | undefined) {
    return target instanceof Element && isPopupFocusWithin(surface, target);
  }

  function enterPopup(event: MouseEvent & { currentTarget: HTMLElement }) {
    const surface = event.currentTarget;
    if (!present || isMorePopupTarget(surface, event.relatedTarget)) {
      return;
    }

    hover(true, event);
  }

  function optionId(key: string) {
    return `${popupId}-${encodeDomIdKey(key)}`;
  }

  function focusOption(key: string | undefined) {
    if (!list || key === undefined) {
      return;
    }
    const option = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="option"]'))
      .find(element => element.dataset.tabsOverflowKey === key && !element.disabled);
    option?.focus();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing) {
      return;
    }
    const fromMore = event.currentTarget === button;
    // Svelte's document delegation sees the ShadowRoot host as event.target.
    const target = event.composedPath()[0] ?? event.target;
    if (fromMore && !open) {
      if (['ArrowDown', ' ', 'Enter'].includes(event.key)) {
        cancelPending();
        open = true;
        event.preventDefault();
      }
      return;
    }
    if (target instanceof Element && target.closest('[data-ant-tabs-part="dropdown-menu-item-remove"]')) {
      return;
    }
    if (!fromMore && target instanceof Element && target.closest('[role="option"]')
      && (event.key === 'Enter' || event.key === ' ')) {
      return;
    }

    if (fromMore && event.key === 'Escape') {
      open = false;
    }
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const offset = event.key === 'ArrowDown' ? 1 : -1;
      if (fromMore) {
        selectedKey = getTabsMoreNavigationKey(items, selectedKey, offset);
      }
      else {
        focusOption(getTabsNavigationKey(items, menuKey, offset === 1 ? 'next' : 'previous'));
      }
      event.preventDefault();
    }
    else if (!fromMore && (event.key === 'Home' || event.key === 'End')) {
      focusOption(getTabsNavigationKey(items, menuKey, event.key === 'Home' ? 'first' : 'last'));
      event.preventDefault();
    }
    else if (!fromMore && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      if (menuKey === undefined) {
        focusOption(getTabsNavigationKey(
          items,
          undefined,
          event.key === 'ArrowLeft' ? 'last' : 'first'
        ));
      }
      event.preventDefault();
    }
    else if (event.key === 'Enter' || event.key === ' ') {
      if (!fromMore) {
        focusOption(menuKey ?? getTabsNavigationKey(items, undefined, 'first'));
        event.preventDefault();
      }
      else if (keyboardItem) {
        const key = keyboardItem.key;
        const options = Array.from(list?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
        const option = options.find(element => element.dataset.tabsOverflowKey === key);
        // Public onTabClick still receives a MouseEvent, as with a normal native tab button.
        if (option) {
          keyboardClick = true;
          option.click();
          keyboardClick = false;
        }
        else {
          const click = getTabsClickEvent(event, button);
          if (click) onSelect(key, click);
        }
      }
    }
  }

  function select(item: TabsItem, event: MouseEvent) {
    if (item.disabled || event.defaultPrevented) {
      return;
    }
    onSelect(item.key, event);
    if (active && !keyboardClick) open = false;
  }
</script>

<style>
  [data-ant-tabs-part="nav-more"][hidden] { display: none; }
  [data-ant-tabs-part="dropdown"] {
    position: var(--ant-overlay-position, fixed);
    inset: auto;
    border: 0;
    margin: 0;
    padding: 0;
    background: transparent;
    visibility: visible;
    overflow: visible;
  }
  [data-ant-tabs-part="dropdown"][hidden] { display: none; }
  [data-ant-tabs-part="dropdown-menu-item"] { position: relative; }
  [data-ant-tabs-part="dropdown-menu-option"] {
    appearance: none;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: inherit;
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    cursor: inherit;
  }
  [data-ant-tabs-part="dropdown-menu-option"]::after {
    content: '';
    position: absolute;
    inset: 0;
  }
  [data-ant-tabs-part="dropdown-menu-item-remove"] {
    position: relative;
    z-index: 1;
  }
  @media (prefers-reduced-motion: reduce) { [data-ant-tabs-part="dropdown-menu-item"] { transition: none; } }
</style>

{#snippet value(node: TabsContent | undefined)}
  {#if typeof node === 'function'}{@render node()}
  {:else if Array.isArray(node)}<RenderContent value={node} />
  {:else if typeof node !== 'boolean'}{node ?? ''}{/if}
{/snippet}
{#snippet defaultRemove()}<TabsEditIcon name="close" />{/snippet}
{#snippet menu()}
  <ul bind:this={list} id={popupId} role="listbox" tabindex="-1"
    aria-label={locale?.dropdownAriaLabel !== undefined ? locale.dropdownAriaLabel : 'expanded dropdown'}
    aria-activedescendant={selectedId} data-ant-tabs-part="dropdown-menu"
    class={`${dropdownPrefix}-menu ${dropdownPrefix}-menu-root ${dropdownPrefix}-menu-vertical`}
    onkeydown={handleKeydown}>
    {#each readPopupContent().items as item (item.key)}
      <li role="presentation" data-ant-tabs-part="dropdown-menu-item" class={[
        `${dropdownPrefix}-menu-item`,
        item.disabled && `${dropdownPrefix}-menu-item-disabled`,
        keyboardItem?.key === item.key && `${dropdownPrefix}-menu-item-selected`
      ]} onpointerenter={event => {
        if (!item.disabled && event.pointerType !== 'touch') menuKey = item.key;
      }}>
        <button type="button" role="option" id={optionId(item.key)}
          data-tabs-overflow-key={item.key} aria-controls={panelId(item.key)}
          aria-selected={keyboardItem?.key === item.key} aria-disabled={item.disabled || undefined}
          disabled={item.disabled} tabindex="-1" data-ant-tabs-part="dropdown-menu-option"
          class={`${dropdownPrefix}-menu-option`}
          onfocus={() => menuKey = item.key}
          onpointerdown={event => event.preventDefault()} onclick={event => select(item, event)}>
          {@render value(item.label)}
        </button>
        {#if isTabsItemRemovable(item, editable)}
          <button type="button" data-ant-tabs-part="dropdown-menu-item-remove"
            class={[`${dropdownPrefix}-menu-item-remove`, removeClassName]}
            style={removeStyle} data-tabs-overflow-key={item.key}
            aria-label={locale?.removeAriaLabel || 'remove'} tabindex="0"
            onclick={event => onRemove(item, event)}>
            {@render value(item.closeIcon || (removeIcon ?? defaultRemove) || '×')}
          </button>
        {/if}
      </li>
    {/each}
  </ul>
{/snippet}

<div bind:this={nativeElement} data-ant-tabs-part="nav-operations"
  data-tabs-operations-hidden={!items.length ? '' : undefined} class={[
  `${prefixCls}-nav-operations`,
  !items.length && `${prefixCls}-nav-operations-hidden`
]}>
  <button data-ant-tabs-part="nav-more" bind:this={button} type="button" id={`${rootId}-more`} class={[
      `${prefixCls}-nav-more`,
      dropdownVisible && (more?.openClassName ?? `${triggerPrefix}-open`)
    ]} hidden={mobile}
    style={`${tabBarGutter === undefined ? '' : `margin-inline-start:${tabBarGutter}px;`}${items.length ? '' : 'visibility:hidden;'
      + 'order:1'}`}
    aria-haspopup="listbox" aria-controls={popupId} aria-expanded={open}
    aria-label={icon === defaultMoreIcon || icon === null
      || typeof icon === 'boolean' || icon === ''
      ? 'ellipsis' : undefined}
    onpointerenter={event => hover(true, event)} onpointerleave={event => hover(false, event)}
    onmouseover={event => hoverFromMouse(true, event)}
    onmouseout={event => hoverFromMouse(false, event)}
    onfocus={handleMoreFocus} onblur={handleMoreBlur}
    onclick={handleMoreClick} onmousedown={event => more?.onMouseDown?.(event)}
    ontouchstart={handleMoreTouch} oncontextmenu={handleMoreContextMenu}
    onkeydown={handleKeydown}>
    {@render value(icon)}
  </button>
  {#key portalRevision}
    {#if !autoDestroy || contentRendered}
      {#if more?.mask}
        <PopupMask open={visible} prefix={triggerPrefix} {popup}
          container={customContainer ? portalTarget ?? popup?.ownerDocument.body : undefined}
          zIndex={more.zIndex} {forceRender} motion={more.maskMotion}
          motionEnabled={tokens.token.motion} />
      {/if}<div data-ant-tabs-part="dropdown"
        data-ant-tabs-prefix={prefixCls} data-ant-tabs-global={rootPrefixCls}
        bind:this={popup} popover="manual" hidden={!shown || !present} role="presentation"
        inert={!visible} aria-hidden={!visible}
        data-tabs-popup-owner={ownerId ?? rootId}
        dir={popupDirection} class={[
          triggerPrefix,
          'ant-tabs-css-var',
          motionState.className,
          contentRendered && !present && `${triggerPrefix}-hidden`,
          themeClassName,
          more?.arrow && `${triggerPrefix}-show-arrow`,
          (aligned ? actualPlacement : initialPlacement)
            && `${triggerPrefix}-placement-${aligned ? actualPlacement : initialPlacement}`,
          alignmentClass.className,
          !ownOverlayClass && (rtl ?? config.direction === 'rtl')
            && `${dropdownPrefix}-rtl`,
          more && Object.hasOwn(more, 'overlayClassName') ? more.overlayClassName : popupClassName
        ]} style={initialStyle} {...portalAttributes}
        onpointerenter={enterPopup}
        onclick={notifyPopupClick}>
        {#if contentRendered && more?.arrow}
          <div data-ant-tabs-part="dropdown-arrow" class={`${triggerPrefix}-arrow`}></div>
        {/if}
        {#if contentRendered}
          {@const content = readPopupContent()}
          {#if content.kind === 'overlay'}{@render content.overlay?.()}
          {:else if content.kind === 'snippet'}
            {@render content.renderer(menu, { restTabs: content.items, onClose: closePopupContent })}
          {:else if content.kind === 'value'}<RenderContent value={content.value} />
          {:else}{@render menu()}{/if}
        {/if}
      </div>
    {/if}
  {/key}
</div>
