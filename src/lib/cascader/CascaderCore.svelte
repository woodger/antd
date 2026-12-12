<script lang="ts" generics="
  OptionType extends CascaderOptionData = CascaderOption,
  Multiple extends boolean = false,
  ValueField extends string = string,
  EditorElement extends HTMLElement = HTMLInputElement
">
  import '../style/base.css';
  import '../select/select.css';
  import '../vendor/tree-select-popup-motion.css';
  import './cascader.css';
  // Manages selected paths, search, and expanded Cascader columns. The popup and panel share one
  // option index.
  import { onDestroy, tick, untrack } from 'svelte';
  import { on } from 'svelte/events';
  import type { Snippet } from 'svelte';
  import type { RenderEmptyContent } from '../types';
  import type {
    CascaderInternalPath,
    CascaderContent,
    CascaderOmittedTag,
    CascaderOmittedValue,
    CascaderOption,
    CascaderOptionData,
    CascaderPathSegment,
    CascaderProps,
    CascaderSearchConfig,
    CascaderSemanticInfo,
    CascaderSlots,
    CascaderStyleSlots
  } from './cascader.types';
  import {
    cascaderActiveRow,
    cascaderChecks,
    cascaderClearIcon,
    cascaderColumns,
    cascaderDisplay,
    cascaderFields,
    cascaderIndex,
    cascaderLeaf,
    cascaderPathKey,
    cascaderPathOptions,
    cascaderRawValues,
    cascaderCheckedPaths,
    mergeCascaderSlots,
    mergeCascaderStyles,
    navigateCascader,
    searchCascader,
    toggleCascader,
    type CascaderRow
  } from './cascader.engine';
  import { connectCascaderTags, measureCascaderInput } from './cascader.dom';
  import { useConfig } from '../config-provider/config-context';
  import { useRuntimeStyles, useToken } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { getSelectPrefixCss } from '../select/select-prefix.engine';
  import { defaultIconPrefix } from '../icon/icon-prefix.engine';
  import { getCascaderPrefixCss } from './cascader-prefix.engine';
  import { useVariant } from '../config-provider/variant.svelte';
  import { useForm, useFormField } from '../form/form-context';
  import { useFormItemStatusContext } from '../form/form-item-status';
  import { useFormFeedback } from '../form/form-feedback-context';
  import FormFeedbackIcon from '../form/FormFeedbackIcon.svelte';
  import SelectLabelBinding, { type SelectLabelBindingProps } from '../select/SelectLabelBinding.svelte';
  import SelectPopupContent from '../select/SelectPopupContent.svelte';
  import { resolveSelectPopupOverride } from '../select/select-popup-render.engine';
  import { useCompact } from '../space/space-compact-context';
  import { compactClasses } from '../space/space-compact.engine';
  import { getSelectTagText } from '../select/select-tag-text.engine';
  import {
    getSelectTagPlaceholderTitle, isSelectTagPlaceholderProducer, resolveSelectTagView
  } from '../select/select-tag-render.engine';
  import { getVisibleTags } from '../select/select-tag-overflow.engine';
  import { isSelectCountReached } from '../select/select.engine';
  import {
    captureSelectEditorPaste, readSelectEditorText,
    splitSelectTokens, type SelectEditorPaste
  } from '../select/select-token.engine';
  import {
    resolveSelectSuffix, resolveSelectSuffixOverride, resolveSelectTagRemoveIcon,
    selectRemoveFallbackClass
  } from '../select/select-icons.engine';
  import SelectComponent from '../select/SelectComponent.svelte';
  import type { SelectInputRegistration } from '../select/select-components.types';
  import {
    createSelectEditorAutofocus, selectEditorAutofocus, selectEditorAutofocusAttributes
  } from '../select/select-editor-focus.dom';
  import { connectSelectMouseBoundary } from '../select/select-mouse-boundary.dom';
  import { connectSelectPopupPress, hasSelectOwnedFocus } from '../select/select-popup-boundary.dom';
  import {
    blurSelectComponent, focusSelectComponent, mergeSelectComponentAttributes,
    selectComponentInputElement
  } from '../select/select-components.engine';
  import {
    createSelectComponentInputStyle, type SelectComponentInputLifetime
  } from '../select/select-component-input-style.dom';
  import {
    clearSelectComponentHydration, selectComponentHydrationAttributes, takeSelectComponentHydration
  } from '../select/select-components-hydration.dom';
  import { resolveSelectStyleFrame } from '../select/select-style.engine';
  import { hasSelectDisplayContent } from '../select/select-semantic.engine';
  import { connectPopup, getPopupActiveElement, isNativeOutsidePress, isPopupFocusWithin }
    from '../popup/popup.dom';
  import { handlePopupClick } from '../popup/popup-ownership.dom';
  import { createPopupContainer } from '../popup/popup-container.model.svelte.js';
  import { selectPopupMotionName, selectPopupMotionCss } from '../popup/select-popup-motion.engine';
  import { createPopupCssMotion } from '../popup/popup-css-motion.model.svelte';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useZIndex } from '../popup/z-index-context.svelte';
  import { createTreeSelectAlign, type TreeSelectAlignSnapshot } from '../tree-select/tree-select-align.dom';
  import { createOverlayStyle } from '../popup/overlay-style.model.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { serializeInlineStyleLayers } from '../style/inline-style.engine';
  import CascaderColumns from './CascaderColumns.svelte';
  import RenderContent from '../RenderContent.svelte';
  import RenderEmpty from '../empty/RenderEmpty.svelte';
  import Empty from '../empty/Empty.svelte';
  import Icon from '../icon/Icon.svelte';
  import NoCompactStyle from '../space/NoCompactStyle.svelte';

  let {
    panel = false,
    prefixCls,
    semanticProps,
    options = [],
    value,
    defaultValue,
    multiple,
    onChange,
    fieldNames,
    changeOnSelect = false,
    showCheckedStrategy = 'SHOW_PARENT',
    expandTrigger = 'click',
    loadData,
    expandIcon,
    loadingIcon,
    optionRender,
    notFoundContent,
    disabled,
    direction,
    showSearch = false,
    tokenSeparators,
    displayRender,
    open,
    defaultOpen = false,
    onOpenChange,
    allowClear = true,
    onClear,
    placeholder,
    prefix,
    suffix,
    suffixIcon,
    removeIcon,
    loading,
    size,
    status,
    variant,
    classNames,
    styles,
    popupStyle: _popupStyle,
    popupMatchSelectWidth = false,
    animation,
    transitionName,
    choiceTransitionName: _choiceTransitionName,
    placement,
    popupAlign,
    builtinPlacements,
    popupRender,
    tagRender,
    maxCount,
    maxTagCount,
    maxTagTextLength,
    maxTagPlaceholder,
    children,
    components,
    autoFocus = false,
    showAction = [],
    onInputKeyDown,
    onFocus,
    onBlur,
    onKeyDown,
    onKeyUp,
    onMouseDown,
    onClick,
    onMouseEnter,
    onMouseLeave,
    tabIndex,
    maxLength: _maxLength,
    showScrollBar: _showScrollBar,
    id,
    class: className,
    rootClassName,
    style,
    nativeElement = $bindable(),
    inputElement = $bindable(),
    onkeydown,
    onkeyup,
    onfocus,
    onblur,
    onPopupScroll,
    getPopupContainer,
    onclick,
    onmousedown,
    onfocusin,
    onfocusout,
    ...attributes
  }: CascaderProps<OptionType, Multiple, ValueField, EditorElement> & {
    panel?: boolean;
    semanticProps?: CascaderProps<OptionType, Multiple, ValueField, EditorElement>;
  } = $props();
  const config = useConfig();
  const tokens = useToken();
  let selectPrefix = $derived(config.getPrefixCls('select', prefixCls));
  let cascaderPrefix = $derived(config.getPrefixCls('cascader', prefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  let customIconPrefix = $derived(config.iconPrefixCls === defaultIconPrefix
    ? undefined : config.iconPrefixCls);
  let privateNamespace = $derived(rootPrefix.replaceAll('.', ''));
  const runtimeStyles = useRuntimeStyles();
  let selectPrefixCss = $derived(
    runtimeStyles && !panel && getSelectPrefixCss(selectPrefix, rootPrefix, customIconPrefix)
  );
  let cascaderPrefixCss = $derived(
    runtimeStyles && getCascaderPrefixCss(cascaderPrefix, selectPrefix, rootPrefix)
  );
  const popupMotionName = $derived(
    selectPopupMotionName(animation, transitionName, selectPrefix, rootPrefix)
  );
  const popupMotionCss = $derived(
    runtimeStyles && !panel && selectPopupMotionCss(selectPrefix, rootPrefix)
  );
  const variantContext = useVariant('cascader', () => ({ variant }));
  const controlRef = {
    get nativeElement() {
      return nativeElement;
    },
    focus, blur
  };
  const field = useFormField(() => controlRef);
  const itemStatus = useFormItemStatusContext();
  const feedback = useFormFeedback();
  const form = useForm();
  const compact = useCompact();
  const selectTheme = useComponentTheme('Select');
  const cascaderTheme = useComponentTheme('Cascader');
  const layer = useZIndex('popup');
  const componentStyle = $derived(
    [!panel && selectTheme.style, cascaderTheme.style].filter(Boolean).join(';') || undefined
  );
  const generated = $props.id();
  let fields = $derived(cascaderFields(fieldNames));
  let index = $derived(cascaderIndex(options, fields));
  let isMultiple = $derived(Boolean(multiple));
  let internalValue = $state.raw<CascaderInternalPath[]>(untrack(() => cascaderRawValues(defaultValue)));
  let paths = $derived(value === undefined ? internalValue : cascaderRawValues(value));
  let checks = $derived(cascaderChecks(paths, isMultiple, options, fields, index));
  let displayPaths = $derived([
    ...checks.missing,
    ...cascaderCheckedPaths(checks.checked, showCheckedStrategy, index)
  ]);
  let searchLimitReached = $derived(
    !panel && isMultiple && isSelectCountReached(displayPaths.length, maxCount)
  );
  let selection = $derived(cascaderDisplay(displayPaths, options, fields, isMultiple));
  type DisplayItem = typeof selection[number] & { renderedLabel?: RenderEmptyContent; };
  // Resolve each produced label once for display, titles, and overflow.
  let display = $derived.by<DisplayItem[]>(() => {
    const renderer = displayRender;
    if (!renderer || typeof renderer === 'function') {
      return selection;
    }

    return selection.map(item => {
      const renderedLabel = renderer.render(item.labels, item.options);
      const text = typeof renderedLabel === 'string' || typeof renderedLabel === 'number'
        ? String(renderedLabel) : undefined;
      return { ...item, renderedLabel, text };
    });
  });
  let hasSelectedLabel = $derived.by(() => {
    const first = display[0];
    if (!isMultiple && first && 'renderedLabel' in first) {
      return hasSelectDisplayContent(first.renderedLabel);
    }

    return display.length > 0;
  });
  let context = $derived(config.cascader);
  let blocked = $derived(
    disabled ?? (panel ? config.componentDisabled
      : field?.disabled ?? form?.disabled ?? config.componentDisabled)
  );
  let resolvedDirection = $derived(direction || config.direction);
  let rtl = $derived(resolvedDirection === 'rtl');
  let resolvedSize = $derived(size ?? compact?.size
    ?? config.componentSize);
  let resolvedStatus = $derived(
    status || ('status' in itemStatus ? itemStatus.status : field?.status)
  );
  let resolvedVariant = $derived(variantContext.variant);
  type SemanticInfo = CascaderSemanticInfo<OptionType, Multiple, ValueField, EditorElement>;
  let semantic: SemanticInfo = $derived({
    props: {
      ...semanticProps,
      disabled: blocked,
      size: resolvedSize,
      variant: resolvedVariant,
      status: resolvedStatus
    }
  });
  /** Evaluates a class or style callback with the currently resolved field props. */
  function resolveSlots<Slots extends CascaderSlots<string> | CascaderStyleSlots>(
    value: Slots | ((info: SemanticInfo) => Slots | undefined) | undefined
  ) {
    return typeof value === 'function' ? value(semantic) : value;
  }
  let classes = $derived(mergeCascaderSlots([
    !panel ? resolveSlots(context?.classNames) : undefined, resolveSlots(classNames)
  ], ' '));
  let css = $derived(mergeCascaderStyles(
    !panel ? resolveSlots(context?.styles) : undefined,
    !panel ? context?.style : undefined,
    resolveSlots(styles),
    style
  ));
  let searchConfig: CascaderSearchConfig<OptionType> = $derived(
    { ...(typeof showSearch === 'object' ? showSearch : {}) }
  );
  let canSearch = $derived(!panel && Boolean(showSearch));
  let internalSearch = $state('');
  // A read-only editor hides the local query, but the menu still filters and navigates by it.
  let search = $derived(panel ? '' : searchConfig.searchValue ?? internalSearch);
  let internalOpen = $state(untrack(() => defaultOpen));
  let rawOpen = $derived(open ?? internalOpen);
  let inputValue = $derived(canSearch
    && (!isMultiple || rawOpen || searchConfig.autoClearSearchValue === false) ? search : '');
  const showsQuery = $derived(Boolean(inputValue));
  let hasSearchProducer = $derived(typeof searchConfig.render === 'object');
  let rows = $derived(searchCascader(
    search, options, fields, canSearch && searchConfig, changeOnSelect || isMultiple,
    hasSearchProducer ? cascaderPrefix : undefined
  ));
  let emptyOptions = $derived(!(search ? rows : options).length);
  let suppressed = $derived(notFoundContent !== undefined && !notFoundContent && emptyOptions);
  let visible = $derived.by(() => {
    // Source prepares produced search labels even before the menu mounts.
    if (hasSearchProducer) {
      void rows;
    }

    return panel || rawOpen && !blocked && !suppressed;
  });
  let popupVisible = $derived(!panel && visible);
  let mounted = $state(untrack(() => defaultOpen || open === true));
  let popupView = $derived({
    mounted,
    active: popupVisible,
    ...resolveSelectPopupOverride(popupRender, menus)
  });
  let shown = $state(false);
  let focused = $state(false);
  let suffixMounted = $state(false);
  let active = $state.raw<CascaderPathSegment[]>([]);
  let searchCursor = $state<string | null>(null);
  let searchKey = $derived(searchCursor ?? (typeof active[0] === 'string'
    ? cascaderPathKey([active[0]]) : null));
  // Keep authored labels mounted and override their display only while the query hides them.
  const hiddenDuringSearch = 'display:none!important';
  let loadingKeys = $state.raw<string[]>([]);
  let root = $state<HTMLDivElement>();
  let authoredSuffixElement = $state<HTMLDivElement>();
  let defaultEditor = $state<HTMLInputElement>();
  let registration = $state.raw<{ value: SelectInputRegistration<EditorElement> }>();
  let inputSlot = $derived(!panel && !children ? components?.input : undefined);
  let inputOwnProps = $derived(inputSlot && typeof inputSlot === 'object' ? inputSlot.props : undefined);
  let editor = $derived(inputSlot ? registeredEditor(registration?.value) : defaultEditor);
  let nativeAutofocus = $derived(autoFocus ? undefined : attributes.autofocus);
  let editorAutoFocus = $derived(selectEditorAutofocus(
    autoFocus, !autoFocus && Object.hasOwn(attributes, 'autofocus'), inputOwnProps
  ));
  const mountFocus = createSelectEditorAutofocus();
  let inputContext = $derived(inputSlot ? createInputContext() : undefined);
  const inputStyles = createSelectComponentInputStyle();
  const initializedEditors = new WeakSet<HTMLElement>();
  let measuredWidth = $state<number>();
  let inputLifetime = $derived<SelectComponentInputLifetime>(
    !inputSlot ? undefined : isMultiple ? 'multiple' : 'single'
  );
  let inputStyle = $derived.by(() => {
    void measuredWidth;
    if (inputOwnProps && Object.hasOwn(inputOwnProps, 'style')) {
      return resolveSelectStyleFrame(inputOwnProps.style);
    }
    const width = inputStyles.width(inputLifetime);
    const measured = width === undefined ? undefined : `--select-input-width:${width}`;
    return resolveSelectStyleFrame(css.input, [], [measured]);
  });
  let committedInputValue: string | undefined;
  let disposed = false;
  let closeTimer: ReturnType<typeof setTimeout> | undefined;
  function readChoiceState() {
    return {
      options,
      fields,
      index,
      checks,
      strategy: showCheckedStrategy,
      multiple: isMultiple,
      onChange
    };
  }
  function readControlState() {
    return { visible, blocked, editor, onOpenChange, onBlur, onblur, ...readChoiceState() };
  }
  let committedControl: ReturnType<typeof readControlState> | undefined;
  $effect(() => { committedControl = readControlState(); });
  // Capture disabled before the DOM update can blur the native editor.
  let editorBlurBlocked = untrack(() => blocked);
  $effect.pre(() => { editorBlurBlocked = blocked; });

  onDestroy(() => {
    disposed = true;
    cancelScheduledClose();
  });
  let anchor = $state<Element>();
  let popup = $state<HTMLDivElement>();
  let menuElement = $state<HTMLDivElement>();
  let popupPress: ReturnType<typeof connectSelectPopupPress> | undefined;
  let alignedPopupPlacement = $state<string>();
  const alignment: {
    open: boolean;
    current?: ReturnType<typeof createTreeSelectAlign>;
    snapshot?: TreeSelectAlignSnapshot;
  } = { open: false };
  const popupMotion = createPopupCssMotion({
    get visible() { return popupVisible; },
    get name() { return popupMotionName; },
    get enabled() { return tokens.token.motion !== false; },
    get hidden() { return !shown; },
    get alignment() { return alignment.current; }
  });
  const popupMotionState = $derived(popupMotion.state);
  const popupPresent = $derived(popupVisible || popupMotionState.present);
  let contentElement = $state<HTMLDivElement>();
  let responsiveCount = $state(Number.POSITIVE_INFINITY);
  let visibleTags = $derived(getVisibleTags(
    display, maxTagCount === 'responsive' ? responsiveCount : maxTagCount
  ));
  // Only responsive overflow needs the hidden tags in the DOM for measurement.
  let renderedTags = $derived(maxTagCount === 'responsive' ? display : visibleTags);
  let omitted = $derived(display.slice(visibleTags.length));
  let placeholderProducer = $derived(isSelectTagPlaceholderProducer(maxTagPlaceholder)
    ? maxTagPlaceholder : undefined);
  let producerOmitted = $derived.by(preparePlaceholderValues);
  let tagView = $derived(resolveSelectTagView(
    renderedTags, tagRender, resolveTagPlaceholder, display.length > 0
  ));
  let columns = $derived(search
    ? rows.length ? [rows] : [] : cascaderColumns(options, active, fields));
  let popupStyle = $derived([
    popupMatchSelectWidth === true ? 'width:var(--cascader-anchor-width)' : undefined,
    !columns.length || search && searchConfig.matchInputWidth !== false
      ? 'min-width:var(--cascader-anchor-width)' : 'min-width:auto',
    css.popup.root,
    typeof popupMatchSelectWidth === 'number' ? `width:${popupMatchSelectWidth}px` : undefined
  ].filter(Boolean).join(';'));
  let popupLayers = $derived([
    componentStyle,
    layer.style,
    !popupVisible ? 'pointer-events:none' : undefined,
    popupMotionState.style,
    popupStyle
  ]);
  const popupOverlay = createOverlayStyle(() => popupLayers);
  // До запуска наблюдателя корневой узел уже доступен через binding.
  const popupReference = $derived(anchor?.isConnected
    ? anchor : (children && root?.firstElementChild) ?? root);
  const portal = createPopupContainer(() => ({
    open: popupVisible,
    reference: popupReference,
    getPopupContainer: panel ? undefined : getPopupContainer || config.getPopupContainer,
    themeStyle: serializeInlineStyleLayers(popupLayers),
    preserveVariables: ['--cascader-anchor-width']
  }), () => {
    // Запрос выбора обновляет локальное значение и при фиксированном value.
    void internalValue;
    void search;
    void internalSearch;
    if (!popupVisible) void internalOpen;
    Object.values(semanticProps ?? {});
  });
  const popupPortalAttributes = portal.prepareAttributes();
  let controlId = $derived(id ?? (!panel ? field?.id : undefined) ?? `ant-cascader-${generated}`);
  let listId = $derived(`${controlId}-list`);
  let activeRow = $derived(cascaderActiveRow(columns, active, search ? searchKey : undefined));
  let popupMenuId = $derived(!popupRender || menuElement ? listId : undefined);
  let activeId = $derived(activeRow && popupMenuId ? optionId(activeRow) : undefined);
  let expand = $derived(expandIcon ?? context?.expandIcon);
  let loadingNode = $derived(loadingIcon ?? context?.loadingIcon);
  let clearIcon = $derived(cascaderClearIcon(allowClear, context?.clearIcon));
  let clearLabel = $derived(
    (typeof allowClear === 'object' ? allowClear?.label : undefined) ?? config.locale.clearText
  );
  let tagRemoveIcon = $derived(removeIcon === undefined ? context?.removeIcon : removeIcon);
  // Cascader resolves the loading glyph using nullish fallback before delegating to Select.
  let fallbackSuffix = $derived(resolveSelectSuffix({
    suffixIcon,
    loadingIcon: loadingNode ?? undefined,
    showSearch: searchConfig,
    context: {
      suffixIcon: context?.suffixIcon,
      showSearch: { searchIcon: context?.searchIcon }
    },
    info: { searchValue: search, open: visible, focused, showSearch: canSearch, loading },
    hasFeedback: feedback.hasFeedback
  }, { down: suffixDown, search: suffixSearch, loading: suffixLoading }));
  let authoredSuffix = $derived(suffix != null ? resolveSelectSuffixOverride(suffix, {
    searchValue: search,
    open: suffixMounted && visible,
    focused,
    showSearch: canSearch,
    loading
  }) : undefined);
  let hasClear = $derived(Boolean(allowClear) && !blocked && Boolean(display.length || search));
  let rootAttributes = $derived(panel || children ? attributes : Object.fromEntries(
    Object.entries(attributes).filter(([key]) => !key.startsWith('aria-')
      && !['role', 'tabindex', 'autofocus', 'inputmode'].includes(key))
  ));
  let previous = untrack(() => ({ value, open, search: searchConfig.searchValue }));
  let previousVisible: boolean | undefined;
  let previousRawOpen: boolean | undefined;
  let previousFirst: CascaderInternalPath | undefined;
  let previousMultiple = false;

  // The producer sees the closed server state before the initially open popup mounts.
  $effect(() => { suffixMounted = true; });

  $effect(() => {
    nativeElement = root;
    return () => { nativeElement = undefined; };
  });
  $effect(() => {
    inputElement = editor;
    return () => { inputElement = undefined; };
  });
  $effect(() => {
    const input = inputSlot && isEditable(editor) ? editor : undefined;
    const attributes = inputContext?.attributes;
    const value = attributes?.value;
    committedInputValue = value == null ? undefined : String(value);
    if (input && committedInputValue !== undefined) {
      const text = committedInputValue;
      if (input.value !== text) input.value = text;
      if (input.localName === 'textarea' || attributes?.type !== 'number'
        || input.ownerDocument.activeElement !== input) {
        if (input.defaultValue !== text || input.localName === 'input' && !input.hasAttribute('value')) {
          input.defaultValue = text;
        }
      }
    }
    measuredWidth = inputStyles.commit(input, inputStyle, {
      lifetime: inputLifetime, syncWidth: isMultiple, value: inputValue
    });
    clearSelectComponentHydration(root);
  });
  $effect(() => {
    const element = root;
    if (!element) {
      return;
    }
    if (panel || !children) {
      anchor = element;
      return;
    }

    function update() {
      anchor = element!.firstElementChild ?? element;
    }
    update();
    const observer = new element.ownerDocument.defaultView!.MutationObserver(update);
    observer.observe(element, { childList: true });
    return () => observer.disconnect();
  });
  $effect(() => {
    const trigger = panel ? undefined : anchor;
    if (!trigger) {
      return;
    }

    const releaseFocus = onFocus || showAction.includes('focus')
      ? on(trigger, 'focusin', triggerFocus) : undefined;
    const releaseBlur = onBlur ? on(trigger, 'focusout', triggerBlur) : undefined;
    return () => {
      releaseFocus?.();
      releaseBlur?.();
    };
  });
  $effect(() => {
    const trigger = panel ? undefined : anchor;
    if (trigger && (onMouseEnter || onMouseLeave)) {
      return connectSelectMouseBoundary(trigger, () => popup, onMouseEnter, onMouseLeave);
    }
  });
  $effect(() => {
    const selector = panel || children ? undefined : root;
    if (!selector) {
      return;
    }

    const releaseKeyDown = onKeyDown ? on(selector, 'keydown', selectorKeyDown) : undefined;
    const releaseKeyUp = onKeyUp ? on(selector, 'keyup', selectorKeyUp) : undefined;
    return () => {
      releaseKeyDown?.();
      releaseKeyUp?.();
    };
  });
  $effect(() => {
    const surface = popup;
    if (!surface) {
      return;
    }

    const connection = connectSelectPopupPress(surface, preservePopupMouseFocus, popupMouseDown);
    popupPress = connection;
    return () => {
      connection.disconnect();
      popupPress = undefined;
    };
  });
  $effect(() => {
    const customTrigger = panel || Boolean(children);
    // Mount focus after the actual trigger has received its public focus handlers.
    const target = anchor && !customTrigger ? editor : undefined;
    const setting = editorAutoFocus;
    untrack(() => mountFocus.commit(target, setting, customTrigger));
  });

  $effect(() => {
    const next = { value, open, search: searchConfig.searchValue };
    if (next.value !== previous.value) internalValue = cascaderRawValues(next.value);
    if (next.open !== previous.open) internalOpen = Boolean(next.open);
    if (next.search !== previous.search) internalSearch = next.search ?? '';
    previous = next;
  });
  $effect(() => {
    const next = visible;
    const nextMultiple = isMultiple;
    const first = paths.find(path => !checks.missing.includes(path));
    // Returning to single mode anchors the columns to the saved path when one exists.
    const returningToPath = previousMultiple && first !== undefined;
    if (!nextMultiple && (next !== previousVisible || first !== previousFirst || returningToPath)) {
      active = first ? [...first] : [];
      searchCursor = null;
    }
    if (!panel && next) mounted = true;
    if (!panel && !nextMultiple && rawOpen !== previousRawOpen) {
      // Source runs the initial closed search pass before its client-only popup opens.
      const initialOrClosed = previousRawOpen === undefined || !rawOpen;
      if (initialOrClosed && (tokenSeparators !== undefined || search)) {
        untrack(resetClosedSearch);
      }
    }
    previousVisible = next;
    previousRawOpen = rawOpen;
    previousFirst = first;
    previousMultiple = nextMultiple;
  });
  $effect(() => {
    if (!blocked || panel) {
      return;
    }
    internalOpen = false;
    focused = false;
  });
  $effect(() => {
    const entries = index.paths;
    const pending = loadingKeys.filter(key => {
      const entry = entries.get(key);
      const option = entry?.options.at(-1);
      return option !== undefined && !option[fields.children] && !cascaderLeaf(option, fields);
    });
    if (pending.length !== loadingKeys.length) {
      loadingKeys = pending;
    }
  });
  $effect(() => {
    if (!defaultEditor || !isMultiple || inputSlot) {
      return;
    }
    void inputValue;
    void resolvedSize;
    void config.theme;
    const input = defaultEditor;
    const previous = input.style.getPropertyValue('--select-input-width');
    input.style.setProperty('--select-input-width', `${measureCascaderInput(input)}px`);
    return () => {
      if (previous) {
        input.style.setProperty('--select-input-width', previous);
      }
      else {
        input.style.removeProperty('--select-input-width');
      }
    };
  });
  $effect.pre(() => {
    // Pre-update visibility also distinguishes a close from a same-open trigger replacement.
    alignment.open = popupVisible;
    if (!alignment.open) {
      alignment.snapshot = undefined;
      alignment.current?.resetFlips();
    }
  });
  $effect(() => {
    // Use resolved visibility so changing the prop spread preserves the alignment cache.
    if (!popupPresent || !popup || !anchor) {
      return;
    }
    const trigger = anchor;
    const surface = popup;
    const requestedPlacement = () => untrack(() => placement ?? (rtl ? 'bottomRight' : 'bottomLeft'));
    const source = untrack(() => createTreeSelectAlign(trigger, surface, () => untrack(() => ({
      placement: placement ?? (rtl ? 'bottomRight' : 'bottomLeft'),
      popupAlign,
      builtinPlacements,
      popupOverflow: config.popupOverflow,
      style: serializeInlineStyleLayers(popupLayers),
      open: popupVisible,
      inMotion: popupMotionState.running,
      renderReady: popupMotionState.renderReady,
      motion: popupMotionState,
      onMotionTransitionEnd: event => popupMotion.current?.complete(event.revision),
      container: getPopupContainer || config.getPopupContainer
        ? surface.parentNode as HTMLElement | ShadowRoot : surface.ownerDocument.body
    })), undefined, alignment.snapshot));
    alignment.current = source;
    const disconnectPopup = untrack(() => connectPopup(surface, trigger, {
      get placement() { return requestedPlacement().startsWith('top') ? 'top' : 'bottom'; },
      getPosition: (rect, bounds, viewport) => source.position(rect, bounds, viewport),
      gap: 4,
      get align() { return requestedPlacement().endsWith('Right') ? 'right' : 'left'; },
      autoAdjustOverflow: true,
      maxWidth: false,
      constrainWidth: false,
      allowOffscreenAnchor: true,
      get interactive() { return untrack(() => popupVisible); },
      get outsideEvents() { return children ? 'mouse' : 'mousedown'; },
      outsidePointerPress: isNativeOutsidePress,
      isRelatedTarget: target => Boolean(children && isPopupFocusWithin(surface, target)),
      dismissOnEscape: event => {
        const started = editorKeydowns.get(event);
        editorKeydowns.delete(event);
        return started?.visible !== false;
      },
      anchorWidthVariable: '--cascader-anchor-width',
      getAnchorWidth: () => source.width,
      preserveFocus: false,
      applyPosition: value => untrack(() => source.commitFrame(() => popupOverlay.position(
        value,
        source.style
      ))),
      onAlign: value => { alignedPopupPlacement = value.alignedPlacement; },
      onPlacement: () => { },
      onVisibilityChange: next => { shown = next; },
      onDismiss: reason => {
        if (reason === 'outside') {
          scheduleClose();
          return;
        }
        requestOpen(false);
        if (reason === 'escape') focus();
      }
    }));
    source.connect(disconnectPopup.forceAlign);
    source.forceAlign();
    return () => {
      if (alignment.open) alignment.snapshot = source.snapshot();
      if (alignment.current === source) alignment.current = undefined;
      source.destroy();
      const retarget = surface.isConnected && root?.isConnected && anchor !== trigger
        && (alignment.open || popupMotionState.present);
      disconnectPopup(Boolean(retarget));
    };
  });
  $effect(() => {
    if (!contentElement || maxTagCount !== 'responsive' || !isMultiple || panel) {
      return;
    }
    void display;
    void tagRender;
    void maxTagPlaceholder;
    const host = contentElement;
    const authoredEditor = inputSlot ? editor : undefined;
    let disposed = false;
    let disconnect: (() => void) | undefined;
    void tick().then(() => {
      if (!disposed) {
        disconnect = connectCascaderTags(host, count => { responsiveCount = count; }, authoredEditor);
      }
    });
    return () => {
      disposed = true;
      disconnect?.();
    };
  });

  function requestOpen(next: boolean, previousVisible?: boolean) {
    if (panel || next && blocked) {
      return;
    }
    cancelScheduledClose();
    const wasVisible = previousVisible ?? visible;
    if (next === wasVisible && next === rawOpen) {
      return;
    }
    if (next) mounted = true;
    if (next === wasVisible) {
      internalOpen = next;
      return;
    }
    portal.notifyVisibilityOwner(next, () => {
      internalOpen = next;
      onOpenChange?.(next);
    });
  }

  function cancelScheduledClose() {
    if (closeTimer !== undefined) {
      clearTimeout(closeTimer);
      closeTimer = undefined;
    }
  }

  /** Complete the event before dismissal. A subsequent request supersedes this close. */
  function scheduleClose(blurOwner?: HTMLElement) {
    if (disposed) {
      return;
    }

    cancelScheduledClose();
    closeTimer = setTimeout(() => {
      closeTimer = undefined;
      if (!blurOwner) {
        requestOpen(false);
      }
      else if (root === blurOwner && blurOwner.isConnected && !hasSelectOwnedFocus(blurOwner, popup)) {
        closeFromBlur();
      }
    }, 0);
  }
  type ChoiceState = ReturnType<typeof readChoiceState>;
  function publish(next: CascaderInternalPath[], state: ChoiceState) {
    if (!disposed) {
      internalValue = next;
    }
    const selected = next.map(path => cascaderPathOptions(path, state.options, state.fields));
    notifyPaths(next, selected, state.multiple, state.onChange);
  }

  type Change = NonNullable<CascaderProps<OptionType, Multiple, ValueField>['onChange']>;
  function notifyPaths(
    paths: CascaderInternalPath[],
    selected: (OptionType | undefined)[][],
    multiple: boolean,
    callback: Change | undefined
  ) {
    const value = multiple ? paths : paths[0];
    const options = multiple ? selected : selected[0];
    type ChangeArguments = Parameters<Change>;

    // The configured field supplies the path segments. The mode selects the callback shape.
    callback?.(value as ChangeArguments[0], options as ChangeArguments[1]);
  }
  function choose(path: CascaderInternalPath) {
    // An owner can remove the field during loadData. Finish with its committed option data.
    const state = disposed ? committedControl : readChoiceState();
    if (!state) {
      return;
    }
    if (!disposed && (!state.multiple || searchConfig.autoClearSearchValue !== false)) {
      internalSearch = '';
    }

    const next = state.multiple
      ? toggleCascader(path, state.checks, state.strategy, state.index)
      : [path];
    publish(next, state);
  }
  // The initiating row and mode determine whether to select and close after activation.
  function prepareRowSelection(row: CascaderRow<OptionType>, keyboard = false) {
    if (blocked || row.disabled || !(row.leaf || changeOnSelect || isMultiple)) {
      return;
    }

    const closeAfterSelection = !panel && !isMultiple
      && (row.leaf || changeOnSelect && (expandTrigger === 'hover' || keyboard));
    const notifyCloseOnRemoval = closeAfterSelection && visible ? onOpenChange : undefined;
    return { path: row.path, closeAfterSelection, notifyCloseOnRemoval };
  }

  type RowSelection = NonNullable<ReturnType<typeof prepareRowSelection>>;
  function finishRowSelection({ path, closeAfterSelection, notifyCloseOnRemoval }: RowSelection) {
    choose(path);
    if (!closeAfterSelection) {
      return;
    }
    if (disposed) {
      // A removed field can complete the original callback without reading disposed state.
      notifyCloseOnRemoval?.(false);
      return;
    }

    requestOpen(false);
  }
  function clickRow(row: CascaderRow<OptionType>, checkbox: boolean) {
    const selects = !row.option.disableCheckbox && (checkbox || !isMultiple || row.leaf);
    const selection = selects ? prepareRowSelection(row) : undefined;

    if (!checkbox) {
      activate(row, expandTrigger === 'hover');
    }
    if (selection) {
      finishRowSelection(selection);
    }
  }
  function activate(row: CascaderRow<OptionType>, hover: boolean) {
    if (blocked || row.disabled) {
      return;
    }
    const path = hover && row.leaf ? row.path.slice(0, -1) : row.path;
    activatePath(path);
  }
  function activatePath(path: CascaderPathSegment[]) {
    active = path;
    searchCursor = null;
    if (!loadData || search || !path.length) {
      return;
    }
    const selected = cascaderPathOptions(path, options, fields);
    const option = selected.at(-1);
    if (!option || cascaderLeaf(option, fields)) {
      return;
    }
    loadingKeys = [...loadingKeys, cascaderPathKey(path)];
    loadData(selected as OptionType[]);
  }
  /** Keeps existing DOM ids unless two typed paths share the same serialized value. */
  function optionId(row: CascaderRow<OptionType>) {
    const value = encodeURIComponent(row.pathValue);
    const suffix = index.collidingValues.has(row.pathValue) ? `:${encodeURIComponent(row.key)}` : '';
    return `${listId}-${value}${suffix}`;
  }
  function readSearchState() {
    const separators = tokenSeparators;
    const capacity = separators !== undefined && maxCount !== undefined && !Number.isNaN(maxCount)
      ? maxCount - displayPaths.length : undefined;
    return { query: search, config: searchConfig, separators, capacity };
  }
  type SearchState = ReturnType<typeof readSearchState>;

  function changeSearch(next: string, state: SearchState) {
    if (!disposed) internalSearch = next;
    if (state.query !== next) state.config.onSearch?.(next);
  }

  function splitsSearch(text: string, state: SearchState) {
    return state.separators !== undefined
      && splitSelectTokens(text, state.separators, state.capacity) !== null;
  }

  /** Single selection runs a search pass on the empty text when the raw popup closes. */
  function resetClosedSearch() {
    const state = readSearchState();
    const split = splitsSearch('', state);
    if (disposed) {
      return;
    }

    if (split) scheduleClose();
    changeSearch('', state);
  }

  const composingEditors = new WeakSet<HTMLElement>();
  const editorPastes = new WeakMap<HTMLElement, SelectEditorPaste>();

  function handleStartEditorComposition(event: CompositionEvent) {
    const input = editor;
    if (input && acceptsInputEvent(event)) composingEditors.add(input);
  }

  function handleRememberEditorPaste(event: ClipboardEvent) {
    const input = editor;
    if (input && isEditable(input) && acceptsInputEvent(event)) {
      const paste = captureSelectEditorPaste(event, input);
      if (paste) editorPastes.set(input, paste);
      else editorPastes.delete(input);
    }
  }

  function readSearchInput(input: HTMLInputElement | HTMLTextAreaElement, event: Event) {
    if (event.type === 'compositionend') {
      composingEditors.delete(input);
      return input.value;
    }

    const paste = editorPastes.get(input);
    editorPastes.delete(input);
    return readSelectEditorText(input, event, paste, tokenSeparators);
  }

  function searchFromEditor(input: HTMLInputElement | HTMLTextAreaElement, event: Event) {
    const next = readSearchInput(input, event);
    if (searchLimitReached) {
      return;
    }

    const state = readSearchState();
    const composing = composingEditors.has(input) || event instanceof InputEvent && event.isComposing;
    const split = !composing && splitsSearch(next, state);
    if (split) {
      scheduleClose();
      changeSearch('', state);
      return;
    }

    changeSearch(next, state);
    // Use the last rendered menu, including an owner update flushed synchronously by onSearch.
    if (next && !disposed) requestOpen(true, committedControl?.visible);
  }

  function handleSearch(event: Event & { currentTarget: HTMLInputElement; }) {
    if (blocked) {
      return;
    }

    const input = event.currentTarget;
    searchFromEditor(input, event);
    if (disposed) {
      return;
    }

    void tick().then(() => {
      if (!disposed && defaultEditor === input && input.isConnected) input.value = inputValue;
    });
  }

  /** Resolves the same physical editor for the public binding and interaction handlers. */
  function registeredEditor(value: SelectInputRegistration<EditorElement> | undefined) {
    const input = selectComponentInputElement<EditorElement>(value);
    return input ?? (value && 'nodeType' in value ? value : undefined);
  }
  function isEditable(node: HTMLElement | undefined): node is HTMLInputElement | HTMLTextAreaElement {
    return node?.localName === 'input' || node?.localName === 'textarea';
  }
  /** Retires only the registration associated with this attachment. */
  function registerInput(value: SelectInputRegistration<EditorElement>) {
    const input = registeredEditor(value);
    const hydrating = input && takeSelectComponentHydration(input);
    if (input && !initializedEditors.has(input)) {
      initializedEditors.add(input);
      if (!hydrating && input instanceof HTMLTextAreaElement) {
        const initial = untrack(() => {
          const props = inputContext?.attributes;
          return props?.value ?? props?.defaultValue ?? props?.defaultvalue;
        });
        if (initial != null && input.defaultValue !== String(initial)) {
          input.defaultValue = String(initial);
        }
        input.setSelectionRange(0, 0);
      }
    }
    untrack(() => inputStyles.prepare(input, inputStyle, hydrating));
    const current = { value };
    registration = current;
    return () => { if (registration === current) registration = undefined; };
  }
  function acceptsInputEvent(event: Event) {
    return !disposed && editor?.isConnected && event.currentTarget === editor;
  }

  function componentBlur(event: EditorFocusEvent) {
    // The registered editor can blur while Svelte is tearing down its reactive branch.
    const registered = committedControl?.editor;
    if (!disposed && registered?.isConnected && event.currentTarget === registered) {
      handleBlurEditor(event);
    }
  }

  function searchFromComponent(event: Event) {
    if (!acceptsInputEvent(event)) {
      return;
    }
    const input = editor;
    if (!isEditable(input) || blocked) {
      return;
    }
    const current = registration;
    searchFromEditor(input, event);
    if (disposed) {
      return;
    }

    void tick().then(() => {
      if (disposed || registration !== current || !input.isConnected) {
        return;
      }
      const value = committedInputValue;
      if (value !== undefined && input.value !== value) input.value = value;
    });
  }
  function componentKeyDown(event: KeyboardEvent) {
    if (!acceptsInputEvent(event)) {
      return;
    }
    const textarea = editor?.localName === 'textarea';
    const verticalArrow = event.key === 'ArrowUp' || event.key === 'ArrowDown';
    const preventCaret = visible && !textarea && verticalArrow;
    const alreadyPrevented = event.defaultPrevented;
    // rc-select prevents native vertical movement before the input hook for single-line editors.
    if (preventCaret) event.preventDefault();

    const started = notifyEditorKeyDown(event);
    if (!acceptsInputEvent(event) || event.cancelBubble) {
      return;
    }
    const cancelled = alreadyPrevented || !preventCaret && event.defaultPrevented;
    handleKeyDown(event, { textarea, cancelled }, started);
  }

  function handleDefaultKeyDown(event: KeyboardEvent) {
    if (disposed) {
      return;
    }
    const started = notifyEditorKeyDown(event);
    handleKeyDown(event, undefined, started);
  }
  /** Keeps textarea arrows with the editor and applies the rc-select opening keys. */
  function opensFromEditorKey(event: KeyboardEvent, textarea: boolean) {
    if (textarea && event.key.startsWith('Arrow')) {
      return false;
    }
    const code = event.which;
    if (!code || event.ctrlKey || event.altKey || event.metaKey || code >= 112 && code <= 123) {
      return false;
    }
    const ignoredCodes = [27, 16, 8, 9, 224, 18, 91, 92, 17, 186, 187, 20, 93, 38, 37, 39];
    return !ignoredCodes.includes(code);
  }
  type EditorFocusEvent = FocusEvent & { currentTarget: EditorElement | HTMLInputElement; };
  function handleFocusEditor(event: EditorFocusEvent) {
    if (blocked) {
      return;
    }
    if (showAction.includes('focus')) {
      requestOpen(true, mountFocus.isInitialFocus(event.target) ? false : undefined);
    }
    onfocus?.(event);
  }

  // Clearing a multiple query on blur can restore the menu before focusout reaches the root.
  let editorHiddenAtBlur = false;
  function handleBlurEditor(event: EditorFocusEvent) {
    const state = committedControl;
    editorHiddenAtBlur = state?.visible === false;
    enterHeld = false;
    if (state?.multiple) internalSearch = '';
    if (state && !state.blocked) {
      const callback = state.onblur;
      callback?.(event);
    }
  }
  /** Merges the caller's editor props with attributes for the live Cascader menu. */
  function createInputContext() {
    const aria = Object.fromEntries(Object.entries(attributes).filter(([name]) => name.startsWith('aria-')));
    const generated = {
      ...(typeof inputSlot === 'object' && typeof placeholder === 'string' ? { placeholder } : {}),
      ...aria, id: controlId, type: 'text', role: attributes.role ?? 'combobox',
      class: [`${selectPrefix}-input`, classes.input].filter(Boolean).join(' '),
      style: inputStyle.text,
      'aria-haspopup': 'menu', 'aria-controls': visible ? popupMenuId : undefined,
      'aria-expanded': visible, 'aria-activedescendant': visible ? activeId : undefined,
      'aria-autocomplete': canSearch ? 'list' : 'none',
      'aria-describedby': [attributes['aria-describedby'], field?.describedBy].filter(Boolean).join(' ') || undefined,
      'aria-required': attributes['aria-required'] ?? field?.required,
      'aria-invalid': field?.invalid || resolvedStatus === 'error' || attributes['aria-invalid'] || undefined,
      'aria-busy': loading || undefined,
      autocomplete: 'new-password', disabled: blocked, readonly: !canSearch,
      autofocus: nativeAutofocus, ...selectEditorAutofocusAttributes(editorAutoFocus),
      tabindex: tabIndex ?? attributes.tabindex, inputmode: attributes.inputmode, value: inputValue,
      oninput: searchFromComponent, oncompositionstart: handleStartEditorComposition,
      oncompositionend: searchFromComponent, onpaste: handleRememberEditorPaste,
      onkeydown: componentKeyDown,
      onkeyup: (event: KeyboardEvent) => { if (acceptsInputEvent(event)) handleKeyUp(event); },
      onfocus: (event: EditorFocusEvent) => { if (acceptsInputEvent(event)) handleFocusEditor(event); },
      onblur: componentBlur
    };
    const merged = mergeSelectComponentAttributes<Record<string, unknown>>({}, generated,
      inputOwnProps, 'input');
    // Preserve the typed CSS object for the writer while passing CSS text to the authored DOM.
    merged.style = inputStyle.text;
    return { attributes: merged, register: registerInput };
  }
  function clear() {
    if (blocked) {
      return;
    }

    const searchState = readSearchState();
    const splitAllowed = !searchLimitReached;
    const closeAfterClear = !isMultiple;
    onClear?.();

    if (!disposed) focus();
    // The current change handler and mode may have changed during onClear or focus.
    const state = disposed ? committedControl : readChoiceState();
    if (state) {
      publish([], state);
    }

    if (splitAllowed && splitsSearch('', searchState)) scheduleClose();
    changeSearch('', searchState);
    if (closeAfterClear) finishClearClose();
  }

  function finishClearClose() {
    if (!disposed) {
      requestOpen(false);
      return;
    }

    // Single clear can finish closing the committed popup after the owner removes it.
    const state = committedControl;
    if (state?.visible) {
      const callback = state.onOpenChange;
      callback?.(false);
    }
  }

  function removeTag(path: CascaderInternalPath) {
    if (!disposed && !blocked) {
      choose(path);
    }
  }
  type ControlMouseEvent = MouseEvent & { currentTarget: HTMLDivElement; };
  let clearButton = $state<HTMLButtonElement>();
  let pressedToggle = false;
  const clearClicks = new WeakSet<MouseEvent>();
  const selectorEscapes = new WeakSet<KeyboardEvent>();
  type EditorKeydown = {
    visible: boolean;
    search: string;
    onKeyDown: typeof onKeyDown;
    removePath?: CascaderInternalPath;
  };
  const editorKeydowns = new WeakMap<KeyboardEvent, EditorKeydown>();

  function removableTagPath() {
    if (isMultiple) {
      return display.findLast(item => !item.disabled)?.path;
    }
  }

  /** Retains the selector action through synchronous updates from the input hook. */
  function notifyEditorKeyDown(event: KeyboardEvent) {
    const started: EditorKeydown = { visible, search, onKeyDown };
    if (event.key === 'Backspace' && !started.search) {
      const path = removableTagPath();
      if (path) started.removePath = path.slice();
    }
    editorKeydowns.set(event, started);

    onInputKeyDown?.(event);
    if (disposed && event.key === 'Enter' && !event.isComposing && !event.cancelBubble) {
      event.preventDefault();
    }
    return started;
  }

  function isPopupEvent(event: Event) {
    return Boolean(popup && event.composedPath().includes(popup));
  }

  /** Keeps native press cancellation, then reports the selector press after opening logic. */
  function handleControlMouseDown(event: ControlMouseEvent) {
    pressedToggle = false;
    onmousedown?.(event);
    if (disposed || children || isPopupEvent(event)) {
      return;
    }

    const target = event.target;
    if (!event.defaultPrevented && !blocked && target instanceof Element) {
      pressSelector(event, target);
    }
    if (!disposed) onMouseDown?.(event);
  }

  /** The suffix may replace its own DOM on press, before the browser dispatches click. */
  function pressSelector(event: MouseEvent, target: Element) {
    if (authoredSuffixElement?.contains(target)) {
      const before = visible;
      const keepOpen = before && !isMultiple && canSearch;
      pressedToggle = true;
      event.preventDefault();
      focus();
      if (!keepOpen && !disposed) requestOpen(!before);
      return;
    }

    const isButton = Boolean(target.closest('button'));
    const inEditor = target === editor || Boolean(inputSlot && editor?.contains(target));
    const focusOnPress = !target.closest('button,input') && !inEditor;
    // Native onclick may veto the toggle, so it keeps the existing click-time opening.
    const toggleOnPress = onMouseDown && !onclick && !isButton && event.button === 0;
    if (focusOnPress) {
      event.preventDefault();
    }
    const before = visible;
    if (focusOnPress || toggleOnPress) {
      focus();
    }
    if (toggleOnPress && !disposed) {
      pressedToggle = true;
      toggleSelector(inEditor, before);
    }
  }

  function toggleSelector(inEditor: boolean, wasOpen = visible) {
    const keepOpen = wasOpen && (!isMultiple && canSearch || isMultiple && inEditor);
    if (!keepOpen) requestOpen(!wasOpen, wasOpen);
  }

  /** Allows the clear click to reach the public listener while keeping native bubbling scoped. */
  function handleClickClear(event: MouseEvent) {
    if (onClick) {
      clearClicks.add(event);
    }
    else {
      event.stopPropagation();
    }
    clear();
  }

  /** A pointer press may already have toggled the selector. Programmatic clicks still open it. */
  function handleControlClick(event: ControlMouseEvent) {
    const pressed = pressedToggle && event.detail > 0;
    pressedToggle = false;
    if (clearClicks.delete(event)) {
      event.stopPropagation();
      if (!disposed) onClick?.(event);
      return;
    }

    onclick?.(event);
    if (disposed || children || isPopupEvent(event)) {
      return;
    }

    const target = event.target;
    if (!event.defaultPrevented && !blocked && !pressed && target instanceof Element
      && !target.closest('button') && !authoredSuffixElement?.contains(target)) {
      toggleSelector(target === editor);
    }
    if (!disposed) onClick?.(event);
  }

  /** The built-in menu retains editor focus. Authored controls can take focus. */
  function preservesPopupFocus(event: Event) {
    if (children) {
      return false;
    }
    return !popupRender || event.composedPath().some(target => target instanceof Element
      && target.hasAttribute('data-ant-cascader-menu'));
  }

  /** Preserve menu focus even when an option stops its mousedown from bubbling. */
  function preservePopupMouseFocus(event: MouseEvent) {
    if (preservesPopupFocus(event)) event.preventDefault();
  }

  /** Options report a press before the click that publishes the new path. */
  function popupMouseDown(event: MouseEvent) {
    if (!disposed && popupVisible) {
      cancelScheduledClose();
      onMouseDown?.(event);
    }
  }

  function triggerClick(event?: MouseEvent) {
    if (event && isPopupEvent(event)) {
      return;
    }
    requestOpen(!visible);
    if (event && !disposed) onClick?.(event);
  }

  /** Focus in an owned popup belongs to the popup even with a local container. */
  function isTriggerFocusEvent(event: Event, disabled: boolean | undefined): event is FocusEvent {
    if (disposed || disabled || !root?.isConnected || !(event instanceof FocusEvent)) {
      return false;
    }
    return !isPopupEvent(event);
  }
  /** Handles focus on authored triggers and selector controls outside the editor. */
  function triggerFocus(event: Event) {
    if (disposed || !isTriggerFocusEvent(event, blocked)) {
      return;
    }
    if (showAction.includes('focus') && (!editor || !event.composedPath().includes(editor))) {
      requestOpen(true);
    }
    onFocus?.(event);
  }

  // Removing the focused clear button emits focusout during the DOM update. That removal
  // belongs to the owner's update and must not dismiss the menu it just restored.
  function isClearButtonRemoval(event: FocusEvent) {
    return event.relatedTarget === null && event.target === clearButton && !hasClear;
  }

  /** Reports the trigger's blur before any deferred popup dismissal. */
  function triggerBlur(event: Event) {
    // The focused editor can blur after Svelte has paused its reactive branch.
    const state = committedControl;
    if (state && isTriggerFocusEvent(event, state.blocked) && !isClearButtonRemoval(event)) {
      const callback = state.onBlur;
      callback?.(event);
    }
  }
  function closeFromBlur() {
    // Suppressed results leave the opening pending until options arrive.
    if (visible) requestOpen(false);
    if (isMultiple) internalSearch = '';
  }

  function handleBlurWithin(event: FocusEvent, disabled = editorBlurBlocked) {
    const element = root;
    if (!element) {
      return;
    }
    const fromPopup = event.currentTarget === popup;
    if (!fromPopup && isPopupEvent(event)) {
      return;
    }
    const target = event.relatedTarget;
    if (target instanceof Node && (element.contains(target) || popup?.contains(target))) {
      return;
    }
    const press = popupPress?.pressRegion(popup);
    const hiddenAtBlur = event.target === committedControl?.editor && editorHiddenAtBlur;
    const skipClose = hiddenAtBlur || isClearButtonRemoval(event);
    queueMicrotask(() => {
      if (root !== element || !element.isConnected) {
        return;
      }
      if (hasSelectOwnedFocus(element, popup)) {
        return;
      }
      focused = false;
      enterHeld = false;
      if (!disabled) field?.onBlur();
      if (press === 'content' || skipClose || disposed) {
        return;
      }
      if (visible && (fromPopup || press === 'padding')) {
        scheduleClose(element);
      }
      else {
        closeFromBlur();
      }
    });
  }
  let enterHeld = false;
  let clearLock: boolean | null = null;
  let clearLockUntil = 0;

  /** A handled Escape reaches the owning selector before its deferred close. */
  function closeOnEscape(event: KeyboardEvent, started?: EditorKeydown) {
    event.preventDefault();
    const notify = started ? started.onKeyDown : onKeyDown;
    if (!children && notify && event.currentTarget === editor && root
      && event.composedPath().includes(root)) {
      selectorEscapes.add(event);
      scheduleClose();
      return;
    }
    event.stopPropagation();
    requestOpen(false);
  }

  function selectorKeyDown(event: KeyboardEvent) {
    const started = editorKeydowns.get(event);
    // A document listener can still see the Escape that opened this field.
    if (event.key !== 'Escape' || started?.visible !== false) editorKeydowns.delete(event);
    if (disposed) {
      const notify = started?.onKeyDown;
      notify?.(event);
      return;
    }
    if (isPopupEvent(event)) {
      return;
    }
    if (clearButton && (event.key === 'Enter' || event.key === ' ')
      && event.composedPath().includes(clearButton)) {
      return;
    }
    if (selectorEscapes.delete(event)) event.stopPropagation();
    const notify = started ? started.onKeyDown : onKeyDown;
    notify?.(event);
  }

  function selectorKeyUp(event: KeyboardEvent) {
    if (!disposed && !isPopupEvent(event)) onKeyUp?.(event);
  }

  function triggerKeyDown(event: KeyboardEvent) {
    if (isPopupEvent(event)) {
      return;
    }
    handleKeyDown(event);
    if (!disposed) onKeyDown?.(event);
  }

  function triggerKeyUp(event: KeyboardEvent) {
    if (isPopupEvent(event)) {
      return;
    }
    handleKeyUp(event);
    if (!disposed) onKeyUp?.(event);
  }

  function handleKeyDown(
    event: KeyboardEvent,
    replacement?: { textarea: boolean; cancelled: boolean; },
    started?: EditorKeydown
  ) {
    if (disposed || blocked || event.isComposing || (replacement?.cancelled ?? event.defaultPrevented)) {
      return;
    }
    const key = event.key;
    const wasOpen = started?.visible ?? visible;
    const originalSearch = started?.search ?? search;
    const now = root?.ownerDocument.defaultView?.performance.now() ?? 0;
    const clearLocked = now < clearLockUntil ? clearLock : null;
    if (originalSearch || clearLocked === null) clearLock = Boolean(originalSearch);
    clearLockUntil = now + 250;

    if (key === 'Escape' && wasOpen && visible) {
      closeOnEscape(event, started);
    }
    else if (key === 'Backspace' && !panel && !originalSearch && !clearLocked) {
      const path = started ? started.removePath : removableTagPath();
      if (path) choose(path);
    }
    if (disposed) {
      return;
    }

    // A replaced popup has no menu to dispatch navigation or selection to.
    const menuMounted = menuElement?.isConnected;
    if (key === 'Enter' || key === ' ' && !canSearch) {
      event.preventDefault();
      if (!visible) {
        requestOpen(true);
      }
      else if (wasOpen && (key === 'Enter' || panel) && !enterHeld && menuMounted) {
        const selection = activeRow && prepareRowSelection(activeRow, true);
        if (selection) {
          finishRowSelection(selection);
        }
      }
      if (key === 'Enter') enterHeld = true;
    }
    else if (!visible && event.currentTarget === defaultEditor) {
      if (opensFromEditorKey(event, false)) {
        if (key === 'ArrowDown') event.preventDefault();
        requestOpen(true);
      }
    }
    else if (replacement && !wasOpen && key !== 'Backspace') {
      if (!visible && (key === ' ' || opensFromEditorKey(event, replacement.textarea))) {
        requestOpen(true);
      }
    }
    else if ((wasOpen || !visible)
      && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace'].includes(key)) {
      const editingSearch = Boolean(search) && (key === 'ArrowLeft' || key === 'ArrowRight');
      if (!replacement && key !== 'Backspace' && !editingSearch) event.preventDefault();
      if (!visible && key !== 'Backspace' && !editingSearch) {
        requestOpen(true);
      }
      else if (visible && menuMounted) {
        navigateOpenColumns(key);
      }
    }
    if (!disposed) onkeydown?.(event);
  }

  function navigateOpenColumns(key: string) {
    const next = navigateCascader(columns, active, key, rtl, search ? searchKey : undefined);
    if (next.path) {
      activatePath(next.path);
    }
    if (next.searchRow) {
      const { path, key: rowKey } = next.searchRow;
      searchCursor = rowKey;
      // A flat search result can stay active when the columns return.
      active = path.length === 1 ? path : [];
    }
    if (next.close) requestOpen(false);
  }

  function handleKeyUp(event: KeyboardEvent) {
    if (event.key === 'Enter') enterHeld = false;
    onkeyup?.(event);
  }
  function tagText(item: typeof display[number]) {
    return item.text === undefined ? undefined : getSelectTagText(item.text, maxTagTextLength);
  }

  /** Keeps a produced label's original type unless the visible text needs truncation. */
  function tagRenderLabel(item: DisplayItem, snippet: Snippet): RenderEmptyContent {
    if (typeof displayRender === 'function') {
      return snippet;
    }
    const label = 'renderedLabel' in item ? item.renderedLabel : item.text ?? item.shown;
    return getSelectTagText(label, maxTagTextLength);
  }

  /** Keeps the original labels and options alongside the unshortened overflow label. */
  function omittedTag(item: typeof display[number]): CascaderOmittedTag<OptionType> {
    const label = 'renderedLabel' in item ? item.renderedLabel : item.text ?? item.shown[0];
    return { label, labels: item.labels, options: item.options, value: item.pathValue, disabled: item.disabled };
  }

  type OmittedDisplayLabel = {
    renderer: Snippet<[CascaderContent[], (OptionType | undefined)[]]>;
    item: DisplayItem;
  };

  /** Associates an existing display label with the raw path fields used by rc-overflow. */
  function preparePlaceholderValues() {
    const records: CascaderOmittedValue[] = [];
    const pending: SelectLabelBindingProps<OmittedDisplayLabel>[] = [];
    if (!placeholderProducer) {
      return { records, pending };
    }

    const renderer = displayRender;
    const pendingLayout = maxTagCount === 'responsive' && responsiveCount === Number.POSITIVE_INFINITY;
    const start = pendingLayout ? 1 : visibleTags.length;
    for (const item of display.slice(start)) {
      const record: CascaderOmittedValue = {
        label: 'renderedLabel' in item ? item.renderedLabel : item.text ?? item.shown[0],
        value: item.pathValue,
        key: item.pathValue,
        valueCells: item.path,
        disabled: item.options.at(-1)?.disabled
      };
      if (typeof renderer === 'function') {
        pending.push({
          renderer: omittedDisplayLabel,
          data: { renderer, item },
          capture: label => { record.label = label; }
        });
      }
      records.push(record);
    }
    return { records, pending };
  }

  /** Only the absent prop enables the default. Produced empty content stays empty. */
  function resolveTagPlaceholder(): RenderEmptyContent {
    if (isSelectTagPlaceholderProducer(maxTagPlaceholder)) {
      return maxTagPlaceholder.render(producerOmitted.records);
    }
    if (typeof maxTagPlaceholder === 'function') {
      return restLabel;
    }
    return maxTagPlaceholder === undefined ? `+ ${omitted.length} ...` : maxTagPlaceholder;
  }

  export function focus(options?: FocusOptions) {
    if (inputSlot) {
      focusSelectComponent(registration?.value, options);
      return;
    }
    const target = editor ?? root?.querySelector<HTMLElement>(
      'button,a[href],input,[tabindex="0"]'
    );
    target?.focus(options);
  }
  export function blur() {
    if (inputSlot) {
      blurSelectComponent(registration?.value);
      return;
    }
    const target = root && getPopupActiveElement(root);
    if (target instanceof HTMLElement && root?.contains(target)) target.blur();
  }
</script>

<style>
  [data-ant-path-choice-control] {
    display:inline-flex;
    align-items:center;
    position:relative;
    max-width:100%;
  }
  [data-ant-path-choice-control]:focus-within {
    outline:2px solid var(--ant-color-primary);
    outline-offset:2px;
  }
  [data-ant-path-choice-control][data-ant-path-choice-source-theme] {
    align-items:flex-start;
    max-width:none;
  }
  [data-ant-path-choice-control][data-ant-path-choice-source-theme]:focus-within {
    outline:0;
    outline-offset:0;
  }
  [data-ant-path-choice-content] {
    min-width:0;
    position:relative;
  }
  [data-ant-path-choice-single] [data-ant-path-choice-content] {
    overflow:hidden;
    white-space:nowrap;
    min-height:1lh;
  }
  [data-ant-path-choice-single] { min-height:var(--ant-native-path-choice-height); }
  [data-ant-path-choice-single] .selected-label {
    overflow:hidden;
    text-overflow:ellipsis;
  }
  [data-ant-path-choice-single] [data-ant-path-choice-input] {
    position:absolute;
    inset:0;
    width:100%;
    height:100%;
  }
  [data-ant-path-choice-control] [data-ant-path-choice-input] {
    min-width:0;
    padding:0;
    border:0;
    outline:0;
    background:transparent;
    color:var(--ant-native-path-choice-color);
    font:inherit;
    line-height:inherit;
    cursor:inherit;
  }
  [data-ant-path-choice-control][data-ant-path-choice-single][data-ant-path-choice-open] [data-ant-path-choice-content-has-search-value] > .overflow-item { opacity:1; }
  [data-ant-path-choice-input]::placeholder { color:var(--ant-color-text-placeholder); }
  [data-ant-path-choice-multiple] {
    height:auto;
    min-height:var(--ant-native-path-choice-height);
  }
  [data-ant-path-choice-multiple] [data-ant-path-choice-content] { gap:0; }
  /* The native width in px overrides Select's unitless formula even when the prefix CSS is inserted later. */
  [data-ant-path-choice-control][data-ant-path-choice-multiple] [data-ant-path-choice-input] {
    position:relative;
    inset:auto;
    flex:0 1 auto;
    width:var(--select-input-width,4px);
    min-width:4px;
    max-width:100%;
    height:auto;
  }
  [data-ant-path-choice-source-theme][data-ant-path-choice-multiple] [data-ant-path-choice-input] { line-height:calc(var(--ant-select-internal_fixed_item_margin) * 2 + var(--ant-native-path-choice-multi-item-height)); }
  [data-ant-path-choice-selection-item] {
    flex:none;
    box-sizing:border-box;
    max-width:100%;
    min-width:0;
  }
  [data-ant-path-choice-source-theme] [data-ant-path-choice-selection-item] {
    flex:1;
    max-width:none;
  }
  /* The wrappers preserve their DOM nodes across theme changes. The upstream overflow layout measures each tag separately. */
  .overflow-item { display:contents; }
  [data-ant-path-choice-source-theme][data-ant-path-choice-multiple] .overflow-item { display:block; }
  [data-ant-path-choice-selection-item-remove],.clear {
    padding:0;
    border:0;
    background:transparent;
    cursor:pointer;
    flex:none;
  }
  .clear {
    margin-inline-end:4px;
    color:var(--ant-color-text-tertiary);
    display:flex;
  }
  .suffix {
    display:flex;
    flex:none;
    color:var(--ant-color-text-quaternary);
    pointer-events:none;
  }
  .authored-suffix {
    display:block;
    pointer-events:auto;
  }
  [data-ant-path-choice-source-theme] .clear {
    margin-inline-end:0;
    display:inline-block;
    color:var(--ant-color-text-quaternary);
  }
  [data-ant-path-choice-source-theme] .clear:hover { color:var(--ant-color-icon); }
  [data-ant-path-choice-source-theme]:has(.clear):hover .suffix,[data-ant-path-choice-source-theme]:has(.clear:focus-visible) .suffix { opacity:0; }
  .prefix {
    display:flex;
    flex:none;
    margin-inline-end:var(--ant-padding-xs);
  }
  [data-ant-path-choice-selection-item-disabled] { color:var(--ant-select-multiple-item-color-disabled); }
  [data-ant-path-choice-source-theme] [data-ant-path-choice-selection-item-disabled] { color:inherit; }
  [data-ant-path-choice-selection-item-remove]:focus-visible,.clear:focus-visible { outline:2px solid var(--ant-color-primary); }
  .clear:focus-visible { opacity:1; }
  .measure-tag {
    position:absolute;
    inset-block-start:0;
    inset-inline-start:0;
    visibility:hidden;
    pointer-events:none;
  }
  .placeholder {
    position:absolute;
    inset-inline-start:0;
    pointer-events:none;
    color:var(--ant-color-text-placeholder);
  }
  .popup {
    position:fixed;
    margin:0;
    border:0;
    overflow:auto;
  }
  [data-ant-path-choice-panel] {
    color:var(--ant-color-text);
    background:var(--ant-color-bg-container);
  }
  [data-ant-path-choice-panel][data-ant-path-choice-source-theme] {
    color:inherit;
    background:transparent;
  }
  /* Upstream keeps the line box around the expand or loading icon, including its height. */
  [data-ant-path-choice-source-theme] :global([data-ant-cascader-expand-icon]),[data-ant-path-choice-source-theme] :global([data-ant-cascader-loading-icon]) { display:block; }
  .custom-trigger { width:auto; }
  @media (hover:none) {
    [data-ant-path-choice-source-theme]:has(.clear) .suffix { opacity:0; }
  }
</style>

{#snippet suffixDown()}<Icon name="down" iconName="down" />{/snippet}
{#snippet suffixSearch()}<Icon name="search" iconName="search" />{/snippet}
{#snippet suffixLoading()}<Icon name="loading" iconName="loading" />{/snippet}
{#snippet removeGlyph()}<Icon name="close" iconName="close" />{/snippet}
{#snippet displayLabel(item: typeof display[number], truncate = false)}
  {#if typeof displayRender === 'function'}{@render displayRender(item.labels, item.options)}
  {:else if item.text !== undefined}{truncate ? tagText(item) : item.text}
  {:else if 'renderedLabel' in item}<RenderContent value={item.renderedLabel} />
  {:else}{#each item.shown as label, index}{#if index > 0}{' / '}{/if}<RenderContent value={label} />{/each}{/if}
{/snippet}
{#snippet omittedDisplayLabel({ renderer, item }: OmittedDisplayLabel)}
  {@render renderer(item.labels, item.options)}
{/snippet}
{#snippet restLabel()}
  {#if typeof maxTagPlaceholder === 'function'}
    {@render (maxTagPlaceholder as Snippet<[CascaderOmittedTag<OptionType>[]]>)(omitted.map(omittedTag))}
  {:else if maxTagPlaceholder !== undefined}<RenderContent value={tagView.label} />
  {:else}+ {omitted.length} ...{/if}
{/snippet}
{#snippet customTag(item: DisplayItem, index: number, label: Snippet)}
  {@const closable = !blocked && !item.disabled}
  {@const onClose = (event?: Event) => {
    event?.stopPropagation();
    if (!blocked && !item.disabled) {
      removeTag(item.path);
    }
  }}
  {#if typeof tagRender === 'function'}
    {@render tagRender({ label, value: item.pathValue, disabled: item.disabled, closable, index, isMaxTag: false, onClose })}
  {:else if tagRender}
    {@const disabled = item.options.at(-1)?.disabled}
    <RenderContent value={tagRender.render({
      label: tagRenderLabel(item, label), value: item.pathValue, index, disabled, closable, onClose, isMaxTag: false
    })} />
  {/if}
{/snippet}
{#snippet empty()}
  {#snippet nativeEmpty()}<Empty image="simple" />{/snippet}
  <RenderEmpty componentName="Cascader" local={notFoundContent} fallback={nativeEmpty} />
{/snippet}
{#snippet menus()}
  <CascaderColumns prefixCls={cascaderPrefix} {columns} {active} {search} {searchCursor}
    bind:nativeElement={menuElement}
    searchRender={typeof searchConfig.render === 'function' ? searchConfig.render : undefined}
    {optionId} {fields} checked={checks.checked} half={checks.half} loading={loadingKeys}
    multiple={isMultiple} disabled={blocked} hover={expandTrigger === 'hover'} {rtl}
    expandIcon={expand} loadingIcon={loadingNode} {optionRender} id={listId}
    label={attributes['aria-label'] ?? (typeof placeholder === 'string' ? placeholder
      : config.locale.searchText)}
    classes={classes.popup} styles={css.popup}
    emptyTitle={typeof notFoundContent === 'string' ? notFoundContent : undefined}
    {panel} {empty}
    onActivate={activate} onRowClick={clickRow}
    onClose={changeOnSelect ? () => requestOpen(false) : undefined}
    onKeyDown={handleKeyDown} onKeyUp={handleKeyUp} onScroll={onPopupScroll} />
{/snippet}

{#if selectPrefixCss}<ThemeScopeStyle css={selectPrefixCss} scope={`cascader-control-prefix:${selectPrefix}:${rootPrefix}`} />{/if}{#if cascaderPrefixCss}<ThemeScopeStyle css={cascaderPrefixCss} scope={`cascader-prefix:${cascaderPrefix}:${selectPrefix}:${rootPrefix}`} />{/if}{#if popupMotionCss}<ThemeScopeStyle css={popupMotionCss} scope={`cascader-popup-motion:${selectPrefix}:${rootPrefix}`} />{/if}{#if panel}
  <div data-ant-cascader-prefix={cascaderPrefix} data-ant-cascader-select-prefix={selectPrefix} data-ant-cascader-root-prefix={rootPrefix} data-ant-path-choice-panel
    data-ant-path-choice-source-theme={Boolean(cascaderTheme.className) || undefined} {...attributes} bind:this={root} id={controlId} dir={resolvedDirection}
    class={[`${cascaderPrefix}-panel ant-cascader-css-var`, !options.length && `${cascaderPrefix}-panel-empty`,
      cascaderTheme.className, cascaderTheme.className && `${cascaderPrefix}-source-theme`,
      className, rootClassName]}
    style={inlineStyleText(componentStyle, style) || undefined}>
    {@render menus()}
  </div>
{:else}
  <div data-ant-cascader-prefix={cascaderPrefix} data-ant-cascader-select-prefix={selectPrefix} data-ant-cascader-root-prefix={rootPrefix} data-ant-select-prefix={selectPrefix} data-ant-select-root-prefix={rootPrefix} data-ant-path-choice-control
    data-ant-select-icon-prefix={customIconPrefix}
    data-ant-path-choice-source-theme={Boolean(cascaderTheme.className) || undefined}
    data-ant-path-choice-single={!children && !isMultiple || undefined}
    data-ant-path-choice-multiple={!children && isMultiple || undefined}
    data-ant-path-choice-open={!children && visible || undefined}
    style:--ant-native-path-choice-height={`var(--${privateNamespace}-select-height)`}
    style:--ant-native-path-choice-color={`var(--${privateNamespace}-select-color)`}
    style:--ant-native-path-choice-multi-item-height={`var(--${privateNamespace}-select-multi-item-height)`}
    {...rootAttributes} bind:this={root} role="presentation" dir={resolvedDirection}
    class={[
      `${cascaderPrefix} ant-cascader-css-var`,
      cascaderTheme.className,
      cascaderTheme.className && `${cascaderPrefix}-source-theme`,
      !children && `${selectPrefix} ant-select-css-var`,
      (authoredSuffix?.hasSuffix ?? fallbackSuffix.hasSuffix) && !children && `${selectPrefix}-show-arrow`,
      !children && feedback.hasFeedback && `${selectPrefix}-has-feedback`,
      !children && feedback.isFormItemInput && `${selectPrefix}-in-form-item`,
      !children && canSearch && `${selectPrefix}-show-search`,
      !children && hasClear && `${selectPrefix}-allow-clear`,
      !children && loading && `${selectPrefix}-loading`,
      children && 'custom-trigger',
      !children && `${selectPrefix}-${resolvedVariant}`,
      !children && (isMultiple ? `${selectPrefix}-multiple` : `${selectPrefix}-single`),
      !children && visible && `${selectPrefix}-open`,
      !children && focused && `${selectPrefix}-focused`,
      !children && blocked && `${selectPrefix}-disabled`,
      !children && resolvedSize === 'small' && `${selectPrefix}-sm`,
      !children && resolvedSize === 'large' && `${selectPrefix}-lg`,
      !children && resolvedStatus && `${selectPrefix}-status-${resolvedStatus}`,
      rtl && `${selectPrefix}-rtl`,
      compactClasses(selectPrefix, resolvedDirection, compact),
      context?.class, className, rootClassName, classes.root
    ]} style={inlineStyleText(componentStyle, css.root)}
    {...selectComponentHydrationAttributes(Boolean(inputSlot))}
    onmousedown={handleControlMouseDown} onclick={handleControlClick} onfocusin={event => {
      onfocusin?.(event);
      if (!blocked) focused = true;
    }} onfocusout={event => {
      const disabled = editorBlurBlocked;
      onfocusout?.(event);
      handleBlurWithin(event, disabled);
    }}>
    {#if children}
      {@render children({
        open: visible, disabled: blocked, onClick: triggerClick,
        onKeyDown: triggerKeyDown, onKeyUp: triggerKeyUp,
        'aria-expanded': visible, 'aria-controls': listId
      })}
    {:else}
      {#if prefix != null}<span class={[`prefix ${selectPrefix}-prefix`, classes.prefix]}
        style={css.prefix}><RenderContent value={prefix} /></span>{/if}
      <div bind:this={contentElement} data-ant-path-choice-content
        data-ant-path-choice-content-has-search-value={showsQuery || undefined} class={[
        `${selectPrefix}-content`, hasSelectedLabel && `${selectPrefix}-content-has-value`,
        showsQuery && `${selectPrefix}-content-has-search-value`, classes.content
      ]} style={css.content}>
        {#if isMultiple}
          {#each producerOmitted.pending as binding (binding)}
            <SelectLabelBinding {...binding} />
          {/each}
          {#each tagView.tags as item, index (item.key)}
            {@const hidden = index >= visibleTags.length}
            {#snippet label()}{@render displayLabel(item, true)}{/snippet}
            <div class={['overflow-item', cascaderTheme.className && `${selectPrefix}-content-item`]}>
              <span data-cascader-tag data-ant-path-choice-selection-item={!tagRender || undefined}
                data-ant-path-choice-selection-item-disabled={blocked || item.disabled || undefined}
                class={[
                'tag', !tagRender && `${selectPrefix}-selection-item`, hidden && 'measure-tag',
                (blocked || item.disabled) && `${selectPrefix}-selection-item-disabled`, classes.item
              ]} style={css.item} title={item.text} aria-hidden={hidden || undefined} inert={hidden}
                role="presentation" onmousedown={event => {
                  if (!tagRender || blocked) return;
                  event.preventDefault();
                  event.stopPropagation();
                  requestOpen(!visible);
                }} onclick={event => {
                  if (tagRender) event.stopPropagation();
                }}>
                {#if tagRender}
                  {@render customTag(item, index, label)}
                {:else}
                  <span class={[`${selectPrefix}-selection-item-content`, classes.itemContent]}
                    style={css.itemContent}>{@render label()}</span>
                  {#if !blocked && !item.disabled}
                    {@const tagIcon = resolveSelectTagRemoveIcon(tagRemoveIcon, removeGlyph)}
                    <button type="button" data-ant-path-choice-selection-item-remove
                      class={[`${selectPrefix}-selection-item-remove`, classes.itemRemove]}
                      style={css.itemRemove} tabindex="-1"
                      aria-label={`${config.locale.removeText ?? 'Remove'} ${item.text ?? item.pathValue}`}
                      onmousedown={event => event.preventDefault()}
                      onclick={event => {
                        event.stopPropagation();
                        removeTag(item.path);
                      }}>
                      {#if tagIcon.fallback}
                        <span class={selectRemoveFallbackClass(selectPrefix, classes.itemRemove)}>
                          <RenderContent value={tagIcon.content} />
                        </span>
                      {:else}<RenderContent value={tagIcon.content} />{/if}
                    </button>
                  {/if}
                {/if}
              </span>
            </div>
          {/each}
          {#if display.length && (omitted.length || maxTagCount === 'responsive')}
            <div class={['overflow-item', cascaderTheme.className && `${selectPrefix}-content-item`]}>
              <span data-cascader-rest data-ant-path-choice-selection-item={!tagRender || undefined}
                class={[
                `${selectPrefix}-selection-overflow-item-rest`,
                !tagRender && `${selectPrefix}-selection-item`,
                !omitted.length && 'measure-tag', classes.item
              ]} style={css.item} aria-hidden={!omitted.length || undefined} inert={!omitted.length}
                title={!tagRender && placeholderProducer ? getSelectTagPlaceholderTitle(tagView.label) : undefined}
                role="presentation" onmousedown={event => {
                  if (!tagRender || blocked) return;
                  event.preventDefault();
                  event.stopPropagation();
                  requestOpen(!visible);
                }} onclick={event => {
                  if (tagRender) event.stopPropagation();
                }}>
                {#if typeof tagRender === 'function'}
                  {@render tagRender({ label: restLabel, disabled: false, closable: false, isMaxTag: true })}
                {:else if tagRender}
                  <RenderContent value={tagView.summary} />
                {:else}
                  <span class={[`${selectPrefix}-selection-item-content`, classes.itemContent]}
                    style={css.itemContent}>{@render restLabel()}</span>
                {/if}
              </span>
            </div>
          {/if}
        {:else if display[0]}
          <span class={['selected-label', classes.item]} title={display[0].text}
            style={showsQuery ? inlineStyleText(css.item, hiddenDuringSearch) : css.item}
            hidden={showsQuery}>
            {@render displayLabel(display[0])}
          </span>
        {/if}
        {#if !display.length}
          <span class={[`placeholder ${selectPrefix}-placeholder`, classes.placeholder]}
            style={showsQuery ? inlineStyleText(css.placeholder, hiddenDuringSearch) : css.placeholder}
            hidden={showsQuery}><RenderContent value={placeholder} /></span>
        {/if}
        <div class={['overflow-item', cascaderTheme.className && isMultiple
          && `${selectPrefix}-content-item ${selectPrefix}-content-item-suffix`]}>
          {#if inputSlot && inputContext}<SelectComponent component={inputSlot} context={inputContext} />
          {:else}<input bind:this={defaultEditor} id={controlId} type="text" role={attributes.role ?? 'combobox'}
            data-ant-path-choice-input class={[`${selectPrefix}-input`, classes.input]} style={css.input}
            aria-haspopup="menu" aria-controls={visible ? popupMenuId : undefined}
            aria-expanded={visible} aria-activedescendant={visible ? activeId : undefined}
            aria-autocomplete={canSearch ? 'list' : 'none'}
            aria-label={attributes['aria-label']} aria-labelledby={attributes['aria-labelledby']}
            aria-describedby={[attributes['aria-describedby'], field?.describedBy].filter(Boolean).join(' ') || undefined}
            aria-required={attributes['aria-required'] ?? field?.required}
            aria-invalid={field?.invalid || resolvedStatus === 'error' || attributes['aria-invalid'] || undefined}
            aria-busy={loading || undefined} autocomplete="off" disabled={blocked} readonly={!canSearch}
            {...{ autofocus: nativeAutofocus }} {...selectEditorAutofocusAttributes(editorAutoFocus)}
            tabindex={tabIndex ?? attributes.tabindex} inputmode={attributes.inputmode} value={inputValue}
            oninput={handleSearch} oncompositionend={handleSearch}
            oncompositionstart={handleStartEditorComposition} onpaste={handleRememberEditorPaste}
            onkeydown={handleDefaultKeyDown} onkeyup={handleKeyUp} onfocus={handleFocusEditor} onblur={handleBlurEditor} />{/if}
        </div>
      </div>
      {#if authoredSuffix?.visible}
        <div bind:this={authoredSuffixElement} class={['suffix', 'authored-suffix', `${selectPrefix}-suffix`,
          loading && `${selectPrefix}-suffix-loading`, classes.suffix]} style={css.suffix}>
          <RenderContent value={authoredSuffix.content} />
        </div>
      {/if}
      {#if hasClear}<button bind:this={clearButton} type="button" class={`clear ${selectPrefix}-clear`}
        aria-label={clearLabel} onmousedown={event => event.preventDefault()}
        onclick={handleClickClear}>
        {#if clearIcon === undefined}<Icon name="close-circle-filled" iconName="close-circle" />
        {:else}<RenderContent value={clearIcon} />{/if}
      </button>{/if}
      {#if !authoredSuffix && fallbackSuffix.visible}
        <span class={[`suffix ${selectPrefix}-suffix`, loading && `${selectPrefix}-suffix-loading`, classes.suffix]}
          style={css.suffix} aria-hidden="true"><RenderContent value={fallbackSuffix.content} />{#if
          fallbackSuffix.appendFeedback && feedback.icon}<FormFeedbackIcon descriptor={feedback.icon} />{/if}</span>
      {/if}
    {/if}
  </div>
  <NoCompactStyle>
    {#if popupView.mounted}
      {@const initialPopupStyle = untrack(() => serializeInlineStyleLayers(popupLayers))}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (The panel observes clicks from its controls, which own activation and keyboard handling.) -->
      <div data-ant-cascader-prefix={cascaderPrefix} data-ant-cascader-select-prefix={selectPrefix} data-ant-cascader-root-prefix={rootPrefix} data-ant-select-prefix={selectPrefix} data-ant-select-root-prefix={rootPrefix}
        data-ant-path-choice-source-theme={Boolean(cascaderTheme.className) || undefined}
        data-ant-cascader-motion=""
        {...popupPortalAttributes} bind:this={popup} popover="manual" hidden={!popupPresent || !shown}
        onclick={handlePopupClick}
        class={[
          `popup ${selectPrefix}-dropdown ant-select-css-var ${cascaderPrefix}-dropdown ant-cascader-css-var`,
          cascaderTheme.className,
          cascaderTheme.className && `${cascaderPrefix}-source-theme`,
          rtl && `${cascaderPrefix}-dropdown-rtl`,
          alignedPopupPlacement && `${selectPrefix}-dropdown-placement-${alignedPopupPlacement}`,
          popupMotionState.className,
          !popupPresent && `${selectPrefix}-dropdown-hidden`,
          rootClassName, classes.popup.root
        ]} dir={resolvedDirection}
        style={initialPopupStyle}
        {@attach popupOverlay.attach}
        {@attach popupMotion.attach}
        {@attach portal}
        onfocusout={handleBlurWithin}>
        <SelectPopupContent value={popupView.value} origin={menus} active={popupView.active}
          isolate={popupView.isolate} cacheWhenClosed={popupView.cacheWhenClosed} />
      </div>
    {/if}
  </NoCompactStyle>
{/if}
