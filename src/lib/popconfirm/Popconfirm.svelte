<script lang="ts" generics="OkHref extends string | undefined = undefined, CancelHref extends string | undefined = undefined">
  import '../style/base.css';
  import '../vendor/popconfirm.css';
  // Passes through Popover visibility and handles actions for the current confirmation.
  import { onDestroy, untrack } from 'svelte';
  import type { MouseEventHandler } from 'svelte/elements';
  import RenderContent from '../RenderContent.svelte';
  import {
    captureRenderContent, hasContentSlot, hasRenderableSection, isContentRenderer
  } from '../render-content.engine';
  import { useConfig } from '../config-provider/config-context';
  import { useForm } from '../form/form-context';
  import { providePopconfirmTheme } from '../popover/popover-theme-context';
  import { ruRU } from '../types';
  import { createPopconfirmAction } from './popconfirm.model.svelte.js';
  import { getPopupActiveElement } from '../popup/popup.dom';
  import { createPopupOpenState } from '../popup/popup-open.model.svelte';
  import { getOverlaySemantics } from '../popup/overlay-semantic.engine';
  import { getPopupSurfaceOverrides, hasPopupBodyOverride } from '../popup/popup-surface.engine';
  import { hasDirectTooltipAction } from '../tooltip/tooltip.engine';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { getOverlayPrefixCss } from '../popup/overlay-prefix.engine';
  import { defaultIconPrefix, prefixedIconClass } from '../icon/icon-prefix.engine';
  import { statusIcons } from '../icon/status-icons';
  import prefixTemplate from '../vendor/popconfirm-prefix.css.js';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import type { PopconfirmActionOptions, PopconfirmProps, PopconfirmSemanticProps } from './popconfirm.types';
  import type { PopoverRef } from '../popover/popover.types';
  import Popover from '../popover/Popover.svelte';
  import Button from '../button/Button.svelte';

  type ActionElement = HTMLButtonElement | HTMLAnchorElement;
  type ActionClick<Target extends ActionElement = ActionElement> =
    MouseEvent & { currentTarget: Target };

  let {
    ref = $bindable<PopoverRef | undefined>(),
    open = $bindable<boolean | undefined>(),
    open: providedOpen,
    ...props
  }: PopconfirmProps<OkHref, CancelHref> & { ref?: PopoverRef } = $props();
  let {
    children,
    title,
    description,
    color,
    prefixCls,
    openClassName,
    icon,
    defaultOpen = false,
    destroyOnHidden,
    disabled,
    showCancel = true,
    okText,
    cancelText,
    okType = 'primary',
    okButtonProps,
    cancelButtonProps,
    placement = 'top',
    arrow,
    trigger,
    mouseEnterDelay,
    mouseLeaveDelay,
    autoAdjustOverflow = true,
    getPopupContainer,
    onOpenChange,
    onConfirm,
    onCancel,
    onError,
    rootClassName,
    classNames,
    styles,
    class: className = '',
    style
  } = $derived(props);

  const config = useConfig();
  let prefix = $derived(config.getPrefixCls('popconfirm', prefixCls));
  const iconPrefix = $derived(config.iconPrefixCls);
  const customIconPrefix = $derived(iconPrefix === defaultIconPrefix ? undefined : iconPrefix);
  const warningClass = $derived(prefixedIconClass(iconPrefix, 'exclamation-circle'));
  const runtimeStyles = useRuntimeStyles();
  const prefixCss = $derived(
    runtimeStyles && getOverlayPrefixCss('popconfirm', prefix, prefixTemplate, iconPrefix)
  );
  const prefixScope = $derived(`popconfirm-prefix:${prefix}`
    + (customIconPrefix === undefined ? '' : `:${customIconPrefix}`));
  let resolvedTrigger = $derived(trigger || config.popconfirm?.trigger || 'click');
  let enterDelay = $derived(mouseEnterDelay ?? config.popconfirm?.mouseEnterDelay ?? 0.1);
  let leaveDelay = $derived(mouseLeaveDelay ?? config.popconfirm?.mouseLeaveDelay ?? 0.1);
  let callbackProps = $derived<PopconfirmSemanticProps<OkHref, CancelHref>>({
    ...props,
    open: providedOpen,
    placement,
    trigger: resolvedTrigger,
    mouseEnterDelay: enterDelay,
    mouseLeaveDelay: leaveDelay,
    okType,
    styles,
    classNames
  });
  let semantics = $derived(getOverlaySemantics<PopconfirmSemanticProps<OkHref, CancelHref>>(
    config.popconfirm,
    classNames,
    styles,
    callbackProps
  ));
  const surfaceOverrides = $derived(getPopupSurfaceOverrides(props));
  const triggerActionOverride = $derived(hasDirectTooltipAction(props) ? { action: props.action } : {});
  let notifyPanelOwner: ((callback: () => void) => void) | undefined;
  providePopconfirmTheme({
    get onPopupClick() { return props.onPopupClick; },
    registerOwnerUpdate(notify) {
      notifyPanelOwner = notify;
      return () => {
        if (notifyPanelOwner === notify) notifyPanelOwner = undefined;
      };
    }
  });
  const form = useForm();
  const generatedId = $props.id();
  const titleId = `ant-popconfirm-${generatedId}-title`;
  const descriptionId = `ant-popconfirm-${generatedId}-description`;
  const openState = createPopupOpenState(() => providedOpen, untrack(() => defaultOpen));
  const rawOpen = $derived(openState.value);
  let overlay = $state<HTMLDivElement | null>();
  let errorSession = $state.raw<object>();
  let active = true;
  let resolvedDisabled = $derived(disabled ?? form?.disabled ?? config.componentDisabled);
  let titleSupplied = $derived(isContentRenderer(title) || hasRenderableSection(title));
  const hasBodyOverride = $derived(hasPopupBodyOverride(surfaceOverrides));
  const hasPanel = $derived(titleSupplied || hasBodyOverride);
  let visible = $derived(!resolvedDisabled && hasPanel && rawOpen);
  let session = $derived(visible ? { owner: rawOpen } : null);
  const action = createPopconfirmAction(() => session, {
    prepareSuccess() {
      const notifyOpen = onOpenChange;
      return () => commitOpen(false, notifyOpen);
    },
    onError: (error) => {
      errorSession = session ?? undefined;
      onError?.(error);
    }
  });
  let errorVisible = $derived(session !== null && session === errorSession);
  let destroy = $derived(destroyOnHidden ?? false);
  const hasAutoDestroy = $derived(Object.hasOwn(surfaceOverrides, 'autoDestroy'));
  let force = $derived(props.forceRender ?? false);
  let refresh = $derived(props.fresh ?? false);
  // The hidden shell already has a ref. Opening or force rendering activates its producer slots.
  let panelVisited = $state(false);
  let canProduceContent = $derived(overlay != null && (visible || force || panelVisited));
  let sections = $derived({
    title: resolveSection(title),
    description: resolveSection(description)
  });
  const contentStyles = $derived({
    icon: inlineStyleText(semantics.styles.icon) || undefined,
    title: inlineStyleText(semantics.styles.title) || undefined,
    content: inlineStyleText(semantics.styles.content) || undefined
  });
  let payload = $derived({
    title: sections.title.value,
    description: sections.description.value,
    hasTitle: sections.title.present,
    hasDescription: sections.description.present,
    icon,
    prefix,
    semantics: { classNames: semantics.classNames, styles: contentStyles },
    showCancel,
    okText,
    cancelText,
    okType,
    okButtonProps: okButtonProps ? { ...okButtonProps } : undefined,
    cancelButtonProps: cancelButtonProps ? { ...cancelButtonProps } : undefined
  });
  let cached = $state.raw(untrack(capturePayload));
  let rendered = $derived(visible || refresh ? payload : cached);
  let showIcon = $derived(
    rendered.icon !== null && rendered.icon !== false && rendered.icon !== ''
  );
  let danger = $derived(rendered.okType === 'danger');
  let confirmType = $derived(
    rendered.okButtonProps?.type ?? (rendered.okType === 'danger' ? undefined : rendered.okType)
  );
  let initialized = false;

  $effect.pre(() => {
    // The confirmation snippet owns its content cache inside the outer Popover.
    const mounted = canProduceContent;
    const firstProducerMount = mounted && !panelVisited
      && (isContentRenderer(title) || isContentRenderer(description));
    if (visible || refresh || force && (!initialized || firstProducerMount)) {
      cached = capturePayload();
    }
    if (visible || force) {
      initialized = true;
    }
    // Popover decides when the direct override actually releases the confirmation snippet.
    else if (hasAutoDestroy ? panelVisited && !mounted : destroy) {
      initialized = false;
    }

    panelVisited = mounted;
  });

  /** Resolves a producer once a browser panel mounts and uses React's section presence rules. */
  function resolveSection(source: PopconfirmProps['description']) {
    if (isContentRenderer(source)) {
      const value = canProduceContent ? source.render() : undefined;
      return { value, present: hasContentSlot(value) };
    }

    return { value: source, present: hasRenderableSection(source) };
  }

  function capturePayload() {
    const current = payload;
    return {
      ...current,
      title: captureRenderContent(current.title),
      description: captureRenderContent(current.description),
      icon: captureRenderContent(current.icon),
      okText: captureRenderContent(current.okText),
      cancelText: captureRenderContent(current.cancelText),
      okButtonProps: captureAction(current.okButtonProps),
      cancelButtonProps: captureAction(current.cancelButtonProps)
    };
  }

  // Snapshot only the nested icon, leaving handlers and the action's href type intact.
  function captureAction<T extends PopconfirmActionOptions>(options: T | undefined) {
    if (options && Array.isArray(options.icon)) {
      return { ...options, icon: captureRenderContent(options.icon) };
    }
    return options;
  }

  $effect.pre(() => {
    const element = overlay;

    // Keep focus in the card before disabling the buttons for the duration of the promise.
    if (action.loading && element?.contains(getPopupActiveElement(element)))
      element.focus({ preventScroll: true });
  });

  onDestroy(() => {
    active = false;
    action.dispose();
  });

  function request(next: boolean) {
    if (!active || resolvedDisabled || action.loading || next === rawOpen) {
      return;
    }

    commitOpen(next, onOpenChange);
  }

  /** Publishes the visibility request after the binding has received it. */
  function commitOpen(
    next: boolean, notifyOpen: PopconfirmProps<OkHref, CancelHref>['onOpenChange']
  ) {
    openState.setLocal(next);
    open = next;
    notifyOpen?.(next);
  }

  /** Uses the actual Button tag if href changes between clicks. */
  function matchesClick<Tag extends 'a' | 'button'>(
    event: ActionClick, tag: Tag
  ): event is ActionClick<HTMLElementTagNameMap[Tag]> {
    return event.currentTarget.localName === tag;
  }

  /** Calls the native handler before the action or returns a compatible call to run afterward. */
  function applyClick<Target extends ActionElement>(
    event: ActionClick<Target>,
    options: { onclick?: MouseEventHandler<Target> | null; onClick?: MouseEventHandler<Target> }
  ) {
    const nativeClick = options.onclick;
    if (nativeClick != null) {
      nativeClick.call(options, event);
      return;
    }

    const compatibleClick = options.onClick;
    return compatibleClick && (() => compatibleClick.call(options, event));
  }

  /** Passes the options the event for the Button variant actually rendered in the DOM. */
  function prepareClick(event: ActionClick, options: PopconfirmActionOptions | undefined) {
    if (!options) {
      return;
    }

    if (options.href !== undefined) {
      return matchesClick(event, 'a') ? applyClick(event, options) : undefined;
    }
    return matchesClick(event, 'button') ? applyClick(event, options) : undefined;
  }

  /** Проверяет хост после общей последовательности обработчиков одной кнопки. */
  function runPanelAction(callback: () => void) {
    if (notifyPanelOwner) notifyPanelOwner(callback);
    else callback();
  }

  function confirm(event: ActionClick) {
    if (!visible || action.loading || okButtonProps?.disabled) {
      return;
    }

    runPanelAction(() => {
      const afterAction = prepareClick(event, okButtonProps);
      if (event.defaultPrevented) {
        return;
      }

      errorSession = undefined;
      void action.run(() => onConfirm?.(event), afterAction);
    });
  }

  function cancel(event: ActionClick) {
    if (!visible || action.loading || cancelButtonProps?.disabled) {
      return;
    }

    const notifyCancel = onCancel;
    runPanelAction(() => {
      const afterAction = prepareClick(event, cancelButtonProps);
      if (event.defaultPrevented) {
        return;
      }

      request(false);
      notifyCancel?.(event);
      afterAction?.();
    });
  }
