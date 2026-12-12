<script module lang="ts">
  export type { PaginationProps } from './pagination.types';
</script>

<script lang="ts">
  import '../style/base.css';
  import './pagination.css';
  // Coordinates the page, page size, and quick jump editors. Draft text may differ from the current
  // page until committed.
  import { onDestroy, tick, untrack } from 'svelte';
  import type { Snippet } from 'svelte';
  import { createBoundValue } from '../bound-value.model.svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useVariant } from '../config-provider/variant.svelte';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { provideFormField, useFormField } from '../form/form-context';
  import { createBreakpoint } from '../grid/grid-breakpoint.model.svelte.js';
  import { getGridMediaQueries } from '../grid/grid.engine';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import type { SelectLabelValue, SelectProps } from '../select/select.types';
  import {
    getPaginationItems, getPaginationState, getPageSizeOptions, hasPaginationOverflow
  } from './pagination.engine';
  import type { PaginationJump } from './pagination.engine';
  import { ruRU } from '../types';
  import type {
    PaginationProps,
    PaginationContent,
    PaginationSemantic,
    PaginationSizeChangerInfo,
    PaginationSizeChangerOption,
    PaginationSizeChangerProps
  } from './pagination.types';
  import { useEmbeddedPagination } from './pagination-context';
  import PaginationControl from './PaginationControl.svelte';
  import RenderContent from '../RenderContent.svelte';
  import Select from '../select/Select.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { getPaginationPrefixCss } from './pagination-prefix.engine';

  type SizeSelection = number | string | SelectLabelValue<number | string>;
  type SizeChangerSelectProps = SelectProps<number, undefined, PaginationSizeChangerOption, boolean>;
  const SizeChangerSelect = Select<number, undefined, PaginationSizeChangerOption, boolean>;

  let {
    current: suppliedCurrent,
    pageSize: suppliedPageSize,
    current = $bindable(),
    pageSize = $bindable(),
    ...rawProps
  }: PaginationProps = $props();
  let {
    total = 0,
    defaultCurrent = 1,
    defaultPageSize = 10,
    pageSizeOptions = [10, 20, 50, 100],
    showSizeChanger,
    totalBoundaryShowSizeChanger,
    hideOnSinglePage = false,
    showTotal,
    showLessItems = false,
    showPrevNextJumpers = true,
    showQuickJumper = false,
    showTitle = true,
    simple = false,
    align,
    responsive = false,
    disabled,
    size,
    locale,
    onChange,
    onShowSizeChange,
    itemRender,
    prevIcon,
    nextIcon,
    jumpPrevIcon,
    jumpNextIcon,
    components,
    classNames,
    styles,
    rootClassName,
    prefixCls: customizePrefixCls,
    selectPrefixCls,
    id,
    role,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    'aria-describedby': ariaDescribedby,
    class: className = '',
    style,
    ...attributes
  } = $derived(rawProps);

  const config = useConfig();
  const embedded = useEmbeddedPagination();
  let prefixCls = $derived(config.getPrefixCls('pagination', customizePrefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getPaginationPrefixCss(prefixCls, rootPrefix));
  const variantContext = useVariant('input');
  const componentTheme = useComponentTheme('Pagination');
  const designToken = useDesignTokenContext();
  const field = useFormField();
  provideFormField(field ? {
    get status() { return field.status; },
    get invalid() { return field.invalid; },
    get disabled() { return field.disabled; },
    required: false,
    describedBy: undefined,
    onBlur() { field.onBlur(); }
  } : undefined);
  const breakpoint = createBreakpoint();
  let mediaQueries = $derived(designToken.enabled
    ? getGridMediaQueries(designToken.state.token) : undefined);
  // useBreakpoint checks breakpoint order during SSR as well, even with responsive=false.
  untrack(() => mediaQueries);
  const initialCurrent = untrack(() => defaultCurrent);
  const initialSize = untrack(() => defaultPageSize);
  let alive = true;
  const currentState = createBoundValue<number>({
    initialValue: undefined,
    readProvided: () => suppliedCurrent === undefined ? undefined : current,
    readBinding: () => current,
    writeBinding: next => { current = next; },
    isActive: () => alive
  });
  const pageSizeState = createBoundValue<number>({
    initialValue: undefined,
    readProvided: () => suppliedPageSize === undefined ? undefined : pageSize,
    readBinding: () => pageSize,
    writeBinding: next => { pageSize = next; },
    isActive: () => alive
  });
  let navigation = $state<HTMLElement>();
  let simpleElement = $state<HTMLInputElement>();
  let quickElement = $state<HTMLInputElement>();
  let pagination = $derived(getPaginationState(
    total,
    currentState.value ?? initialCurrent,
    pageSizeState.value ?? initialSize
  ));
  let displayedCurrent = $derived(pagination.current);
  let blocked = $derived(disabled ?? config.componentDisabled);
  let explicitSize = $derived(size ?? config.explicitComponentSize);
  let resolvedSize = $derived(size ?? config.componentSize);
  let mini = $derived(resolvedSize === 'small'
    || responsive && !explicitSize && Boolean(breakpoint.screens.xs));
  let strings = $derived.by(() => {
    const context = config.locale.pagination;
    const base = { ...ruRU.pagination, ...context, ...locale };
    return {
      ...base,
      previous: locale?.prev_page ?? locale?.previous ?? context?.prev_page ?? base.previous,
      next: locale?.next_page ?? locale?.next ?? context?.next_page ?? base.next,
      page: context?.page ?? ruRU.pagination.page,
      jumpPrevious: (showLessItems ? locale?.prev_3 : locale?.prev_5)
        ?? locale?.jumpPrevious ?? (showLessItems ? context?.prev_3 : context?.prev_5)
        ?? base.jumpPrevious,
      jumpNext: (showLessItems ? locale?.next_3 : locale?.next_5)
        ?? locale?.jumpNext ?? (showLessItems ? context?.next_3 : context?.next_5)
        ?? base.jumpNext,
      pageSize: locale?.page_size ?? locale?.pageSize ?? context?.page_size ?? base.pageSize,
      itemsPerPage: locale?.items_per_page ?? locale?.itemsPerPage
        ?? context?.items_per_page ?? base.itemsPerPage,
      jumpTo: locale?.jump_to ?? locale?.jumpTo ?? context?.jump_to ?? base.jumpTo,
      jumpToConfirm: locale?.jump_to_confirm ?? locale?.jumpToConfirm
        ?? context?.jump_to_confirm ?? base.jumpToConfirm,
      suffix: locale?.page ?? locale?.pageSuffix ?? context?.pageSuffix ?? ''
    };
  });
  let showChanger = $derived(showSizeChanger ?? config.pagination?.showSizeChanger
    ?? pagination.total > (totalBoundaryShowSizeChanger
      ?? config.pagination?.totalBoundaryShowSizeChanger ?? 50));
  let selectConfig: PaginationSizeChangerProps = $derived(
    typeof showChanger === 'object' ? showChanger : {}
  );
  let labeledPageSize = $derived({ value: pagination.pageSize });
  let selectPageSize = $derived(selectConfig.labelInValue ? labeledPageSize : pagination.pageSize);
  let sizeSelectProps: SizeChangerSelectProps = $derived.by(() => {
    // Select snapshots onChange before updating the bound size and calling onValueChange.
    const props = selectConfig;
    const {
      onChange: notifySizeSelection, onSelect, onDeselect,
      onValueChange: _onValueChange, ...selectProps
    } = props;
    const { onActive } = props;

    /** Gives the owner a numeric size with the original Select option data. */
    function reportSizeChange(
      value: SizeSelection | undefined, option?: PaginationSizeChangerOption
    ) {
      const key = readSizeKey(value);
      const size = readSizeOption(key);
      if (size !== undefined) {
        notifySizeSelection?.call(props, size, option);
      }
    }

    /** The delegated callbacks retain the original option and receive the numeric size. */
    function forwardSelection(callback: NonNullable<PaginationSizeChangerProps['onSelect']>) {
      return function report(value: SizeSelection, option: PaginationSizeChangerOption) {
        const key = readSizeKey(value);
        const size = readSizeOption(key);
        if (size !== undefined) {
          callback(size, option);
        }
      };
    }

    /** An active option that carries no usable size has no numeric counterpart. */
    function reportActive(value: number | string | null) {
      onActive?.(readSizeOption(value) ?? null);
    }

    return {
      ...selectProps,
      onChange: reportSizeChange,
      ...(onSelect || Object.hasOwn(props, 'onSelect')
        ? { onSelect: onSelect && forwardSelection(onSelect) } : {}),
      ...(onDeselect || Object.hasOwn(props, 'onDeselect')
        ? { onDeselect: onDeselect && forwardSelection(onDeselect) } : {}),
      ...(onActive && { onActive: reportActive })
    };
  });
  let sizeDisabled = $derived(selectConfig.disabled ?? blocked);
  let sizeOptions = $derived(getPageSizeOptions(pageSizeOptions.map(Number), pagination.pageSize)
    .map(value => ({ value, label: `${value} ${strings.itemsPerPage}` })));
  let sizeRenderer = $derived(components?.sizeChanger);
  let sizeInfo: PaginationSizeChangerInfo = $derived({
    value: pagination.pageSize,
    disabled: blocked,
    class: `${prefixCls}-options-size-changer`,
    prefixCls: selectPrefixCls ?? 'ant-select',
    options: sizeOptions,
    onChange: value => chooseSize(value, true, blocked)
  });
  let semanticProps = $derived({
    ...rawProps,
    current: currentState.value,
    pageSize: pageSizeState.value,
    size: size ?? config.explicitComponentSize
  });
  let contextClasses = $derived(resolve(config.pagination?.classNames));
  let localClasses = $derived(resolve(classNames));
  let contextStyles = $derived(resolve(config.pagination?.styles));
  let localStyles = $derived(resolve(styles));
  let rootClasses = $derived([
    componentTheme.className, config.pagination?.class, rootClassName,
    contextClasses.root, localClasses.root
  ]);
  let rootStyle = $derived(inlineStyleText(
    componentTheme.style,
    contextStyles.root,
    config.pagination?.style,
    localStyles.root,
    style
  ) || undefined);
  let itemClass = $derived(join([contextClasses.item, localClasses.item], ' '));
  let itemStyle = $derived(inlineStyleText(contextStyles.item, localStyles.item) || undefined);
  let simpleText = $state<string | number>(untrack(() => pagination.current));
  let quickText = $state('');
  let goButton = $derived(
    typeof showQuickJumper === 'object' ? showQuickJumper.goButton : undefined
  );
  let quickGo = $derived(Boolean(showQuickJumper)
    && pagination.total > pagination.pageSize);
  let count = $derived(Math.ceil(pagination.total / pagination.pageSize));
  let jumpStep = $derived(showLessItems ? 3 : 5);
  const jumpActions = {
    'jump-prev': (event: MouseEvent) => followJump('jump-prev', event),
    'jump-next': (event: MouseEvent) => followJump('jump-next', event)
  };
  let jumps = $derived({
    'jump-prev': {
      page: Math.max(1, pagination.current - jumpStep),
      label: strings.jumpPrevious,
      icon: jumpPrevIcon
    },
    'jump-next': {
      page: Math.min(count, pagination.current + jumpStep),
      label: strings.jumpNext,
      icon: jumpNextIcon
    }
  });
  let view = $derived.by(() => {
    const totalContent = typeof showTotal === 'object'
      ? showTotal?.render(pagination.total, pagination.range) : undefined;
    if (hideOnSinglePage && pagination.total <= pagination.pageSize) {
      return undefined;
    }

    // A suppressed jump makes room for one more number in the page window.
    const jumpContent = resolveJumpContent();
    const jumpers = Boolean(showPrevNextJumpers) && (jumpContent ? {
      'jump-prev': Boolean(jumpContent['jump-prev']),
      'jump-next': Boolean(jumpContent['jump-next'])
    } : true);
    const items = simple ? [] : getPaginationItems(pagination, showLessItems, jumpers);
    return { totalContent, jumpContent, items };
  });
  let rtl = $derived(config.direction === 'rtl');
  let forwarded = $derived(Object.fromEntries(Object.entries(attributes)
    .filter(([name]) => name.startsWith('aria-') || name.startsWith('data-'))));

  onDestroy(() => { alive = false; });

  $effect(() => {
    if (responsive) {
      return breakpoint.connect(window, mediaQueries);
    }
  });

  $effect(() => {
    simpleText = displayedCurrent;
  });

  // The upstream Options component owns this draft even while its input is hidden.
  // Only hiding the entire pager unmounts Options.
  $effect(() => {
    if (!view) quickText = '';
  });

  $effect(() => {
    if (simpleElement) simpleElement.defaultValue = String(simpleText);
    if (quickElement) quickElement.defaultValue = quickText;
  });

  function join(values: (string | undefined)[], separator: string) {
    return values.filter(Boolean).join(separator) || undefined;
  }

  /** Uses the same normalized owner props for class and style callbacks. */
  function resolve<Value>(value: PaginationSemantic<Value> | undefined) {
    return (typeof value === 'function' ? value({ props: semanticProps }) : value) ?? {};
  }

  function resolveJumpContent() {
    const renderer = itemRender;
    if (!renderer || typeof renderer === 'function'
      || !hasPaginationOverflow(pagination.pageCount, showLessItems)) {
      return undefined;
    }

    // Both results must be known before deciding which jump slots fit.
    const renderJump = (type: PaginationJump, original: Snippet) => {
      const { page, label } = jumps[type];
      return renderer.render(page, type, original, {
        disabled: blocked, active: false, label, title: undefined, onClick: jumpActions[type]
      });
    };

    return {
      'jump-prev': renderJump('jump-prev', originalPreviousJump),
      'jump-next': renderJump('jump-next', originalNextJump)
    };
  }

  function followJump(type: PaginationJump, event: MouseEvent) {
    if (blocked) {
      event.preventDefault();
      return;
    }

    void changePage(jumps[type].page, event);
  }

  async function changePage(requested: number, event?: MouseEvent) {
    if (blocked || !Number.isInteger(requested) || requested === pagination.current
      || pagination.total <= 0) {
      return;
    }

    const next = getPaginationState(pagination.total, requested, pagination.pageSize).current;
    const size = pagination.pageSize;
    const notifyChange = onChange;
    const view = navigation?.ownerDocument.defaultView;
    const button = view && event?.currentTarget instanceof view.HTMLElement
      ? event.currentTarget : undefined;
    simpleText = next;
    currentState.set(next);
    notifyChange?.(next, size);
    await tick();

    if (button && (!button.isConnected || button.matches(':disabled'))) {
      navigation?.querySelector<HTMLElement>('[aria-current="page"]')?.focus();
    }
  }

  function chooseSize(value: number, allowSame = false, disabled = sizeDisabled) {
    if (disabled || !allowSame && value === pagination.pageSize) {
      return;
    }

    const previous = pagination.current;
    const next = getPaginationState(pagination.total, previous, value);
    // Function bindings and the size callback can replace props during this action.
    const notifySize = onShowSizeChange;
    const notifyChange = onChange;
    simpleText = next.current;
    pageSizeState.set(next.pageSize);
    currentState.set(next.current);
    notifySize?.(previous, next.pageSize);
    notifyChange?.(next.current, next.pageSize);
  }

  /** A labeled Select value wraps the same option key used by the plain selector. */
  function readSizeKey(value: SizeSelection | undefined) {
    return typeof value === 'object' && value !== null ? value.value : value;
  }

  /** fieldNames can map the size to a string in a custom option record. */
  function readSizeOption(value: unknown) {
    if (typeof value === 'number') return value;
    if (typeof value !== 'string' || value.trim() === '') return undefined;

    const size = Number(value);
    return Number.isFinite(size) ? size : undefined;
  }

  function chooseSelectSize(value: SizeSelection | undefined) {
    const key = readSizeKey(value);
    const size = readSizeOption(key);
    if (size === undefined) {
      return;
    }

    const props = selectConfig;
    const notifyValue = props.onValueChange;
    // Select treats a string key as distinct from the numeric bound value, even on repetition.
    chooseSize(size, typeof key === 'string');
    notifyValue?.call(props, size);
  }

  function readSimple(input: HTMLInputElement): string | number {
    const value = input.value;
    if (value === '') {
      return '';
    }
    if (Number.isNaN(Number(value))) {
      return simpleText;
    }
    return Number(value) >= count ? count : Number(value);
  }

  function handleSimpleInput(event: Event & { currentTarget: HTMLInputElement; }) {
    simpleText = readSimple(event.currentTarget);
    event.currentTarget.value = String(simpleText);
  }

  function handleSimpleKey(event: KeyboardEvent & { currentTarget: HTMLInputElement; }) {
    // A smaller range can invalidate a draft even when the key leaves the current page unchanged.
    simpleText = readSimple(event.currentTarget);
    const value = Number(simpleText);

    if (event.key === 'Enter') {
      void changePage(value);
    }
    else if (event.key === 'ArrowUp') {
      void changePage(value - 1);
    }
    else if (event.key === 'ArrowDown') void changePage(value + 1);
  }

  function quickJump() {
    if (!quickText) {
      return;
    }

    const value = Number(quickText);
    quickText = '';
    void changePage(value);
  }

  function handleQuickBlur(event: FocusEvent & { currentTarget: HTMLInputElement; }) {
    if (goButton || !quickText) {
      return;
    }

    const value = Number(quickText);
    quickText = '';
    const target = event.relatedTarget;
    const view = event.currentTarget.ownerDocument.defaultView;
    if (view && target instanceof view.Element) {
      const prefix = view.CSS.escape(prefixCls);
      const control = target.closest(
        `.${prefix}-item, .${prefix}-prev, .${prefix}-next, .${prefix}-jump-prev, .${prefix}-jump-next`
      );
      if (control) {
        return;
      }
    }

    void changePage(value);
  }
</script>

<style>
  /* Transfer keeps all pager controls on one line, even in a narrow section. */
  :global(:where(nav)) > [data-ant-pagination] {
    flex-wrap: wrap;
    row-gap: var(--ant-margin-xs);
  }
  [data-ant-pagination] [data-ant-pagination-options] {
    display: inline-flex;
    align-items: center;
  }
  [data-ant-pagination] [data-ant-pagination-options] :global(.container) { min-width: 90px; }
  /* Source themes size the built-in changer from its current label and authored width. */
  [data-ant-pagination-source-theme] [data-ant-pagination-options] :global(.pagination-size-control) {
    min-width: 0;
  }
  .quick-button {
    cursor: pointer;
    font: inherit;
  }
  input:focus-visible, .quick-button:focus-visible {
    outline: var(--ant-line-width-focus) solid var(--ant-color-primary-border);
    outline-offset: 1px;
  }
  [data-ant-pagination-source-theme] :global([data-ant-pagination-item] .page-button) {
    padding-inline: calc(var(--ant-margin-xxs) * 1.5);
    color: var(--ant-color-text);
  }
  [data-ant-pagination] :global([data-ant-pagination-active] .page-button) { color: var(--ant-pagination-item-active-color); }
  [data-ant-pagination] :global([data-ant-pagination-active]:hover .page-button) { color: var(--ant-pagination-item-active-color-hover); }
  /* The upstream button keeps normal even when item height is unset. */
  [data-ant-pagination-source-theme] :global([data-ant-pagination-prev] button), [data-ant-pagination-source-theme] :global([data-ant-pagination-next] button) { line-height: normal; }
  [data-ant-pagination][data-ant-pagination-disabled] :global([data-ant-pagination-item] .page-button) { color: var(--ant-color-text-disabled); }
  [data-ant-pagination-source-theme][data-ant-pagination-disabled] :global([data-ant-pagination-item] .page-button) {
    background-color: transparent;
    border: none;
    cursor: not-allowed;
  }
  [data-ant-pagination][data-ant-pagination-disabled] :global([data-ant-pagination-active] .page-button) { color: var(--ant-pagination-item-active-color-disabled); }
  /* Rules from Ant Design 6.6.8 pagination/style/bordered.ts, absent from dist/antd.css. */
  [data-ant-pagination-source-theme][data-ant-pagination-bordered] :global([data-ant-pagination-prev]:hover button), [data-ant-pagination-source-theme][data-ant-pagination-bordered] :global([data-ant-pagination-next]:hover button) {
    border-color: var(--ant-color-primary-hover);
    background-color: var(--ant-pagination-item-bg);
  }
  [data-ant-pagination-source-theme][data-ant-pagination-bordered] :global([data-ant-pagination-prev] :is([data-ant-pagination-link], .ant-pagination-item-link)), [data-ant-pagination-source-theme][data-ant-pagination-bordered] :global([data-ant-pagination-next] :is([data-ant-pagination-link], .ant-pagination-item-link)) {
    background-color: var(--ant-pagination-item-link-bg);
    border-color: var(--ant-color-border);
  }
  [data-ant-pagination-source-theme][data-ant-pagination-bordered] :global([data-ant-pagination-prev]:hover :is([data-ant-pagination-link], .ant-pagination-item-link)), [data-ant-pagination-source-theme][data-ant-pagination-bordered] :global([data-ant-pagination-next]:hover :is([data-ant-pagination-link], .ant-pagination-item-link)) {
    border-color: var(--ant-color-primary);
    background-color: var(--ant-pagination-item-bg);
    color: var(--ant-color-primary);
  }
  [data-ant-pagination-source-theme][data-ant-pagination-bordered] :global([data-ant-pagination-prev][data-ant-pagination-disabled] :is([data-ant-pagination-link], .ant-pagination-item-link)), [data-ant-pagination-source-theme][data-ant-pagination-bordered] :global([data-ant-pagination-next][data-ant-pagination-disabled] :is([data-ant-pagination-link], .ant-pagination-item-link)) {
    border-color: var(--ant-color-border);
    color: var(--ant-color-text-disabled);
  }
  [data-ant-pagination-source-theme][data-ant-pagination-bordered] :global([data-ant-pagination-item]) {
    background-color: var(--ant-pagination-item-bg);
    border: var(--ant-line-width) var(--ant-line-type) var(--ant-color-border);
  }
  [data-ant-pagination-source-theme][data-ant-pagination-bordered] :global([data-ant-pagination-item]:hover:not([data-ant-pagination-active])) {
    border-color: var(--ant-color-primary);
    background-color: var(--ant-pagination-item-bg);
  }
  [data-ant-pagination-source-theme][data-ant-pagination-bordered] :global([data-ant-pagination-item]:hover:not([data-ant-pagination-active]) > a), [data-ant-pagination-source-theme][data-ant-pagination-bordered] :global([data-ant-pagination-item]:hover:not([data-ant-pagination-active]) .page-button) { color: var(--ant-color-primary); }
  [data-ant-pagination-source-theme][data-ant-pagination-bordered] :global([data-ant-pagination-active]) { border-color: var(--ant-color-primary); }
  [data-ant-pagination-source-theme][data-ant-pagination-bordered][data-ant-pagination-disabled] :global([data-ant-pagination-item]), [data-ant-pagination-source-theme][data-ant-pagination-bordered][data-ant-pagination-disabled] :global(:is([data-ant-pagination-link], .ant-pagination-item-link)) {
    background-color: var(--ant-color-bg-container-disabled);
    border-color: var(--ant-color-border);
  }
  [data-ant-pagination-source-theme][data-ant-pagination-bordered][data-ant-pagination-disabled] :global([data-ant-pagination-item]:hover:not([data-ant-pagination-active])), [data-ant-pagination-source-theme][data-ant-pagination-bordered][data-ant-pagination-disabled] :global(:is([data-ant-pagination-link], .ant-pagination-item-link):hover:not([data-ant-pagination-active])) {
    background-color: var(--ant-color-bg-container-disabled);
    border-color: var(--ant-color-border);
  }
  [data-ant-pagination-source-theme][data-ant-pagination-bordered][data-ant-pagination-disabled] :global([data-ant-pagination-item]:hover:not([data-ant-pagination-active]) > a), [data-ant-pagination-source-theme][data-ant-pagination-bordered][data-ant-pagination-disabled] :global([data-ant-pagination-item]:hover:not([data-ant-pagination-active]) .page-button) { color: var(--ant-color-text-disabled); }
  [data-ant-pagination-source-theme][data-ant-pagination-bordered][data-ant-pagination-disabled] :global([data-ant-pagination-active]) { background-color: var(--ant-pagination-item-active-bg-disabled); }
  [data-ant-pagination-source-theme][data-ant-pagination-bordered][data-ant-pagination-disabled] :global([data-ant-pagination-prev]:hover button), [data-ant-pagination-source-theme][data-ant-pagination-bordered][data-ant-pagination-disabled] :global([data-ant-pagination-next]:hover button) {
    background-color: var(--ant-color-bg-container-disabled);
    border-color: var(--ant-color-border);
    color: var(--ant-color-text-disabled);
  }
  @media (max-width: 576px) { [data-ant-pagination] [data-ant-pagination-quick], [data-ant-pagination] .quick-options-only { display: none; } }
  @media (prefers-reduced-motion: reduce) { input, [data-ant-pagination] :global([data-ant-pagination-item]), [data-ant-pagination] :global(:is([data-ant-pagination-link], .ant-pagination-item-link)) { transition: none; } }
</style>

{#snippet content(node: PaginationContent | undefined)}
  {#if typeof node === 'function'}{@render node()}
  {:else if Array.isArray(node)}<RenderContent value={node} />
  {:else if typeof node !== 'boolean'}{node}{/if}
{/snippet}

{#snippet confirm(simpleMode: boolean)}
  <button type="button" disabled={blocked}
    class={['quick-button', !simpleMode && goButton === true
      && `${prefixCls}-options-quick-jumper-button`]}
    onclick={() => {
      if (simpleMode) void changePage(Number(simpleText));
      quickJump();
    }}>
    {#if goButton === true}{strings.jumpToConfirm}{:else}{@render content(goButton)}{/if}
  </button>
{/snippet}

{#snippet jumpControl(type: PaginationJump, frame?: Snippet<[Snippet]>,
  renderer?: PaginationProps['itemRender'])}
  {@const { page, label, icon } = jumps[type]}
  <PaginationControl {page} {type} disabled={blocked} {label} prefix={prefixCls} {rtl} {icon}
    itemRender={renderer} {frame} onClick={jumpActions[type]} />
{/snippet}

{#snippet originalPreviousJump()}{@render jumpControl('jump-prev')}{/snippet}
{#snippet originalNextJump()}{@render jumpControl('jump-next')}{/snippet}

{#if view}
  {#snippet pageList()}
    <ul bind:this={navigation} aria-label={embedded ? strings.label : undefined}
      data-ant-pagination data-ant-pagination-prefix={prefixCls}
      data-ant-pagination-root-prefix={rootPrefix}
      data-ant-pagination-source-theme={componentTheme.className ? true : undefined}
      data-ant-pagination-disabled={blocked || undefined}
      data-ant-pagination-bordered={designToken.enabled && designToken.state.token.wireframe || undefined}
      class={[prefixCls, 'ant-pagination-css-var', `${prefixCls}-${resolvedSize}`,
        componentTheme.className && 'ant-pagination-source-theme',
        designToken.enabled && designToken.state.token.wireframe && `${prefixCls}-bordered`,
        mini && `${prefixCls}-mini`, align && `${prefixCls}-${align}`,
        simple && `${prefixCls}-simple`, blocked && `${prefixCls}-disabled`,
        rtl && `${prefixCls}-rtl`, variantContext.variant !== 'outlined'
          && `${prefixCls}-${variantContext.variant}`, className, embedded && rootClasses]}
      style={embedded ? rootStyle : componentTheme.inheritedStyle}>
      {#if showTotal}<li class={`${prefixCls}-total-text`}>
        {#if typeof showTotal === 'function'}{@render showTotal(pagination.total, pagination.range)}
        {:else}<RenderContent value={view.totalContent} />{/if}
      </li>{/if}
      {#snippet previousItem(body: Snippet)}
        <li data-ant-pagination-prev data-ant-pagination-disabled={blocked || pagination.current <= 1 || undefined} class={[`${prefixCls}-prev`, itemClass, (blocked || pagination.current <= 1)
            && `${prefixCls}-disabled`]} style={itemStyle}
          title={showTitle ? strings.previous : undefined}>
          {@render body()}
        </li>
      {/snippet}
      <PaginationControl page={Math.max(0, pagination.current - 1)} type="prev"
        disabled={blocked || pagination.current <= 1} label={strings.previous}
        prefix={prefixCls} {rtl} icon={prevIcon} {itemRender} frame={previousItem}
        onClick={event => changePage(pagination.current - 1, event)} />
      {#if simple}
        <li class={[`${prefixCls}-simple-pager`, itemClass]} style={itemStyle}
          title={showTitle ? `${pagination.current}/${count}` : undefined}>
          {#if typeof simple === 'object' && simple.readOnly}{simpleText}
          {:else}<input bind:this={simpleElement} type="text" size="3" value={simpleText}
            aria-label={embedded ? strings.page : strings.jumpTo}
            disabled={blocked} oninput={handleSimpleInput}
            onkeyup={handleSimpleKey}
            onblur={event => changePage(Number(readSimple(event.currentTarget)))}
            onkeydown={event => {
              if (event.key === 'ArrowUp' || event.key === 'ArrowDown') event.preventDefault();
            }} />{/if}<span class={`${prefixCls}-slash`}>/</span>{count}
        </li>
      {:else}
        {@const { items, jumpContent } = view}
        {#each items as item, index (item)}
          {#if typeof item === 'number'}
            {#snippet pageItem(body: Snippet)}
              <li data-ant-pagination-item data-ant-pagination-active={pagination.total > 0 && item === pagination.current || undefined} class={[`${prefixCls}-item`, `${prefixCls}-item-${item}`, itemClass,
                  pagination.total > 0 && item === pagination.current && `${prefixCls}-item-active`,
                  pagination.total === 0 && `${prefixCls}-item-disabled`,
                  items[index - 1] === 'jump-prev' && `${prefixCls}-item-after-jump-prev`,
                  items[index + 1] === 'jump-next' && `${prefixCls}-item-before-jump-next`]}
                style={itemStyle} title={showTitle ? String(item) : undefined}>
                {@render body()}
              </li>
            {/snippet}
            <PaginationControl page={item} type="page" label={`${strings.page} ${item}`}
              title={showTitle ? String(item) : undefined}
              active={pagination.total > 0 && item === pagination.current}
              disabled={blocked || pagination.total === 0} prefix={prefixCls} {rtl} {itemRender}
              frame={pageItem} onClick={event => changePage(item, event)} />
          {:else}
            {@const { label, icon } = jumps[item]}
            {#snippet jumpItem(body: Snippet)}
              <li class={[`${prefixCls}-${item}`,
                  (icon === undefined || Boolean(icon))
                    && `${prefixCls}-${item}-custom-icon`]}
                title={showTitle ? label : undefined}>
                {@render body()}
              </li>
            {/snippet}
            {#if jumpContent}
              {#snippet producedJump()}<RenderContent value={jumpContent[item]} />{/snippet}
              {@render jumpItem(producedJump)}
            {:else}
              {@render jumpControl(item, jumpItem, itemRender)}
            {/if}
          {/if}
        {/each}
      {/if}
      {#snippet nextItem(body: Snippet)}
        <li data-ant-pagination-next data-ant-pagination-disabled={blocked || pagination.current >= count || undefined} class={[`${prefixCls}-next`, itemClass, (blocked || pagination.current >= count)
            && `${prefixCls}-disabled`]} style={itemStyle}
          title={showTitle ? strings.next : undefined}>
          {@render body()}
        </li>
      {/snippet}
      <PaginationControl page={Math.min(count, pagination.current + 1)} type="next"
        disabled={blocked || pagination.current >= count} label={strings.next}
        prefix={prefixCls} {rtl} icon={nextIcon} {itemRender} frame={nextItem}
        onClick={event => changePage(pagination.current + 1, event)} />
      {#if showChanger || quickGo}
        <li data-ant-pagination-options class={[`${prefixCls}-options`, !showChanger && 'quick-options-only']}>
          {#if showChanger}
            {#if typeof sizeRenderer === 'function'}{@render sizeRenderer(sizeInfo)}
            {:else if sizeRenderer}<RenderContent value={sizeRenderer.render(sizeInfo)} />
            {:else}<SizeChangerSelect
              showSearch
              title={showTitle ? undefined : null}
              popupMatchSelectWidth={false}
              getPopupContainer={trigger => trigger.parentElement ?? trigger.ownerDocument.body}
              {...sizeSelectProps} options={selectConfig.options ?? sizeOptions}
              size={resolvedSize}
              disabled={sizeDisabled} aria-label={selectConfig['aria-label'] ?? strings.pageSize}
              class={[
                `${prefixCls}-options-size-changer`,
                `${prefixCls}-options-size-changer-select`,
                'pagination-size-control',
                selectConfig.class
              ].filter(Boolean).join(' ')}
              bind:value={() => selectPageSize, () => {}}
              onValueChange={chooseSelectSize}
            />{/if}
          {/if}
          {#if quickGo}<div data-ant-pagination-quick class={`${prefixCls}-options-quick-jumper`}>
            {strings.jumpTo}<input bind:this={quickElement} type="text" value={quickText}
              disabled={blocked} aria-label={locale?.page || strings.page}
              oninput={event => {
                if (/^\d*$/.test(event.currentTarget.value)) quickText = event.currentTarget.value;
                else event.currentTarget.value = quickText;
              }} onkeyup={event => {
                if (event.key === 'Enter') quickJump();
              }}
              onblur={handleQuickBlur} />
            {strings.suffix}{#if goButton}
              {#if simple}
                <!-- Upstream uses a nested li here. A span keeps the list markup valid. -->
                <span class={`${prefixCls}-simple-pager`}
                  title={showTitle ? `${strings.jumpTo}${pagination.current}/${count}` : undefined}>
                  {@render confirm(true)}
                </span>
              {:else}{@render confirm(false)}{/if}
            {/if}
          </div>{/if}
        </li>
      {/if}
    </ul>
  {/snippet}
  <!-- Keep the head-only style immediately adjacent to the root to avoid a leading text node. -->
  {#if prefixCss}
    <ThemeScopeStyle css={prefixCss} scope={`pagination-prefix:${prefixCls}:${rootPrefix}`} />
  {/if}{#if embedded}
    {@render pageList()}
  {:else}
    <nav {...forwarded} {id} {role} aria-label={ariaLabel ?? strings.label}
      aria-labelledby={ariaLabelledby} aria-describedby={ariaDescribedby} dir={config.direction}
      class={rootClasses} style={rootStyle}>
      {@render pageList()}
    </nav>
  {/if}
{/if}
