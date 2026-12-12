<script lang="ts">
  import '../style/base.css';
  import './tour.css';
  // Connects the current Tour step, target, and popup. Completion and dismissal notify the owner
  // through separate events.
  import { onDestroy, tick, untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { provideZIndex, useZIndex } from '../popup/z-index-context.svelte';
  import { getTourPrefixCss } from './tour-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import type { CSSStyle } from '../style/inline-style.types';
  import {
    getTourClosable, getTourPanelSnippetInfo, getTourSemantics, type TourHighlight
  } from './tour.engine';
  import { connectTourEscape } from './tour-portal.dom';
  import {
    connectTourLayout,
    getTourArrowStyle,
    getTourOffsetStyle,
    isTourEditableTarget,
    type TourAlignment
  } from './tour.dom';
  import { tourRuRU } from './tour.locale';
  import type { TourPanelInfo, TourProps, TourStepProps } from './tour.types';
  import TourPortal from './TourPortal.svelte';
  import TourPanel from './TourPanel.svelte';
  import TourContent from './TourContent.svelte';
  import TourDefaultPanel from './TourDefaultPanel.svelte';

  let props: TourProps = $props();
  const config = useConfig();
  const componentTheme = useComponentTheme('Tour');
  const layer = useZIndex('container', () => props.zIndex);
  provideZIndex(() => layer.contextZIndex);
  let prefixCls = $derived(config.getPrefixCls('tour', props.prefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getTourPrefixCss(prefixCls, rootPrefix));
  let prefixAttributes = $derived({
    'data-ant-tour-prefix': prefixCls, 'data-ant-tour-global': rootPrefix
  });
  let steps = $derived((props.steps ?? []).map(step => ({
    ...step,
    class: [
      step.class,
      (step.type ?? props.type) === 'primary' && `${prefixCls}-primary`
    ]
      .filter(Boolean).join(' ')
  })));
  let innerCurrent = $state<number | undefined>(untrack(() => props.defaultCurrent || 0));
  let innerOpen = $state<boolean | undefined>(untrack(() => props.defaultOpen));
  let previousCurrent = untrack(() => props.current);
  let previousOpen = untrack(() => props.open);
  // rc-util resets its internal value when controlled props are removed as well.
  let current = $derived((props.current !== undefined ? props.current : innerCurrent)!);
  let visible = $derived(current < 0 || current >= steps.length
    ? false : innerOpen !== undefined && props.open === undefined ? innerOpen : props.open ?? true);
  let wasOpen = untrack(() => visible);
  let step = $derived<Partial<TourStepProps>>(steps[current] ?? {});
  let semantics = $derived(getTourSemantics(config.tour, { ...props, steps }));
  let rootClass = $derived([
    config.direction === 'rtl' && `${prefixCls}-rtl`,
    'ant-tour-css-var',
    componentTheme.className,
    props.rootClassName,
    config.tour?.class,
    semantics.classes.root,
    props.class
  ]);
  let closable = $derived(getTourClosable(
    step.closable,
    step.closeIcon,
    props.closable,
    props.closeIcon ?? config.tour?.closeIcon
  ));
  let target = $state<HTMLElement | null | undefined>(undefined);
  let placement = $derived(
    step.placement ?? props.placement ?? (target === null ? 'center' : 'bottom')
  );
  let arrow = $derived(
    target ? step.arrow === undefined ? props.arrow ?? true : step.arrow : false
  );
  let pointAtCenter = $derived(typeof arrow === 'object' ? arrow.pointAtCenter : false);
  let mask = $derived(step.mask ?? props.mask ?? true);
  let maskStyle = $derived(typeof mask === 'object' ? mask.style : undefined);
  let maskColor = $derived(
    typeof mask === 'object' ? mask.color ?? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.5)'
  );
  let locale = $derived({ ...tourRuRU, ...config.locale.tour });
  let closeLabel = $derived(config.locale.global?.close ?? 'Закрыть');
  let zIndex = $derived(layer.zIndex ?? 1001);
  let mounted = $state(false);
  let host = $state<HTMLDivElement>();
  let popup = $state<HTMLDivElement>();
  let placeholder = $state<HTMLDivElement>();
  let popupReady = $state(false);
  let placeholderReady = $state(false);
  let portalRevision = $state(0);
  let portalRequestRevision = $state(0);
  let activePopup = $derived(popupReady ? popup : undefined);
  let activePlaceholder = $derived(placeholderReady ? placeholder : undefined);
  let highlight = $state.raw<TourHighlight | null>(null);
  let position = $state.raw<TourAlignment>();
  let layout = $state<ReturnType<typeof connectTourLayout>>();
  const generatedId = $props.id();
  let maskId = $derived(`${prefixCls}-mask-${generatedId}`);
  let maskSize = $state('100vw');
  let maskHeight = $state('100vh');
  let maskPosition = $derived(props.getPopupContainer === false ? 'absolute' : 'fixed');
  let maskPointerEvents = $derived(highlight && !props.disabledInteraction ? 'none' : 'auto');
  let maskInlineStyle = $derived(inlineStyleText(
    componentTheme.style,
    `position:${maskPosition};`
      + 'left:0;'
      + 'right:0;'
      + 'top:0;'
      + 'bottom:0;'
      + `z-index:${zIndex};`
      + `pointer-events:${maskPointerEvents}`,
    maskStyle,
    semantics.styles.mask
  ));
  let popupInlineStyle = $derived(inlineStyleText(
    componentTheme.style,
    getTourOffsetStyle(position),
    `z-index:${zIndex}`,
    step.style
  ));
  let panel = $derived<TourPanelInfo<CSSStyle>>({
    classNames: semantics.classes,
    styles: semantics.styles,
    prefixCls,
    title: undefined,
    total: steps.length,
    current,
    onPrev: () => change(current - 1),
    onNext: () => change(current + 1),
    onClose: handleClose,
    onFinish: handleFinish,
    renderPanel: standardPanel,
    ...step,
    closable
  });
  let snippetInfo = $derived(getTourPanelSnippetInfo(panel));

  $effect.pre(() => {
    const next = props.current;
    if (!Object.is(previousCurrent, next)) {
      innerCurrent = next;
      previousCurrent = next;
    }
  });

  $effect.pre(() => {
    const next = props.open;
    if (!Object.is(previousOpen, next)) {
      innerOpen = next;
      previousOpen = next;
    }
  });

  $effect.pre(() => {
    const open = visible;
    if (open && !wasOpen) innerCurrent = 0;
    wasOpen = open;
  });

  $effect(() => {
    const value = step.target;
    target = (typeof value === 'function' ? value() : value) || null;
    mounted = true;
    if (/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) {
      maskSize = '100%';
      maskHeight = '100%';
    }
  });

  $effect(() => {
    const panelNode = activePopup;
    const targetNode = activePlaceholder;
    if (!panelNode || !targetNode) {
      return;
    }
    const controller = connectTourLayout(
      panelNode,
      targetNode,
      value => {
        if (JSON.stringify(highlight) !== JSON.stringify(value)) highlight = value;
      },
      value => {
        const callback = props.onPopupAlign;
        callback?.(panelNode, value.align);
        position = value;
      }
    );
    layout = controller;
    return () => {
      controller.destroy();
      layout = undefined;
      position = undefined;
    };
  });

  $effect(() => {
    const controller = layout;
    if (!controller) {
      return;
    }
    void panel;
    void portalRevision;
    const options = {
      target: target ?? null,
      placement,
      pointAtCenter,
      inline: props.getPopupContainer === false,
      parent: host?.parentElement ?? undefined,
      open: props.open,
      gap: props.gap,
      // rc-tour destructuring applies a step default before falling back to the root setting.
      scrollIntoViewOptions: step.scrollIntoViewOptions === undefined
        ? { block: 'center' as const, inline: 'center' as const }
        : step.scrollIntoViewOptions
          ?? props.scrollIntoViewOptions
          ?? { block: 'center', inline: 'center' }
    };
    untrack(() => controller.configure(options));
  });

  $effect(() => {
    if (!visible || !mounted) {
      return;
    }
    const view = window;
    const escape = connectTourEscape(view, event => {
      if ((props.keyboard ?? true) && closable !== null) {
        event.preventDefault();
        handleClose();
      }
    });
    function handleKeydown(event: KeyboardEvent) {
      if (!(props.keyboard ?? true) || isTourEditableTarget(event)) {
        return;
      }
      if (event.key === 'ArrowLeft' && current > 0) {
        event.preventDefault();
        change(current - 1);
      }
      else if (event.key === 'ArrowRight' && current < steps.length - 1) {
        event.preventDefault();
        change(current + 1);
      }
    }
    view.addEventListener('keydown', handleKeydown);
    return () => {
      escape();
      view.removeEventListener('keydown', handleKeydown);
    };
  });

  onDestroy(() => {
    layout?.destroy();
  });

  /** Следит за шагом, входными данными и запросами, затрагивающими хосты. */
  function observePortalOwner() {
    void panel;
    void portalRequestRevision;
    Object.values(props);
  }

  /** Запоминает хосты повторного запроса до вызова обработчиков владельца. */
  function capturePortalRequest(changedRequest: boolean) {
    const source = host;
    const anchor = placeholder;
    const getter = props.getPopupContainer;
    if (!source || !anchor || !getter) return;

    const currentIndex = current;
    const body = source.ownerDocument.body;
    const previous = changedRequest ? undefined : {
      layers: getter() ?? body,
      panel: getter(anchor) ?? body
    };

    return () => {
      void tick().then(() => {
        const reference = placeholder;
        if (!visible || !Object.is(currentIndex, current)
          || host !== source || !source.isConnected || !reference
          || props.getPopupContainer !== getter) {
          return;
        }

        const sameHosts = previous && (getter() ?? body) === previous.layers
          && (getter(reference) ?? body) === previous.panel;
        if (!sameHosts) portalRequestRevision += 1;
      });
    };
  }

  /** Выполняет запрос в прежнем порядке и ждёт DOM после всех синхронных обработчиков. */
  function publishTourRequest(changedRequest: boolean, apply: () => void) {
    let refresh: (() => void) | undefined;
    try {
      refresh = untrack(() => capturePortalRequest(changedRequest));
    }
    finally {
      apply();
    }
    refresh?.();
  }

  function change(next: number) {
    publishTourRequest(!Object.is(innerCurrent, next), () => {
      innerCurrent = next;
      props.onChange?.(next);
    });
  }

  function handlePlaceholderReady(ready: boolean) {
    placeholderReady = ready;
    if (ready) portalRevision++;
  }

  function handlePopupReady(ready: boolean) {
    popupReady = ready;
    if (ready) portalRevision++;
  }

  function handleClose() {
    publishTourRequest(innerOpen !== false, () => {
      innerOpen = false;
      props.onClose?.(current);
    });
  }

  function handleFinish() {
    const callback = props.onFinish;
    handleClose();
    callback?.();
  }
</script>

{#snippet standardPanel(info: TourPanelInfo<CSSStyle>)}
  <TourPanel {info} type={props.type} {locale} {closeLabel}
    indicatorsRender={props.indicatorsRender} actionsRender={props.actionsRender} />
{/snippet}

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`tour-prefix:${prefixCls}:${rootPrefix}`} />{/if}{#if mounted && visible && target !== undefined}
  <div bind:this={host} style="display:contents">
    <TourPortal origin={host} getPopupContainer={props.getPopupContainer}
      observeOwner={observePortalOwner}>
      <div {...prefixAttributes} class={[`${prefixCls}-mask`, ...rootClass, semantics.classes.mask]}
        style={maskInlineStyle}>
        {#if mask}
          <svg style={'width:100%;'
            + 'height:100%'} aria-hidden="true">
            <defs><mask id={maskId}>
              <rect x="0" y="0" width={maskSize} height={maskHeight} fill="white" />
              {#if highlight}<rect x={highlight.left} y={highlight.top} rx={highlight.radius}
                width={highlight.width} height={highlight.height} fill="black"
                class={`${prefixCls}-placeholder-animated`} />{/if}
            </mask></defs>
            <rect x="0" y="0" width="100%" height="100%" fill={maskColor} mask={`url(#${maskId})`} />
            {#if highlight}
              <rect x="0" y="0" width="100%" height={Math.max(highlight.top, 0)}
                fill="transparent" pointer-events="auto" />
              <rect x="0" y="0" width={Math.max(highlight.left, 0)} height="100%"
                fill="transparent" pointer-events="auto" />
              <rect x="0" y={highlight.top + highlight.height} width="100%"
                height={`calc(100% - ${highlight.top + highlight.height}px)`}
                fill="transparent" pointer-events="auto" />
              <rect x={highlight.left + highlight.width} y="0"
                width={`calc(100% - ${highlight.left + highlight.width}px)`} height="100%"
                fill="transparent" pointer-events="auto" />
            {/if}
          </svg>
        {/if}
      </div>
    </TourPortal>
    <TourPortal origin={host} getPopupContainer={props.getPopupContainer}
      observeOwner={observePortalOwner} onReady={handlePlaceholderReady}>
      <div {...prefixAttributes} bind:this={placeholder} class={[...rootClass, `${prefixCls}-target-placeholder`]}></div>
    </TourPortal>
    <TourPortal origin={host} getPopupContainer={props.getPopupContainer}
      observeOwner={observePortalOwner} reference={placeholder} popup onReady={handlePopupReady}>
      <div {...prefixAttributes} bind:this={popup} class={[prefixCls, position?.placement && `${prefixCls}-placement-${position.placement}`,
        ...rootClass, step.class]}
        style={popupInlineStyle}>
        {#if arrow && position?.align.points}
          <div class={`${prefixCls}-arrow`} style={getTourArrowStyle(position)}></div>
        {/if}
        {#if panel.renderPanel === standardPanel}{@render standardPanel(panel)}
        {:else if typeof panel.renderPanel === 'function'}
          {@render panel.renderPanel(snippetInfo, panel.current)}
        {:else if panel.renderPanel}
          <TourContent value={panel.renderPanel.render(snippetInfo, panel.current)} />
        {:else}<TourDefaultPanel info={snippetInfo} />{/if}
      </div>
    </TourPortal>
  </div>
{/if}