</script>

<style>
  [data-ant-popconfirm-content] {
    min-width: min(200px, calc(100vw - 40px));
    overflow-wrap: anywhere;
  }
  [data-ant-popconfirm-content]:focus-visible {
    outline: 2px solid var(--ant-color-primary);
    outline-offset: 2px;
  }
  [data-ant-popconfirm-message-text] { min-width: 0; }
  [data-ant-popconfirm-content] [data-ant-popconfirm-buttons] {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--ant-margin-xs);
    white-space: normal;
  }
  [data-ant-popconfirm-buttons] :global(.ant-btn) {
    max-width: 100%;
    min-height: var(--ant-control-height-sm);
    height: auto;
    margin-inline-start: 0;
    white-space: normal;
  }
  [data-ant-popconfirm-warning] {
    display: inline-flex;
    align-items: center;
    vertical-align: -0.125em;
    /* Keep the built-in glyph sized when using a custom namespace with prebuilt CSS. */
    font-size: var(--ant-font-size);
    line-height: 1;
    margin-inline-end: var(--ant-margin-xs);
  }
  [data-ant-popconfirm-warning] > svg {
    display: inline-block;
    vertical-align: inherit;
  }
  [data-ant-popconfirm-error] {
    margin: 8px 0 0;
    color: var(--ant-color-error);
  }
