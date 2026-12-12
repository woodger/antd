<script lang="ts">
  import '../style/base.css';
  import '../vendor/popover.css';
  import './color-picker.css';
  import '../popup/overlay-motion.css';
  import '../vendor/overlay-color.css';
  // Manages the color value, format, and panel visibility. Editing and completing a selection emit
  // separate events.
  import { createRawSnippet, onDestroy, tick, untrack } from 'svelte';
  import { createAttachmentKey } from 'svelte/attachments';
  import RenderContent from '../RenderContent.svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { provideZIndex, useZIndex } from '../popup/z-index-context.svelte';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { useForm, useFormField } from '../form/form-context';
  import { useCompact } from '../space/space-compact-context';
  import { compactClasses } from '../space/space-compact.engine';
  import {
    connectPopup, getPopupActiveElement, isNativeOutsidePress, isPopupFocusWithin,
    watchPortaledPopupLeave
  } from '../popup/popup.dom';
  import { handlePopupClick } from '../popup/popup-ownership.dom';
  import { connectPopupPortal } from '../popup/popup-portal.dom';
  import { useOverlayMotion } from '../popup/overlay-motion.svelte';
  import { getOverlaySemantics } from '../popup/overlay-semantic.engine';
  import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import { createOverlayStyle } from '../popup/overlay-style.model.svelte';
  import { getTooltipArrow, getTooltipDelay, getTooltipPlacementConfig } from '../tooltip/tooltip.engine';
  import type { PopoverSemanticProps } from '../popover/popover.types';
  import { genAlphaColor, generateColor, getColorAlpha, getColorModes, getColorText,
    type ColorMode, type ColorFormat, type ColorValue } from './color-picker.engine';
  import type { AggregationColor } from '../color/color';
  import type {
    ColorPickerChangeSource, ColorPickerProps, ColorPickerSlots, ColorPickerStyles
  } from './color-picker.types';
  import { createColorPickerAlignment } from './color-picker-alignment.dom';
  import { colorPickerRuRU } from './color-picker.locale';
  import ColorPickerPanel from './ColorPickerPanel.svelte';
  import { getColorPickerPrefixCss } from './color-picker-prefix.engine';
  import { getOverlayPrefixCss } from '../popup/overlay-prefix.engine';
  import popoverTemplate from '../vendor/popover-prefix.css.js';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';

  let props: ColorPickerProps = $props();
  const config = useConfig();
  const designTheme = useDesignTokenContext();
  const componentTheme = useComponentTheme('ColorPicker');
  const popoverTheme = useComponentTheme('Popover');
  const layer = useZIndex('container');
  provideZIndex(() => layer.contextZIndex);
  const field = useFormField();
  const form = useForm();
  const compact = useCompact();
  const id = $props.id();
  let innerValue = $state.raw<ColorValue | undefined>(untrack(() => props.defaultValue));
  let cachedColor = $state.raw<AggregationColor | null>(null);
  let previousValue = untrack(() => props.value);
  let color = $derived.by(() => {
    const cached = cachedColor;
    const source = generateColor((props.value !== undefined ? props.value : innerValue) || '');
    return source.equals(cached) ? cached! : source;
  });
  let cachedGradient: AggregationColor | null = null;
  let modes = $derived(getColorModes(props.mode));
  let innerMode = $state<ColorMode>('single');
  let mode = $derived(modes.includes(innerMode) ? innerMode : modes[0]);
  let innerFormat = $state<ColorFormat | undefined>(untrack(() => props.defaultFormat));
  let previousFormat = untrack(() => props.format);
  let format = $derived(props.format ?? innerFormat);
  let innerOpen = $state(false);
  let previousOpen = untrack(() => props.open);
  let disabled = $derived(props.disabled ?? field?.disabled ?? form?.disabled ?? config.componentDisabled);
  let open = $derived(!disabled && (props.open ?? innerOpen));
  let activeIndex = $state(0);
  let dragging = $state(false);
  let host = $state<HTMLSpanElement>();
  let anchor = $state<HTMLElement>();
  let popup = $state<HTMLDivElement>();
  let portalOrigin: HTMLElement | undefined;
  let portalMarker: Comment | undefined;
  let visited = $state(false);
  const motion = useOverlayMotion(
    // A new palette starts with appear after destroyOnHidden releases the previous payload.
    (): HTMLDivElement | undefined => rendered ? popup : undefined,
    () => ({
      visible: open,
      forceRender: false,
      enabled: designTheme.state.token.motion !== false,
      defaultName: `${config.getPrefixCls()}-zoom-big`
    })
  );
  const presented = $derived(open || motion.leaving);
  const rendered = $derived(open || visited && !props.destroyOnHidden || motion.retained);
  let portalTarget = $state<HTMLElement | ShadowRoot>();
  let usesModalPortal = $state(false);
  let previousPaletteTarget: HTMLElement | ShadowRoot | undefined;
  let paletteRevision = $state(0);
  let paletteRequestRevision = $state(0);
  const containerGetter = $derived(props.getPopupContainer || config.getPopupContainer);
  let paletteHostReady = $state(false);
  let resumedServerPalette = $state(typeof document === 'undefined');
  let recognizeServerPalette = $state(untrack(() => open && Boolean(containerGetter)));
  const paletteContentReady = $derived(
    rendered && (!containerGetter || paletteHostReady || resumedServerPalette)
  );
  // Маркер отличает уже отрисованную серверную палитру от нового клиентского содержимого.
  const serverPaletteMarker = createRawSnippet(() => {
    let created = false;
    return {
      render() {
        created = true;
        return '<template></template>';
      },
      setup() {
        if (!created) resumedServerPalette = true;
      }
    };
  });
  const portalAttributes = { [createAttachmentKey()]: attachPortal };
  let actualPlacement = $state('bottom');
  let arrowStyle = $state('');
  let timer: ReturnType<typeof setTimeout> | undefined;
  let mounted = false;
  let prefixCls = $derived(config.getPrefixCls('color-picker', props.prefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  let popoverPrefix = $derived(config.getPrefixCls('popover'));
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getColorPickerPrefixCss(prefixCls, rootPrefix));
  let popoverCss = $derived(
    runtimeStyles && getOverlayPrefixCss('popover', popoverPrefix, popoverTemplate)
  );
  let size = $derived(props.size ?? compact?.size ?? config.componentSize);
  // ColorPicker owns arrow visibility. Popover can supply the remaining alignment settings.
  const colorArrow = $derived(getTooltipArrow(props.arrow, config.colorPicker?.arrow));
  const arrow = $derived(getTooltipArrow(colorArrow, config.popover?.arrow));
  const arrowPlacement = $derived(getTooltipPlacementConfig(arrow, designTheme.state.token));
  const enterDelay = $derived(config.popover?.mouseEnterDelay ?? 0.1);
  const leaveDelay = $derived(config.popover?.mouseLeaveDelay ?? 0.1);
  let locale = $derived({ ...colorPickerRuRU, ...config.locale.colorPicker });
  let mergedProps = $derived({ ...props, trigger: props.trigger ?? 'click',
    allowClear: props.allowClear ?? false, autoAdjustOverflow: props.autoAdjustOverflow ?? true,
    disabledAlpha: props.disabledAlpha ?? false,
    arrow: colorArrow,
    placement: props.placement ?? 'bottomLeft',
    disabled, size });
  let contextClasses = $derived(typeof config.colorPicker?.classNames === 'function'
    ? config.colorPicker.classNames({ props: mergedProps }) : config.colorPicker?.classNames);
  let localClasses = $derived(typeof props.classNames === 'function'
    ? props.classNames({ props: mergedProps }) : props.classNames);
  let classes = $derived(mergeClassSlots(contextClasses, localClasses));
  let contextStyles = $derived(typeof config.colorPicker?.styles === 'function'
    ? config.colorPicker.styles({ props: mergedProps }) : config.colorPicker?.styles);
  let localStyles = $derived(typeof props.styles === 'function'
    ? props.styles({ props: mergedProps }) : props.styles);
  let styles = $derived({
    root: mergeInlineStyleLayers(
      contextStyles?.root, config.colorPicker?.style, localStyles?.root, props.style
    ),
    body: inlineStyleText(contextStyles?.body, localStyles?.body) || undefined,
    content: mergeInlineStyleLayers(contextStyles?.content, localStyles?.content),
    description: inlineStyleText(contextStyles?.description, localStyles?.description) || undefined,
    popupRoot: resolvePopupRootStyle(contextStyles?.popup, localStyles?.popup)
  });
  const popupClasses = $derived({
    root: [prefixCls, props.rootClassName, classes.popup?.root].filter(Boolean).join(' ')
  });
  const popupStyles = $derived({ root: styles.popupRoot, container: localStyles?.popupOverlayInner });
  const popoverProps = $derived<PopoverSemanticProps>({
    children: props.children ?? triggerContent,
    content: paletteContent,
    open,
    trigger: mergedProps.trigger,
    placement: mergedProps.placement,
    arrow: colorArrow,
    autoAdjustOverflow: mergedProps.autoAdjustOverflow,
    destroyOnHidden: props.destroyOnHidden ?? false,
    getPopupContainer: props.getPopupContainer,
    rootClassName: props.rootClassName,
    onOpenChange: requestOpen,
    mouseEnterDelay: enterDelay,
    mouseLeaveDelay: leaveDelay,
    classNames: popupClasses,
    styles: popupStyles
  });
  const popupSlots = $derived(getOverlaySemantics(config.popover, popupClasses, popupStyles, popoverProps));
  const popupStyle = createOverlayStyle(() => [
    popoverTheme.style,
    componentTheme.style,
    layer.style,
    inlineStyleText(popupSlots.styles.root) || undefined
  ]);
  const initialPopupStyle = untrack(popupStyle.initialStyle);
  const owned = new Set([
    'value', 'defaultValue', 'mode', 'open', 'disabled', 'format', 'defaultFormat',
    'allowClear', 'disabledAlpha', 'disabledFormat', 'presets', 'size', 'trigger', 'placement',
    'arrow', 'autoAdjustOverflow', 'destroyOnHidden', 'getPopupContainer',
    'children', 'showText', 'panelRender', 'onChange', 'onChangeComplete', 'onClear',
    'onOpenChange', 'onFormatChange', 'class', 'rootClassName', 'style', 'prefixCls',
    'classNames', 'styles', 'onblur'
  ]);
  let attributes = $derived(Object.fromEntries(Object.entries(props)
    .filter(([key]) => !owned.has(key))));

  function mergeClassSlots(context?: ColorPickerSlots, local?: ColorPickerSlots) {
    const classes: ColorPickerSlots = {};
    for (const slot of ['root', 'body', 'content', 'description'] as const) {
      classes[slot] = [context?.[slot], local?.[slot]].filter(Boolean).join(' ') || undefined;
    }

    const popupRoot = [context?.popup?.root, local?.popup?.root].filter(Boolean).join(' ');
    if (popupRoot) classes.popup = { root: popupRoot };
    return classes;
  }

  function resolvePopupRootStyle(
    context: ColorPickerStyles['popup'],
    local: ColorPickerStyles['popup']
  ) {
    const inheritedStyle = context?.root;
    const style = local?.root;
    const objectStyle = typeof (style === undefined ? inheritedStyle : style) === 'object';

    // React replaces the nested root record. Existing CSS text stays composable by declaration.
    if (objectStyle && local && Object.hasOwn(local, 'root')) {
      return style;
    }

    return mergeInlineStyleLayers(inheritedStyle, style);
  }

  $effect.pre(() => {
    if (!Object.is(previousValue, props.value)) innerValue = props.value;
    previousValue = props.value;
  });
  $effect.pre(() => {
    if (previousFormat !== props.format) innerFormat = props.format;
    previousFormat = props.format;
  });
  $effect.pre(() => {
    if (previousOpen !== props.open) innerOpen = props.open ?? false;
    previousOpen = props.open;
  });
  $effect.pre(() => {
    const surface = popup;
    if (!open && surface?.contains(getPopupActiveElement(surface))) {
      untrack(() => anchor?.focus({ preventScroll: true }));
    }
  });
  $effect(() => {
    if (!rendered) {
      paletteHostReady = false;
      resumedServerPalette = false;
      recognizeServerPalette = false;
      return;
    }
    if (paletteHostReady) {
      resumedServerPalette = false;
      recognizeServerPalette = false;
      return;
    }
    if (!containerGetter) {
      paletteHostReady = true;
      return;
    }

    // Соседний контейнер может получить bind:this уже после создания оболочки палитры.
    let current = true;
    void tick().then(() => {
      if (current) paletteHostReady = true;
    });
    return () => { current = false; };
  });
  $effect(() => {
    const source = anchor;
    if (!source) {
      return;
    }

    const hasContent = rendered;
    const getter = hasContent ? containerGetter : undefined;
    if (getter) {
      if (!paletteHostReady) return;

      // Resolve stable getters after the owner's new host and palette state are committed.
      void mergedProps;
      void open;
      void color;
      void mode;
      void format;
      void activeIndex;
      void dragging;
      void paletteRequestRevision;
    }
    updatePaletteTarget(source, hasContent, getter);
  });

  /** Синхронизирует контейнер и пересоздаёт палитру при его замене. */
  function updatePaletteTarget(
    source: HTMLElement, hasContent: boolean, getter: typeof containerGetter
  ) {
    const { destination, modal } = resolvePaletteTarget(source, getter);

    if (hasContent && previousPaletteTarget && previousPaletteTarget !== destination) {
      paletteRevision = untrack(() => paletteRevision + 1);
      // The old palette owns the gesture being disposed with its controls.
      dragging = false;
      // A replacement host mounts its palette only when the owner opens it.
      if (!open) {
        visited = false;
      }
    }
    previousPaletteTarget = hasContent ? destination : undefined;
    portalTarget = destination;
    usesModalPortal = Boolean(modal);
  }

  /** Разрешает пользовательский хост или стандартную цель внутри открытого диалога. */
  function resolvePaletteTarget(source: HTMLElement, getter: typeof containerGetter) {
    const modal = getter ? null : host?.closest<HTMLDialogElement>('dialog:modal');
    return { destination: getter?.(source) ?? modal ?? source.ownerDocument.body, modal };
  }

  /** Возвращает корневой узел пользовательского триггера, если он уже отрисован. */
  function readAnchor(element: HTMLSpanElement) {
    return element.firstElementChild as HTMLElement ?? element;
  }
  $effect(() => { innerMode = color.isGradient() ? 'gradient' : 'single'; });
  $effect(() => {
    mounted = true;
    const trigger = host;
    if (!trigger) {
      return;
    }
    const update = () => {
      anchor = readAnchor(trigger);
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(trigger, { childList: true });
    return () => observer.disconnect();
  });
  $effect(() => {
    if (open) visited = true;
  });
  $effect(() => {
    const surface = popup;
    const source = anchor;
    if (!presented || !paletteContentReady || !surface || !source || !portalTarget) {
      return;
    }
    const { clearProjection, ...alignment } = createColorPickerAlignment(surface, {
      getOptions: () => ({
        ...arrowPlacement,
        placement: props.placement,
        autoAdjustOverflow: props.autoAdjustOverflow
      }),
      getAuthoredStyle: popupStyle.initialStyle,
      writePosition: popupStyle.position,
      onAlign(placement, style) {
        actualPlacement = placement;
        arrowStyle = style;
      }
    });
    const disconnect = untrack(() => connectPopup(surface, source, {
      trigger: host,
      get interactive() { return open; },
      pauseAlignment: () => motion.pauseAlignment,
      get placement() {
        return (props.placement ?? 'bottomLeft').replace(/(?:Left|Right|Top|Bottom)$/, '')
          .toLowerCase() as 'top' | 'bottom' | 'left' | 'right';
      },
      get align() {
        const match = /(?:Left|Right|Top|Bottom)$/.exec(props.placement ?? 'bottomLeft');
        return match?.[0].toLowerCase() as 'left' | 'right' | 'top' | 'bottom' | undefined;
      },
      get autoAdjustOverflow() { return props.autoAdjustOverflow !== false; },
      allowZeroSize: () => untrack(() => designTheme.enabled),
      allowOffscreenAnchor: true,
      maxWidth: '100vw',
      ...alignment,
      outsideEvents: 'mouse',
      outsidePointerPress: isNativeOutsidePress,
      isRelatedTarget: target => isPopupFocusWithin(surface, target),
      preserveFocus: false,
      onPlacement: () => {},
      onDismiss: reason => {
        handleCancelHover();
        requestOpen(false);
        if (reason === 'escape' && !open) source.focus({ preventScroll: true });
      }
    }));
    return () => {
      disconnect();
      clearProjection();
    };
  });
  $effect(() => {
    const surface = popup;
    if (!surface || !open || props.trigger !== 'hover') {
      return;
    }

    const root = portalTarget?.getRootNode() ?? surface.getRootNode();
    return watchPortaledPopupLeave(surface, root, () => hover(false));
  });
  onDestroy(() => {
    mounted = false;
    handleCancelHover();
    portalMarker?.remove();
  });

  /** Переносит оболочку до запуска эффектов палитры, сохраняя исходную тему. */
  function attachPortal(element: HTMLElement) {
    const trigger = host;
    const canMountContent = paletteContentReady;
    const target = portalTarget;

    return untrack(() => {
      const source = trigger ? readAnchor(trigger) : undefined;
      // Временное размещение серверной оболочки не меняет ключ первого подтверждённого хоста.
      const destination = source && canMountContent && !previousPaletteTarget
        ? resolvePaletteTarget(source, containerGetter).destination : target;
      if (!destination) return;

      portalOrigin ??= element.parentElement ?? undefined;
      if (!portalOrigin) {
        return;
      }

      if (!portalMarker) {
        portalMarker = element.ownerDocument.createComment('color-picker-portal');
        portalOrigin.insertBefore(portalMarker, element);
      }

      return connectPopupPortal(element, {
        getPopupContainer: () => destination,
        reference: source,
        autoLock: false,
        origin: portalOrigin,
        marker: portalMarker,
        preservePointerEvents: true
      });
    });
  }

  // An action can synchronously update the owner before its completion is sent.
  function prepareComplete(opaque = props.disabledAlpha && getColorAlpha(color) < 100) {
    const notify = props.onChangeComplete;
    return (next: AggregationColor) => {
      notify?.call(props, opaque ? genAlphaColor(next) : next);
    };
  }

  function change(next: AggregationColor, source?: ColorPickerChangeSource) {
    const opaque = props.disabledAlpha && getColorAlpha(color) < 100;
    const result = opaque ? genAlphaColor(next) : next;
    const finish = source === 'drag' ? undefined : prepareComplete(opaque);

    innerValue = result;
    cachedColor = result;
    cachedGradient = null;
    props.onChange?.(result, result.toCssString());

    finish?.(result);
    if (source === 'delete') finish?.(next);
  }

  function changeMode(next: ColorMode) {
    innerMode = next;
    const previous = color;
    if (next === 'single' && previous.isGradient()) {
      activeIndex = 0;
      change(generateColor(previous.getColors()[0].color));
      if (mounted) cachedGradient = previous;
    }
    else if (next === 'gradient' && !previous.isGradient()) {
      const base = getColorAlpha(previous) < 100 ? genAlphaColor(previous) : previous;
      change(generateColor(cachedGradient || [{ percent: 0, color: base }, {
        percent: 100,
        color: base
      }]));
    }
  }

  /** Запоминает назначение до запроса и перепроверяет его после обновления DOM владельцем. */
  function capturePaletteRequest(recheck: boolean) {
    const source = anchor;
    const getter = containerGetter;
    if (!source || !getter || !rendered) {
      return;
    }

    const previousOpen = open;
    const previousFormat = format;
    const previousTarget = recheck ? undefined : getter(source) ?? source.ownerDocument.body;

    return () => {
      void tick().then(() => {
        if (!mounted || !rendered || !source.isConnected || anchor !== source
          || containerGetter !== getter || open !== previousOpen || format !== previousFormat) {
          return;
        }

        // Повторный запрос учитывает изменения владельца после начала обработчика.
        if (previousTarget === undefined
          || (getter(source) ?? source.ownerDocument.body) !== previousTarget) {
          paletteRequestRevision += 1;
        }
      });
    };
  }

  /** Сохраняет порядок записи внутреннего состояния и вызова обработчика владельца. */
  function publishPaletteRequest(recheck: boolean, apply: () => void) {
    let refresh: (() => void) | undefined;
    try {
      refresh = untrack(() => capturePaletteRequest(recheck));
    }
    finally {
      apply();
    }
    refresh?.();
  }

  function changeFormat(next: ColorFormat) {
    const previous = format;
    publishPaletteRequest(innerFormat !== next, () => {
      innerFormat = next;
      if (previous !== next) props.onFormatChange?.(next);
    });
  }

  function requestOpen(next: boolean) {
    if (next && disabled) {
      return;
    }
    if (next === (props.open ?? innerOpen)) {
      return;
    }
    // При открытии rc-trigger заново определяет положение указателя над триггером.
    publishPaletteRequest(next || innerOpen !== next, () => {
      innerOpen = next;
      props.onOpenChange?.(next);
    });
  }

  /** Discards the pending pointer action when the pointer changes surface or the owner unmounts. */
  function handleCancelHover() {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  }

  /** Routes touch through its own action so a tap does not also start or end hover. */
  function hoverFromPointer(event: PointerEvent, next: boolean) {
    if (event.pointerType !== 'touch') hover(next);
  }

  /** Includes separately mounted popup controls in the palette's hover surface. */
  function handleLeavePalette(event: PointerEvent & { currentTarget: HTMLDivElement }) {
    const { currentTarget, relatedTarget } = event;
    if (event.pointerType === 'touch' || isPopupFocusWithin(currentTarget, relatedTarget)) {
      return;
    }

    hover(false);
  }

  function handleToggleFromTouch(event: TouchEvent) {
    if (!mounted || props.trigger !== 'hover' || disabled || event.defaultPrevented) {
      return;
    }

    handleCancelHover();
    requestOpen(!open);
  }

  function hover(next: boolean) {
    handleCancelHover();
    if (!mounted || props.trigger !== 'hover') {
      return;
    }

    // Вход указателя обновляет назначение даже при уже открытой палитре.
    if (next && open && containerGetter) {
      paletteRequestRevision += 1;
    }

    const delay = getTooltipDelay(next ? enterDelay : leaveDelay);
    if (delay === 0) {
      requestOpen(next);
      return;
    }

    timer = setTimeout(() => {
      timer = undefined;
      if (mounted) requestOpen(next);
    }, delay);
  }
</script>

<style>
  .color-picker-popup {
    position: absolute;
    inset: auto;
    top: 0;
    left: 0;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    overflow: visible;
    scale: var(--ant-color-picker-portal-scale, none);
  }
  .color-picker-popup[hidden], .color-picker-popup:not(:popover-open) { display: none; }
  .color-picker-surface { max-width: calc(100vw - 16px); }
  .color-picker-button {
    font: inherit;
    color: inherit;
    text-align: start;
    line-height: normal;
  }
  .color-picker-button.color-picker-source-theme {
    font-size: var(--ant-font-size);
    font-family: var(--ant-font-family);
  }
  .color-picker-button.color-picker-source-theme:disabled { color: var(--ant-color-text-disabled); }
  .color-picker-source-theme :global(.color-fields [data-ant-input-number-size="small"]) {
    height: auto;
    min-height: var(--ant-control-height-sm);
  }
  .color-picker-source-theme :global(.color-fields .color-picker-format > [data-ant-select-control]) { height: 100%; }
  .color-picker-button:focus-visible {
    outline: 2px solid var(--ant-color-primary);
    outline-offset: 2px;
  }
  .color-picker-trigger-clear { display: block; }
  @media (prefers-reduced-motion: reduce) { .color-picker-button { transition: none; } }
</style>

{#snippet triggerContent()}
  {#if props.children}{@render props.children()}
  {:else}
    <button {...attributes} type="button" disabled={disabled} id={props.id ?? field?.id}
      data-ant-color-picker-prefix={prefixCls} data-ant-color-picker-root-prefix={rootPrefix}
      data-ant-color-theme={config.theme.mode} data-ant-color-primary={config.theme.primary}
      aria-label={props['aria-label'] ?? field?.label ?? 'Color picker'}
      aria-labelledby={props['aria-labelledby']
        ?? (props['aria-label'] != null ? undefined : field?.labelledBy)}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={`ant-color-picker-${id}`}
      aria-describedby={props['aria-describedby'] ?? field?.describedBy}
      onblur={event => {
        field?.onBlur();
        props.onblur?.(event);
      }}
      class={[`${prefixCls}-trigger`, 'ant-color-picker-css-var', 'color-picker-button',
        componentTheme.className, designTheme.enabled && 'color-picker-source-theme',
        config.direction === 'rtl' && `${prefixCls}-rtl`,
        size === 'small' && `${prefixCls}-sm`, size === 'large' && `${prefixCls}-lg`,
        disabled && `${prefixCls}-trigger-disabled`, open && `${prefixCls}-trigger-active`,
        field?.status && `${prefixCls}-status-${field.status}`,
        compactClasses(prefixCls, config.direction, compact), config.colorPicker?.class,
        props.rootClassName, props.class, classes.root]}
      style={inlineStyleText(componentTheme.style, styles.root) || undefined}>
      {#if color.cleared}
        <span class={[`${prefixCls}-clear`, 'color-picker-trigger-clear', classes.body]}
          style={styles.body} aria-hidden="true"></span>
      {:else}
        <span class={[`${prefixCls}-color-block`, classes.body]} style={styles.body}>
          <span class={[`${prefixCls}-color-block-inner`, classes.content]}
            style={inlineStyleText(
              'display:block',
              `background:${color.toCssString()}`,
              styles.content
            )}></span>
        </span>
      {/if}
      {#if props.showText}
        <span class={[`${prefixCls}-trigger-text`, classes.description]} style={styles.description}>
          {#if typeof props.showText === 'function'}{@render props.showText(color)}
          {:else if typeof props.showText === 'object'}<RenderContent value={props.showText.render(color)} />
          {:else if color.cleared}{locale.transparent}
          {:else if color.isGradient()}
            {#each color.getColors() as stop, index}
              <span class={[`${prefixCls}-trigger-text-cell`, open && activeIndex !== index
                && `${prefixCls}-trigger-text-cell-inactive`]}><!-- Separate text nodes preserve the fractional width of the React label. -->{#each [stop.color.toRgbString(), ' ', stop.percent, '%'] as part}{part}{/each}</span>
            {/each}
          {:else}{getColorText(color, format)}{/if}
        </span>
      {/if}
    </button>
  {/if}
{/snippet}
{#snippet paletteContent()}
  <ColorPickerPanel {prefixCls} value={color} {mode} {modes} {format} props={mergedProps}
    bind:activeIndex bind:dragging onChange={change} {prepareComplete}
    onMode={changeMode} onFormat={changeFormat} />
{/snippet}
{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`color-picker-prefix:${prefixCls}:${rootPrefix}`} />{/if}{#if popoverCss}<ThemeScopeStyle css={popoverCss} scope={`popover-prefix:${popoverPrefix}`} />{/if}<span bind:this={host} class="ant-popover-trigger" role="presentation"
  onpointerenter={event => hoverFromPointer(event, true)}
  onpointerleave={event => hoverFromPointer(event, false)} ontouchstart={handleToggleFromTouch}
  onclick={event => {
    if (!event.defaultPrevented && (props.trigger ?? 'click') === 'click') requestOpen(!open);
  }}>{@render triggerContent()}</span>
{#key paletteRevision}<div class="ant-svelte-theme" data-ant-theme={config.theme.mode}
  data-ant-primary={config.theme.primary}
  data-ant-compact={config.theme.compact || undefined}
  style={`display:contents;${config.themeStyle ?? ''}`}
  style:pointer-events={usesModalPortal ? 'auto' : undefined}
  {...portalAttributes}>
  {#if recognizeServerPalette}{@render serverPaletteMarker()}{/if}
  <!-- svelte-ignore a11y_click_events_have_key_events (The panel observes clicks from its controls, which own activation and keyboard handling.) -->
  <div bind:this={popup} id={`ant-color-picker-${id}`} role="dialog" aria-label="Color picker"
    popover="manual" hidden tabindex="-1" dir={config.direction} onclick={handlePopupClick}
    inert={motion.leaving || undefined} data-ant-overlay-motion={motion.zoom}
    data-ant-color-picker-prefix={prefixCls} data-ant-color-picker-root-prefix={rootPrefix}
    class={[popoverPrefix, 'ant-color-picker-css-var', 'color-picker-popup',
      componentTheme.className, designTheme.enabled && 'color-picker-source-theme',
      `${popoverPrefix}-placement-${actualPlacement}`, config.direction === 'rtl' && `${prefixCls}-rtl`,
      config.popover?.class, popupSlots.classNames.root, motion.className]} style={initialPopupStyle}
    {@attach popupStyle.attach}
    data-ant-color-theme={config.theme.mode} data-ant-color-primary={config.theme.primary}
    onanimationend={motion.end} ontransitionend={motion.end}
    onpointerenter={handleCancelHover} onpointerleave={handleLeavePalette}>
    {#if arrow.show}
      <div class={[`${popoverPrefix}-arrow`, popupSlots.classNames.arrow]}
        style={inlineStyleText(arrowStyle, popupSlots.styles.arrow) || undefined}
        aria-hidden="true"></div>
    {/if}
    <div class={[`${popoverPrefix}-container`, 'color-picker-surface', popupSlots.classNames.container]}
      style={inlineStyleText(popupSlots.styles.container) || undefined}>
      {#if paletteContentReady}
        <div class={[`${popoverPrefix}-content`, popupSlots.classNames.content]}
          style={inlineStyleText(popupSlots.styles.content) || undefined}>{@render paletteContent()}</div>
      {/if}
    </div>
  </div>
</div>{/key}