</style>

{#snippet warningIcon()}
  <span data-ant-popconfirm-warning class={warningClass}><svg
    viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor"
    data-icon="exclamation-circle" focusable="false"><path
      d={statusIcons['exclamation-circle-filled']}
    /></svg></span>
{/snippet}

{#snippet content()}
  <div bind:this={overlay} data-ant-popconfirm-content="" class={`${rendered.prefix}-inner-content`} tabindex="-1">
    <div class={`${rendered.prefix}-message`}>
      {#if showIcon}<span class={[`${rendered.prefix}-message-icon`, rendered.semantics.classNames.icon]}
        data-popconfirm-icon-prefix={customIconPrefix} style={rendered.semantics.styles.icon}
        aria-hidden="true">{#if rendered.icon === undefined}{@render warningIcon()}
        {:else}<RenderContent value={rendered.icon} />{/if}</span>{/if}
      <div data-ant-popconfirm-message-text="" class={`${rendered.prefix}-message-text`}>
        {#if rendered.hasTitle}<div id={titleId}
          class={[`${rendered.prefix}-title`, rendered.semantics.classNames.title]}
          style={rendered.semantics.styles.title}><RenderContent value={rendered.title} /></div>{/if}
        {#if rendered.hasDescription}<div id={descriptionId} class={[`${rendered.prefix}-description`, rendered.semantics.classNames.content]}
          style={rendered.semantics.styles.content}><RenderContent value={rendered.description} /></div>{/if}
      </div>
    </div>
    <div data-ant-popconfirm-buttons="" class={`${rendered.prefix}-buttons`}>
      {#if rendered.showCancel}<Button {...rendered.cancelButtonProps} size={rendered.cancelButtonProps?.size ?? 'small'} disabled={Boolean(
          action.loading || resolvedDisabled || rendered.cancelButtonProps?.disabled
        )} htmlType="button" onclick={cancel} onClick={undefined}
          children={rendered.cancelText ?? config.locale.popconfirm?.cancelText
            ?? config.locale.cancelText} />{/if}
      <Button {danger} {...rendered.okButtonProps} type={confirmType} size={rendered.okButtonProps?.size ?? 'small'} disabled={Boolean(
          action.loading || resolvedDisabled || rendered.okButtonProps?.disabled
        )} loading={action.loading} htmlType="button" onclick={confirm} onClick={undefined}
          children={rendered.okText ?? config.locale.popconfirm?.okText ?? config.locale.okText} />
    </div>
    {#if errorVisible}<p role="alert" data-ant-popconfirm-error="" class={`${rendered.prefix}-error`}>{config.locale.confirmErrorText ?? ruRU.confirmErrorText}</p>{/if}
  </div>
{/snippet}

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={prefixScope} />{/if}<Popover content={hasPanel ? content : undefined} bind:ref bind:open={() => visible, request}
  trigger={resolvedDisabled ? [] : resolvedTrigger} mouseEnterDelay={enterDelay} mouseLeaveDelay={leaveDelay}
  {...triggerActionOverride}
  showAction={props.showAction} hideAction={props.hideAction}
  motion={props.motion} afterOpenChange={props.afterOpenChange}
  mask={props.mask} maskClosable={props.maskClosable} maskMotion={props.maskMotion}
  focusDelay={props.focusDelay} blurDelay={props.blurDelay}
  onClick={props.onClick} onContextMenu={props.onContextMenu} onMouseDown={props.onMouseDown}
  onMouseEnter={props.onMouseEnter} onMouseLeave={props.onMouseLeave}
  onTouchStart={props.onTouchStart} onFocus={props.onFocus} onBlur={props.onBlur}
  alignPoint={props.alignPoint}
  align={props.align} builtinPlacements={props.builtinPlacements} onPopupAlign={props.onPopupAlign}
  getPopupClassNameFromAlign={props.getPopupClassNameFromAlign}
  id={props.id} forceRender={props.forceRender} fresh={props.fresh} zIndex={props.zIndex}
  stretch={props.stretch} {...surfaceOverrides}
  {destroyOnHidden}
  unique={props.unique}
  {placement} {arrow} {color} {openClassName} {autoAdjustOverflow} {getPopupContainer}
  getTooltipContainer={props.getTooltipContainer}
  {rootClassName} classNames={{
    root: [config.popconfirm?.class, semantics.classNames.root].filter(Boolean).join(' '),
    container: semantics.classNames.container,
    arrow: semantics.classNames.arrow
  }} styles={{ root: semantics.styles.root, container: semantics.styles.container,
    arrow: semantics.styles.arrow }}
  popupClass={prefix} aria-labelledby={rendered.hasTitle ? titleId : undefined}
  aria-describedby={rendered.hasDescription ? descriptionId : undefined}
  aria-busy={action.loading || undefined} class={className} {style}>
  {@render children()}
</Popover>
