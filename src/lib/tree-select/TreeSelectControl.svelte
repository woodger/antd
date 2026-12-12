<script lang="ts" generics="ValueType extends TreeSelectValue = TreeSelectValue, Data extends object = TreeSelectNode, RootElement extends HTMLElement = HTMLDivElement, EditorElement extends TreeSelectEditorElement = HTMLInputElement">
  import '../style/base.css';
  import '../select/select.css';
  import './tree-select.css';
  import '../vendor/tree-select-popup-motion.css';
  // Manages tree selection, the search editor, and the TreeSelect popup. Checked state and visible
  // tags are computed separately for each strategy.
  import { onMount, tick, untrack, type Snippet } from 'svelte';
  import { on } from 'svelte/events';
  import type {
    TreeSelectProps,
    TreeSelectSearchConfig,
    TreeSelectValue,
    TreeSelectRawValue,
    TreeSelectLabeledValue,
    TreeSelectLabel,
    TreeSelectTagInfo,
    TreeSelectSemanticInfo,
    TreeSelectNode,
    TreeSelectNodeIcon,
    TreeSelectRef,
    TreeSelectSuffixInfo
  } from './tree-select.types';
  import type {
    TreeBasicDataNode, TreeDataNode, TreeEventNode, TreeIconContent, TreeKey, TreeScrollConfig,
    TreeTitleContent
  } from '../tree/tree.types';
  import {
    treeSelectIndex,
    treeSelectLabeled,
    treeSelectChecks,
    treeSelectStrategy,
    treeSelectLabels,
    filterTreeSelect,
    toggleTreeSelect
  } from './tree-select.engine';
  import { treeCheckDisabled, treeLeaf } from '../tree/tree.engine';
  import { appendLoadedTreeKey } from '../tree/tree-load.engine';
  import { treeSelectChildren, treeSelectData, treeSelectNodeValue } from './tree-select-data.engine';
  import { treeSelectLimit } from './tree-select-limit.engine';
  import { treeSelectTokenSearch } from './tree-select-token.engine';
  import {
    captureSelectEditorPaste, readSelectEditorText, type SelectEditorPaste
  } from '../select/select-token.engine';
  import type { TreeSelectEditorElement, TreeSelectRootContext, TreeSelectInputContext,
    TreeSelectRootRegistration, TreeSelectInputRegistration } from './tree-select-components.types';
  import { mergeTreeSelectComponentAttributes, treeSelectNativeKeyCancelled } from './tree-select-components.engine';
  import { createTreeSelectLabelCache } from './tree-select-labels';
  import SelectLabelBinding from '../select/SelectLabelBinding.svelte';
  import SelectPopupContent from '../select/SelectPopupContent.svelte';
  import { resolveSelectPopupOverride } from '../select/select-popup-render.engine';
  import TreeSelectComponentScope from './TreeSelectComponentScope.svelte';
  import { treeSelectTagText, treeSelectTagOverflow } from './tree-select-tags.engine';
  import {
    resolveSelectSuffixContent, resolveSelectTagRemoveIcon, selectRemoveFallbackClass
  } from '../select/select-icons.engine';
  import {
    getSelectTagPlaceholderTitle, isSelectTagPlaceholderProducer, resolveSelectTagView
  } from '../select/select-tag-render.engine';
  import { treeSelectSemantics } from './tree-select-semantic.engine';
  import { connectSelectMouseBoundary } from '../select/select-mouse-boundary.dom';
  import { hasSelectDisplayContent } from '../select/select-semantic.engine';
  import { createSelectSearchKeyLock } from '../select/select-search-key-lock.dom';
  import { connectSelectTagOverflow, measureSelectInput } from '../select/select-tag-overflow.dom';
  import {
    createSelectEditorAutofocus, selectEditorAutofocus, selectEditorAutofocusAttributes
  } from '../select/select-editor-focus.dom';
  import { connectTreeSelectComponentOverflow } from './tree-select-component-overflow.dom';
  import { createTreeSelectComponentAnchor } from './tree-select-component-anchor.dom';
  import { createTreeSelectAlign, type TreeSelectAlignSnapshot } from './tree-select-align.dom';
  import { treeSelectBuiltinPlacements } from './tree-select-align.engine';
  import { selectPopupMotionName, selectPopupMotionCss } from '../popup/select-popup-motion.engine';
  import { createPopupCssMotion } from '../popup/popup-css-motion.model.svelte';
  import {
    getPopupPlacement, type PopupFlipCache, type PopupSourceAlign
  } from '../popup/popup-position.engine';
  import type { TreeSelectComponentOverflowLayout } from './tree-select-component-overflow.engine';
  import { useConfig } from '../config-provider/config-context';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { getSelectPrefixCss } from '../select/select-prefix.engine';
  import { defaultIconPrefix } from '../icon/icon-prefix.engine';
  import { getTreeSelectPrefixCss } from './tree-select-prefix.engine';
  import { useVariant } from '../config-provider/variant.svelte';
  import RenderContent from '../RenderContent.svelte';
  import { renderContentSearchText } from '../render-content.engine';
  import RenderEmpty from '../empty/RenderEmpty.svelte';
  import { useForm, useFormField } from '../form/form-context';
  import { useFormItemStatusContext } from '../form/form-item-status';
  import { useFormFeedback } from '../form/form-feedback-context';
  import FormFeedbackIcon from '../form/FormFeedbackIcon.svelte';
  import { useCompact } from '../space/space-compact-context';
  import { compactClasses } from '../space/space-compact.engine';
  import { connectPopup, getPopupActiveElement, isNativeOutsidePress, isPopupFocusWithin }
    from '../popup/popup.dom';
  import { handlePopupClick } from '../popup/popup-ownership.dom';
  import { createPopupContainer } from '../popup/popup-container.model.svelte.js';
  import { createOverlayStyle } from '../popup/overlay-style.model.svelte';
  import { serializeInlineStyleLayers } from '../style/inline-style.engine';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useToken, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { useZIndex } from '../popup/z-index-context.svelte';
  import Tree from '../tree/Tree.svelte';
  import TreeTitle from '../tree/TreeTitle.svelte';
  import Icon from '../icon/Icon.svelte';
  import NoCompactStyle from '../space/NoCompactStyle.svelte';
  let {
    nativeElement = $bindable(),
    inputElement = $bindable(),
    _nodes,
    ...componentProps
  }: TreeSelectProps<ValueType, Data, RootElement, EditorElement> & { _nodes?: readonly Data[]; } = $props();
  let {
    prefixCls,
    direction: _direction,
    children: _children,
    components,
    treeData = [],
    fieldNames,
    treeDataSimpleMode,
    value,
    defaultValue,
    multiple = false,
    treeCheckable = false,
    treeCheckStrictly = false,
    labelInValue = false,
    maxCount,
    maxTagTextLength,
    maxTagCount,
    maxTagPlaceholder,
    tagRender,
    choiceTransitionName: _choiceTransitionName,
    showCheckedStrategy,
    onChange,
    onSelect,
    onDeselect,
    showSearch,
    tokenSeparators,
    treeNodeLabelProp,
    open,
    defaultOpen = false,
    onOpenChange,
    onPopupVisibleChange: _onPopupVisibleChange,
    showAction,
    autoFocus,
    tabIndex,
    maxLength: _maxLength,
    onInputKeyDown,
    onKeyDown,
    onKeyUp,
    onFocus,
    onBlur,
    onMouseDown,
    onMouseEnter,
    onMouseLeave,
    onClick,
    prefix: leading,
    suffix,
    suffixIcon,
    allowClear = false,
    onClear,
    removeIcon,
    popupRender,
    notFoundContent,
    loading,
    treeExpandedKeys,
    treeDefaultExpandedKeys,
    treeDefaultExpandAll = false,
    treeExpandAction = false,
    onTreeExpand,
    treeLoadedKeys,
    onTreeLoad,
    loadData,
    treeLine = false,
    treeIcon = false,
    switcherIcon,
    treeTitleRender,
    listHeight = 256,
    listItemHeight,
    listItemScrollOffset,
    showScrollBar: _showScrollBar,
    virtual,
    popupMatchSelectWidth,
    popupStyle: _popupStyle,
    animation,
    transitionName,
    placement,
    popupAlign,
    builtinPlacements,
    onPopupScroll,
    getPopupContainer,
    classNames,
    styles,
    rootClassName = '',
    size,
    status,
    variant,
    disabled,
    id,
    name,
    placeholder,
    class: className = '',
    style,
    onkeydown,
    onfocus,
    onblur,
    ...attributes
  }: TreeSelectProps<
    ValueType, Data, RootElement, EditorElement
  > = $derived(componentProps);
  const config = useConfig();
  const tokens = useToken();
  let prefix = $derived(config.getPrefixCls('select', prefixCls));
  let treePrefix = $derived(config.getPrefixCls('tree-select', prefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  let customIconPrefix = $derived(config.iconPrefixCls === defaultIconPrefix
    ? undefined : config.iconPrefixCls);
  let privateNamespace = $derived(rootPrefix.replaceAll('.', ''));
  const runtimeStyles = useRuntimeStyles();
  let selectPrefixCss = $derived(runtimeStyles
    && getSelectPrefixCss(prefix, rootPrefix, customIconPrefix));
  let treePrefixCss = $derived(runtimeStyles && getTreeSelectPrefixCss(treePrefix, rootPrefix));
  let popupMotionName = $derived(selectPopupMotionName(animation, transitionName, prefix, rootPrefix));
  let popupMotionCss = $derived(runtimeStyles && selectPopupMotionCss(prefix, rootPrefix));
  const variantContext = useVariant('treeSelect', () => ({ variant }));
  let appearance = $derived(variantContext.variant);
  const form = useForm();
  const controlRef = {
    get nativeElement() {
      return nativeElement;
    },
    focus, blur, scrollTo
  };
  const field = useFormField(() => controlRef);
  const itemStatus = useFormItemStatusContext();
  const feedback = useFormFeedback();
  const compact = useCompact();
  const selectTheme = useComponentTheme('Select');
  const treeSelectTheme = useComponentTheme('TreeSelect');
  const layer = useZIndex('popup');
  const componentStyle = $derived(
    [selectTheme.style, treeSelectTheme.style].filter(Boolean).join(';') || undefined
  );
  const generated = $props.id();
  let internalValue = $state.raw<TreeSelectValue>(untrack(() => defaultValue));
  let actualValue = $derived(value === undefined ? internalValue : value);
  let items = $derived(treeSelectLabeled(actualValue));
  let data = $derived(componentProps.treeData == null && _nodes
    ? _nodes : treeSelectData(treeData, treeDataSimpleMode));
  let index = $derived(treeSelectIndex(data, fieldNames));
  let checkable = $derived(Boolean(treeCheckable || treeCheckStrictly));
  let isMultiple = $derived(Boolean(checkable || multiple));
  let labeled = $derived(treeCheckStrictly || labelInValue);
  let conduction = $derived(Boolean(treeCheckable && !treeCheckStrictly));
  let strategy = $derived(!treeCheckable ? 'SHOW_ALL' : showCheckedStrategy ?? 'SHOW_CHILD');
  let checks = $derived(treeSelectChecks(items, conduction, index));
  const titleSnippet = $derived(typeof treeTitleRender === 'function' ? treeTitleRender : undefined);
  const titleProducer = $derived(typeof treeTitleRender === 'object' ? treeTitleRender : undefined);
  let display = $derived.by(() => {
    const visibleValues = treeSelectStrategy(checks.checked, strategy, index);
    const visibleItems = visibleValues.map(createVisibleItem);
    const renderer = titleProducer;
    const labeledItems = treeSelectLabels(
      visibleItems, index, treeNodeLabelProp, items,
      renderer ? node => renderer.render(node) : undefined
    );

    return labeledItems.map(item => ({ ...item, label: item.label ?? item.value }));
  });

  // With labelInValue enabled, the selected object's label takes precedence.
  function createVisibleItem(raw: TreeSelectRawValue) {
    const suppliedItem = labelInValue ? items.find(item => item.value === raw) : undefined;
    return { value: raw, label: suppliedItem?.label };
  }

  let searchConfig = $derived<TreeSelectSearchConfig<Data>>(
    { ...(typeof showSearch === 'object' ? showSearch : {}) }
  );
  let limit = $derived(treeSelectLimit(
    { maxCount, multiple, treeCheckable, treeCheckStrictly, showCheckedStrategy },
    index, checks.checked, display.length
  ));
  let responsiveCount = $state(Number.POSITIVE_INFINITY);
  let componentOverflow = $state.raw<TreeSelectComponentOverflowLayout>();
  let clientMounted = $state(false);
  onMount(() => { clientMounted = true; });
  let responsiveTags = $derived(isMultiple && maxTagCount === 'responsive');
  let componentResponsive = $derived(Boolean(responsiveTags && components?.input && !components.root));
  let tagOverflow = $derived(componentResponsive && componentOverflow
    ? {
      visible: display.slice(0, componentOverflow.visibleCount),
      omitted: display.slice(componentOverflow.omittedStart)
    }
    : treeSelectTagOverflow(display,
      responsiveTags ? responsiveCount : typeof maxTagCount === 'number' ? maxTagCount : undefined));
  const labelCache = createTreeSelectLabelCache<Data>();
  let placeholderProducer = $derived(isSelectTagPlaceholderProducer(maxTagPlaceholder)
    ? maxTagPlaceholder : undefined);
  let omittedTags = $derived.by(prepareOmittedTags);
  let renderedTags = $derived(responsiveTags
    ? componentResponsive && componentOverflow ? display.slice(0, componentOverflow.renderCount) : display
    : tagOverflow.visible);
  let visibleTagKeys = $derived(new Set(tagOverflow.visible.map(item => item.value)));
  // The Ant wrapper forwards tagRender for multiple or treeCheckable independently of rc's strict-only mode.
  let renderTag = $derived(multiple || treeCheckable ? tagRender : undefined);
  let tagView = $derived(resolveSelectTagView(
    renderedTags, renderTag, resolveTagPlaceholder, display.length > 0
  ));
  let placeholderTitle = $derived(getSelectTagPlaceholderTitle(tagView.label));

  /** Connects omitted tree titles before either kind of consumer renderer reads them. */
  function prepareOmittedTags() {
    const pendingLayout = responsiveTags
      && (componentResponsive ? !componentOverflow : responsiveCount === Number.POSITIVE_INFINITY);
    const records = placeholderProducer && pendingLayout ? display.slice(1) : tagOverflow.omitted;
    if (titleSnippet && (placeholderProducer || typeof maxTagPlaceholder === 'function')) {
      return labelCache.forSummary(titleSnippet, records, index.values);
    }
    return { records, pending: [] };
  }

  /** Runs the authored calculation once to share the result between tagRender and the stock tag. */
  function resolveTagPlaceholder() {
    if (isSelectTagPlaceholderProducer(maxTagPlaceholder)) {
      return maxTagPlaceholder.render(omittedTags.records);
    }
    if (typeof maxTagPlaceholder === 'function') {
      return restLabel;
    }
    return maxTagPlaceholder ?? `+ ${tagOverflow.omitted.length} ...`;
  }

  let tagContent = $state<HTMLDivElement>();
  const tagElements = new Map<TreeSelectRawValue, HTMLElement>();
  type CloseReason = { source: 'clear' } | { source: 'blur'; owner: HTMLElement };
  let pendingClose: { channel: MessageChannel; source?: CloseReason['source']; } | undefined;
  let selectorMouseDown: MessageChannel | undefined;
  let componentDestroyed = false;
  let clearingSelection = false;
  let clearCloseOnRemoval = false;
  let internalSearch = $state('');
  let composing = false;
  let editorPaste: SelectEditorPaste | undefined;
  let controlledSearch = $derived(searchConfig.searchValue);
  let search = $derived(controlledSearch ?? internalSearch);
  // Suffix receives the original showSearch, including undefined.
  let suffixSearch = $derived(typeof showSearch === 'object' ? true : showSearch);
  let canSearch = $derived(suffixSearch ?? isMultiple);
  let autoClear = $derived(searchConfig.autoClearSearchValue ?? true);
  let filtered = $derived(filterTreeSelect(data, search, searchConfig, fieldNames));
  let filteredIndex = $derived(treeSelectIndex(filtered, fieldNames, panelNodeGraphics));
  let blocked = $derived(
    disabled ?? field?.disabled ?? form?.disabled ?? config.componentDisabled
  );
  let semanticSize = $derived(size ?? compact?.size ?? config.explicitComponentSize);
  let resolvedSize = $derived(semanticSize ?? config.componentSize);
  let resolvedStatus = $derived(
    status || ('status' in itemStatus ? itemStatus.status : field?.status)
  );
  let context = $derived(config.treeSelect);
  let semanticInfo = $derived<TreeSelectSemanticInfo<ValueType, Data, RootElement, EditorElement>>({ props: {
    ...componentProps, classNames, styles, size: semanticSize, status: resolvedStatus,
    disabled: blocked, variant: appearance
  } });
  let semantics = $derived(treeSelectSemantics(context, semanticInfo, style));
  let classes = $derived(semantics.classes);
  let css = $derived(semantics.styles);
  let switcher = $derived(switcherIcon ?? context?.switcherIcon);
  let showLine = $derived(treeLine && typeof treeLine === 'object'
    ? { showLeafIcon: treeLine.showLeafIcon } : Boolean(treeLine));
  let canClear = $derived(Boolean(allowClear && !blocked && (display.length || search)));
  let clearConfig = $derived(typeof allowClear === 'object' ? allowClear : undefined);
  const authoredSuffix = $derived.by(() => {
    if (suffix == null) {
      return undefined;
    }
    if (typeof suffix === 'function') {
      // A Snippet keeps its existing wrapper even when it renders empty content.
      return { snippet: suffix, content: undefined, hasSuffix: true, visible: true };
    }

    // BaseSelect reports a closed popup until its client mount, even for defaultOpen.
    const content = typeof suffix === 'object' && 'render' in suffix
      ? suffix.render(readSuffixInfo(clientMounted && visible, focused && !blocked)) : suffix;
    return { snippet: undefined, ...resolveSelectSuffixContent(content) };
  });
  let showArrow = $derived(authoredSuffix?.hasSuffix ?? (suffixIcon !== null || feedback.hasFeedback));
  let showSuffix = $derived(authoredSuffix?.visible ?? showArrow);
  let defaultSuffix = $derived(suffix == null && suffixIcon === undefined);
  let customPopup = $derived(Boolean(popupRender));
  let placeholderText = $derived(typeof placeholder === 'string' || typeof placeholder === 'number'
    ? String(placeholder) : undefined);
  let controlId = $derived(id ?? field?.id ?? `ant-tree-select-${generated}`);
  let internalOpen = $state(untrack(() => defaultOpen));
  let rawOpen = $derived(Boolean(open ?? internalOpen));
  // TreeSelect checks the original tree before filtering. Numeric zero remains displayable.
  const suppressEmpty = $derived(data.length === 0
    && (notFoundContent === null || notFoundContent === false || notFoundContent === ''));
  let visible = $derived(rawOpen && !blocked && !suppressEmpty);
  const hideMultipleQuery = $derived(isMultiple && !rawOpen && autoClear);
  let editorQuery = $derived(canSearch && !hideMultipleQuery ? search : '');
  // A declined opening keeps the local draft. A closed controlled editor shows the selection.
  const showSingleQuery = $derived(!isMultiple && canSearch && !blocked
    && (rawOpen || controlledSearch === undefined && search !== ''));
  let inputValue = $derived(
    isMultiple || showSingleQuery ? editorQuery
      : titleSnippet || Array.isArray(display[0]?.label) ? '' : text(display[0]?.label)
  );
  let mounted = $state(untrack(() => defaultOpen || open === true));
  let popupView = $derived({
    mounted,
    active: visible,
    ...resolveSelectPopupOverride(popupRender, menu)
  });
  let shown = $state(false);
  let focused = $state(false);
  let editorFocused = $state(false);

  /** Supplies the five BaseSelect fields for the selected suffix rendering contract. */
  function readSuffixInfo(opened: boolean, hasFocus: boolean): TreeSelectSuffixInfo {
    return { searchValue: search, open: opened, focused: hasFocus, showSearch: suffixSearch, loading };
  }

  const cancelledKeys = new WeakSet<Event>();
  type EditorKeydown = {
    visible: boolean;
    search: string;
    onKeyDown: typeof onKeyDown;
    removeValue?: TreeSelectRawValue;
    requestedOpen: boolean;
  };
  const editorKeydowns = new WeakMap<KeyboardEvent, EditorKeydown>();
  const forwardedKeys = new WeakSet<Event>();
  const searchKeyLock = createSelectSearchKeyLock();
  let enterLocked = false;
  let defaultRoot = $state<HTMLDivElement>();
  let defaultEditor = $state<HTMLInputElement>();
  let customRoot = $state.raw<{ registration: TreeSelectRootRegistration<RootElement>; }>();
  let customInput = $state.raw<{ registration: TreeSelectInputRegistration<EditorElement>; }>();
  let componentInputWidth = $state<number>();
  let componentInputSuffix = $state<HTMLSpanElement>();
  let rootSlot = $derived(components?.root);
  let inputSlot = $derived(!rootSlot && components?.input);
  let inputOwnProps = $derived(typeof inputSlot === 'object' ? inputSlot.props : undefined);
  let renderRoot = $derived(typeof rootSlot === 'function' ? rootSlot : rootSlot?.render);
  let renderInput = $derived(typeof inputSlot === 'function' ? inputSlot : inputSlot && inputSlot.render);
  let root = $derived(rootSlot ? customRoot && rootNode(customRoot.registration) : defaultRoot);
  let editor = $derived(rootSlot ? undefined : inputSlot
    ? customInput && inputNode(customInput.registration) : defaultEditor);
  let committedControl: ReturnType<typeof readControlState> | undefined;
  let committedClear: ReturnType<typeof readChangeState> | undefined;

  // Native blur can run while Svelte is detaching the field. Read the last committed props.
  $effect(() => { committedControl = readControlState(); });
  // A disabled attribute can blur the editor before the post-update snapshot.
  let editorBlurBlocked = untrack(() => blocked);
  $effect.pre(() => { editorBlurBlocked = blocked; });
  $effect(() => {
    if (!onChange) {
      committedClear = undefined;
      return;
    }

    // Only an effective negative limit rejects the empty selection.
    const rejectsClear = maxCount !== undefined && maxCount < 0 && limit.changeMaxCount !== undefined;
    committedClear = rejectsClear ? undefined : readChangeState();
  });

  let editorAutoFocus = $derived(selectEditorAutofocus(
    autoFocus, attributes.autofocus != null, inputOwnProps
  ));
  const mountFocus = createSelectEditorAutofocus();
  $effect(() => {
    const target = editor;
    const setting = editorAutoFocus;
    const replacement = Boolean(rootSlot);
    untrack(() => mountFocus.commit(target, setting, replacement));
  });
  let editorContainer = $derived(inputSlot && customInput && 'inputElement' in customInput.registration
    ? customInput.registration.nativeElement ?? editor : editor);
  let rootContext = $derived.by(componentRootContext);
  let inputContext = $derived.by(componentInputContext);
  let placeholderQuery = $derived(componentResponsive ? editorQuery : inputValue);
  let hiddenRest = $derived(!tagOverflow.omitted.length || responsiveTags && !clientMounted
    || componentResponsive && !componentOverflow?.restReady);
  let popup = $state<HTMLDivElement>();
  const ownedPopups = new WeakSet<EventTarget>();
  $effect(() => {
    const surface = popup;
    if (!surface) {
      return;
    }

    ownedPopups.add(surface);
    const preserveFocus = on(surface, 'mousedown', preservePopupMouseFocus, { capture: true });
    const releasePress = on(surface, 'mousedown', popupMouseDown);
    return () => {
      releasePress();
      preserveFocus();
    };
  });
  $effect(() => {
    const selector = root;
    if (selector && (onMouseEnter || onMouseLeave)) {
      return connectSelectMouseBoundary(selector, () => popup, onMouseEnter, onMouseLeave);
    }
  });
  let popupAlignment: ReturnType<typeof createTreeSelectAlign> | undefined;
  let popupAlignmentSnapshot: TreeSelectAlignSnapshot | undefined;
  const popupMotion = createPopupCssMotion({
    get visible() { return visible; },
    get name() { return popupMotionName; },
    get enabled() { return tokens.token.motion !== false; },
    get alignment() { return popupAlignment; }
  });
  const popupMotionState = $derived(popupMotion.state);
  let popupPresent = $derived(visible || popupMotionState.present);
  let sourceMotionUsed = $state(untrack(() => Boolean(popupMotionName) && tokens.token.motion !== false));
  let sourceAlignmentUsed = $state(untrack(() => popupAlign !== undefined
    || builtinPlacements !== undefined || config.popupOverflow !== undefined));
  let cachedPopupAlignment = $state.raw<PopupSourceAlign>();
  let legacyPopupClass = $state<string>();
  let popupFlipCache: PopupFlipCache | undefined;
  let sourcePlacements = $derived(treeSelectBuiltinPlacements(config.popupOverflow));
  let alignedPopupClass = $derived(sourceAlignmentUsed || sourceMotionUsed
    ? cachedPopupAlignment && getPopupPlacement(
      builtinPlacements || sourcePlacements,
      cachedPopupAlignment
    )
    : legacyPopupClass);
  $effect(() => {
    if (popupAlign !== undefined || builtinPlacements !== undefined
      || config.popupOverflow !== undefined) {
      sourceAlignmentUsed = true;
    }
    if (popupMotionName && tokens.token.motion !== false) sourceMotionUsed = true;
  });
  $effect(() => {
    if (sourceAlignmentUsed && popup && !semantics.popupHasMaxWidth)
      popup.style.removeProperty('max-width');
  });
  let menuElement = $state<HTMLDivElement>();
  let popupMouseDownTimer: ReturnType<typeof setTimeout> | undefined;
  const anchorWidthVariable = '--ant-tree-select-anchor-width';
  let matchedWidth = $derived(popupMatchSelectWidth ?? config.popupMatchSelectWidth ?? true);
  let itemHeight = $derived(listItemHeight ?? tokens.token.controlHeightSM + tokens.token.paddingXXS);
  let panelVirtual = $derived(matchedWidth !== false && (virtual ?? config.virtual ?? true));
  let popupLayers = $derived([
    componentStyle,
    layer.style,
    `${matchedWidth === true ? 'width' : 'min-width'}:var(${anchorWidthVariable})`,
    !visible ? 'pointer-events:none' : undefined,
    popupMotionState.style,
    semantics.popupRootStyle,
    typeof matchedWidth === 'number' ? [['width', `${matchedWidth}px`]] as const : undefined
  ]);
  const popupStyle = createOverlayStyle(() => popupLayers, anchorWidthVariable, () => visible);
  const portal = createPopupContainer(() => ({
    open: visible,
    reference: root,
    getPopupContainer: getPopupContainer || config.getPopupContainer,
    themeStyle: serializeInlineStyleLayers(popupLayers),
    preserveVariables: [anchorWidthVariable]
  }), () => {
    // Запрос выбора обновляет локальное значение и при фиксированном value.
    void internalValue;
    void search;
    void internalSearch;
    if (!visible) void internalOpen;
  });
  const popupPortalAttributes = portal.prepareAttributes();
  let tree = $state<TreeSelectRef>();
  let treeElement = $state<HTMLDivElement>();
  let active = $state<TreeKey | null>(null);
  let activeDescendant = $state<string>();
  const announcement = $derived.by(() => {
    if (!visible || active === null) {
      return undefined;
    }

    const entry = index.entities.get(String(active));
    if (!entry) {
      return undefined;
    }

    // rc-tree-select announces the literal node.value, independent of the title and fieldNames.
    const value: unknown = Reflect.get(entry.node, 'value');
    return typeof value === 'string' || typeof value === 'number' ? value : '';
  });
  // An undefined local list lets Tree retain its current expansion when control is released.
  let localExpandedKeys = $state.raw(untrack(() => treeDefaultExpandedKeys?.slice()));
  let searchExpanded = $state.raw<TreeKey[]>([]);
  let loaded = $state.raw<TreeKey[]>([]);
  // A controlled list replaces the local load history. Pending loads keep their callbacks.
  $effect.pre(() => {
    if (treeLoadedKeys !== undefined) {
      loaded = [];
    }
  });
  const pendingLoads = new Map<TreeKey, Promise<void>>();
  let panelExpanded = $derived(treeExpandedKeys ?? (search ? searchExpanded : localExpandedKeys));
  let initialized = untrack(() => defaultOpen || open === true);
  function initializePanel() {
    if (!initialized) {
      localExpandedKeys = treeDefaultExpandedKeys?.slice();
      initialized = true;
    }
  }

  // Search can give lazy nodes empty children. Keep them closed in the unseeded
  // panel so clearing the query still requires an explicit expansion to load them.
  function readSearchExpandedKeys() {
    const searchBranches = filteredIndex.ordered.filter(entry => entry.node.children !== undefined);
    if (!loadData || localExpandedKeys !== undefined) {
      return searchBranches.map(entry => entry.key);
    }

    const completed = new Set(treeLoadedKeys ?? loaded);
    const keys: TreeKey[] = [];
    for (const { key } of searchBranches) {
      const original = index.entities.get(String(key));
      const unloaded = original?.children.length === 0 && !completed.has(key);
      if (unloaded && !treeLeaf(original.node, true, false)) {
        continue;
      }
      keys.push(key);
    }
    return keys;
  }

  let previousSearch = '';
  let panelOpened = false;
  let panelSearch: string | undefined;
  let previousProps = untrack(() => ({ value, open, search: controlledSearch }));
  let handledSearchOpen: boolean | undefined;
  $effect(() => () => {
    componentDestroyed = true;
    pendingLoads.clear();
    searchKeyLock.clear();
    clearCloseOnRemoval = clearingSelection && pendingClose?.source === 'clear';
    cancelClose();
    selectorMouseDown?.port1.close();
    selectorMouseDown?.port2.close();
    selectorMouseDown = undefined;
    clearTimeout(popupMouseDownTimer);
  });
  $effect.pre(() => {
    const visible = new Set(tagOverflow.visible.map(item => item.value));
    const input = editor;
    const active = input?.ownerDocument.activeElement;
    if (!input || !active || ![...tagElements].some(([value, node]) =>
      !visible.has(value) && node.contains(active))) {
      return;
    }
    void tick().then(() => {
      if (!input.isConnected || active.isConnected && !active.closest('[inert]')) {
        return;
      }
      const doc = input.ownerDocument;
      if (!doc.activeElement || doc.activeElement === active || doc.activeElement === doc.body
        || doc.activeElement === doc.documentElement) {
        input.focus();
      }
    });
  });
  $effect(() => {
    if (!editor || !responsiveTags || inputSlot) {
      return;
    }
    void editorQuery;
    const input = editor;
    const previous = input.style.width;
    input.style.width = `${measureSelectInput(input)}px`;
    return () => { input.style.width = previous; };
  });
  $effect(() => {
    const input = editor;
    void editorQuery;
    if (!inputSlot || !isMultiple || !input) {
      componentInputWidth = undefined;
      return;
    }
    componentInputWidth = measureSelectInput(input);
  });
  $effect(() => {
    if (!componentResponsive) componentOverflow = undefined;
  });
  $effect(() => {
    if (!componentResponsive || !tagContent || !componentInputSuffix) {
      return;
    }
    const host = tagContent, suffix = componentInputSuffix;
    const overflow = untrack(() => connectTreeSelectComponentOverflow(host, suffix, () => display.length,
      layout => { componentOverflow = layout; }));
    // Static renderers may leave the DOM unchanged as the selection grows.
    $effect(() => {
      void display.length;
      overflow.schedule();
    });
    return overflow.destroy;
  });
  $effect(() => {
    if (!tagContent || !responsiveTags || componentResponsive) {
      return;
    }
    void display;
    void maxTagTextLength;
    void maxTagPlaceholder;
    void renderTag;
    void editorQuery;
    const host = tagContent;
    const suffix = inputSlot ? componentInputSuffix : ':scope > input';
    let disposed = false;
    let disconnect: (() => void) | undefined;
    void tick().then(() => {
      if (!disposed) {
        disconnect = connectSelectTagOverflow(host,
          count => { responsiveCount = count; }, {
            tag: ':scope > [data-tree-choice-tag]', rest: ':scope > [data-tree-choice-rest]',
            input: suffix
          });
      }
    });
    return () => {
      disposed = true;
      disconnect?.();
    };
  });
  // Internal DOM refs survive spread prop updates without bind:ref.
  $effect(() => {
    nativeElement = root;
    return () => { nativeElement = undefined; };
  });
  $effect(() => {
    inputElement = editor;
    return () => { inputElement = undefined; };
  });
  $effect(() => {
    const next = { value, open, search: controlledSearch };
    if (next.value !== previousProps.value)
      internalValue = next.value;
    if (next.open !== previousProps.open) {
      cancelClose();
      internalOpen = Boolean(next.open);
    }
    if (next.search !== previousProps.search) {
      const releasingEmptyQuery = next.search === undefined && previousProps.search === '';
      // A discarded edit resets the keyboard target even when the accepted query stays empty.
      if (releasingEmptyQuery && untrack(() => internalSearch) !== '') {
        panelSearch = undefined;
      }
      internalSearch = next.search ?? '';
    }
    previousProps = next;
  });
  $effect(() => {
    if (blocked)
      internalOpen = false;
  });
  $effect(() => {
    const isOpen = rawOpen;
    if (handledSearchOpen === isOpen) {
      return;
    }
    const resetSearch = handledSearchOpen === undefined || !isOpen;
    handledSearchOpen = isOpen;
    // Upstream mounts with ssrSafeOpen closed even when initial open=true.
    if (resetSearch) {
      untrack(() => {
        if (!isMultiple) searchInput('', false, false);
        // Mount cleanup has already handled the synchronous owner update within the React batch.
        if (!componentDestroyed) handledSearchOpen = rawOpen;
      });
    }
  });
  $effect(() => {
    const nextSearch = search;
    if (nextSearch !== previousSearch && nextSearch) {
      searchExpanded = untrack(readSearchExpandedKeys);
    }
    if (visible) {
      mounted = true;
      untrack(initializePanel);
    }
    previousSearch = nextSearch;
  });
  $effect(() => {
    if (!visible) {
      panelOpened = false;
      return;
    }
    const panel = tree;
    const query = search;
    // Ownership changes can invalidate the target independently of the displayed query.
    void controlledSearch;
    if (!shown || panelOpened && panelSearch === query) {
      return;
    }
    const opening = !panelOpened;
    panelOpened = true;
    panelSearch = query;
    untrack(() => {
      const selected = isMultiple ? undefined : checks.checked[0];
      const next = selected !== undefined && !query ? selected : firstNode(filtered);
      // Tree accounts for the offset when activeKey changes. Reopening with the same key scrolls
      // using ordinary selected-node alignment.
      if (opening && next === active && selected !== undefined) panel?.scrollTo({ key: selected });
      active = next;
    });
  });
  $effect(() => {
    const panel = treeElement?.querySelector('[role="tree"]');
    if (!visible || !panel) {
      activeDescendant = undefined;
      return;
    }
    const update = () => {
      activeDescendant = panel.getAttribute('aria-activedescendant') ?? undefined;
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(panel, { attributes: true, attributeFilter: ['aria-activedescendant'] });
    return () => observer.disconnect();
  });
  $effect(() => {
    if (!visible) {
      popupFlipCache = undefined;
      popupAlignment?.resetFlips();
      if (popupAlignmentSnapshot?.alignment) popupAlignmentSnapshot.alignment.flips = {};
    }
  });
  $effect(() => {
    if (!popupPresent) {
      return;
    }
    if (!popup || !root) {
      return;
    }
    const anchor = root;
    const surface = popup;
    const sourceMode = () => untrack(() => sourceAlignmentUsed || sourceMotionUsed);
    const requestedPlacement = () => untrack(() =>
      placement ?? (config.direction === 'rtl' ? 'bottomRight' : 'bottomLeft'));
    // Track the Source cache from open, including before alignment props are first added live.
    // Native keeps its existing default presentation until the inherited alignment API is used.
    const source = untrack(() => createTreeSelectAlign(
      anchor,
      surface,
      () => untrack(() => ({
        placement: placement ?? (config.direction === 'rtl' ? 'bottomRight' : 'bottomLeft'),
        popupAlign,
        builtinPlacements,
        popupOverflow: config.popupOverflow,
        style: serializeInlineStyleLayers(popupLayers),
        open: visible,
        inMotion: popupMotionState.running,
        renderReady: popupMotionState.renderReady,
        constrainX: !sourceAlignmentUsed,
        motion: popupMotionState,
        onMotionTransitionEnd: event => popupMotion.current?.complete(event.revision),
        container: getPopupContainer || config.getPopupContainer
          ? surface.parentNode as HTMLElement | ShadowRoot : surface.ownerDocument.body
      })),
      popupFlipCache,
      popupAlignmentSnapshot
    ));
    popupAlignment = source;
    let sourceAnchor: ReturnType<typeof createTreeSelectComponentAnchor> | undefined;
    let sourceAnchorRight: boolean | undefined;
    const disconnect = connectPopup(popup, root, {
      get placement() { return requestedPlacement().startsWith('top') ? 'top' : 'bottom'; },
      gap: 4,
      getPosition: (rect, bounds, viewport) => {
        const value = source.position(rect, bounds, viewport);
        return sourceMode() ? value : undefined;
      },
      getAnchorRect: rect => {
        if (sourceMode() || !untrack(() => componentResponsive)) {
          return rect;
        }
        const right = requestedPlacement().endsWith('Right');
        if (!sourceAnchor || sourceAnchorRight !== right) {
          sourceAnchor?.destroy();
          sourceAnchor = createTreeSelectComponentAnchor(anchor, surface, right);
          sourceAnchorRight = right;
        }
        return sourceAnchor.read(rect);
      },
      get align() { return requestedPlacement().endsWith('Right') ? 'right' : 'left'; },
      autoAdjustOverflow: true,
      get maxWidth() {
        return untrack(() => sourceAlignmentUsed || semantics.popupHasMaxWidth ? false : '100vw');
      },
      getAnchorWidth: () => sourceMode() ? source.width : anchor.getBoundingClientRect().width,
      get constrainWidth() { return untrack(() => sourceAlignmentUsed ? false : undefined); },
      get allowOffscreenAnchor() { return untrack(() => sourceAlignmentUsed); },
      get interactive() { return untrack(() => visible); },
      get outsideEvents() { return rootSlot ? 'mouse' : 'mousedown'; },
      outsidePointerPress: isNativeOutsidePress,
      isRelatedTarget: target => Boolean(rootSlot && isPopupFocusWithin(surface, target)),
      dismissOnEscape: event => {
        const started = editorKeydowns.get(event);
        editorKeydowns.delete(event);
        return started?.visible !== false;
      },
      anchorWidthVariable,
      preserveFocus: false,
      applyPosition: value => untrack(() => {
        if (sourceMode()) {
          source.commitFrame(() => popupStyle.position(value, source.style));
        }
        else {
          popupStyle.position(value);
        }
      }),
      onAlign: value => {
        if (sourceMode()) cachedPopupAlignment = value.sourceAlign;
      },
      onPlacement: value => {
        if (!sourceMode()) legacyPopupClass = `${value.startsWith('top') ? 'top' : 'bottom'}${requestedPlacement().endsWith('Right') ? 'Right' : 'Left'}`;
      },
      onVisibilityChange: next => {
        shown = next;
      },
      onDismiss: reason => {
        if (reason === 'escape')
          editor?.focus();
        scheduleClose();
      }
    });
    source.connect(disconnect.forceAlign);
    return () => {
      // Source resets flip history only when closed, including across live root replacement.
      popupFlipCache = source.flips;
      popupAlignmentSnapshot = source.snapshot();
      if (popupAlignment === source) popupAlignment = undefined;
      const nextRoot = customRoot ? rootNode(customRoot.registration) : defaultRoot;
      // A same-popup retarget must keep its native CSS animation and public WAAPI clock alive.
      disconnect(Boolean(nextRoot !== anchor && (!nextRoot || nextRoot.isConnected)
        && popup === surface && popupMotionState.present));
      source.destroy();
      sourceAnchor?.destroy();
    };
  });
  $effect(() => {
    const state = popupMotionState;
    if (sourceAlignmentUsed || visible || shown || !state.running) {
      return;
    }
    const motion = popupMotion.current;
    let active = true;
    // Native hides offscreen triggers. Their cancelled CSS effects cannot finish a closed panel.
    queueMicrotask(() => {
      if (active) motion?.complete(state.revision);
    });
    return () => { active = false; };
  });
  $effect(() => {
    if (!editor) {
      return;
    }
    const input = editor;
    input.setCustomValidity(
      (attributes.required ?? field?.required) && !display.length
        ? config.locale.selectRequiredText ?? 'Please select a value.'
        : ''
    );
    return () => input.setCustomValidity('');
  });
  /** Uses the popup's case folding for both highlighted and keyboard-active nodes. */
  function matchesPanelSearch(node: Data | undefined): boolean {
    const field = searchConfig.treeNodeFilterProp ?? 'value';
    const value: unknown = node === undefined ? undefined : Reflect.get(node, field);
    const label = renderContentSearchText(value);
    return label.toLowerCase().includes(search.toLowerCase());
  }

  function highlightSearchMatch(node: TreeEventNode): boolean {
    if (!search) {
      return false;
    }

    const entry = typeof node.key === 'bigint' ? undefined : index.values.get(node.key);
    return matchesPanelSearch(entry);
  }

  function firstNode(nodes: typeof treeData): TreeKey | null {
    for (const node of nodes) {
      if (Reflect.get(node, 'disabled') || Reflect.get(node, 'selectable') === false)
        continue;
      if (!search || matchesPanelSearch(node)) {
        return treeSelectNodeValue(node, index.fields);
      }
      const child = firstNode(treeSelectChildren(node, index.fields));
      if (child !== null) {
        return child;
      }
    }
    return null;
  }
  function text(label: TreeSelectLabel | undefined): string {
    return Array.isArray(label) ? label.map(text).join('')
      : typeof label === 'function' || typeof label === 'boolean' || label == null ? '' : String(label);
  }
  function tagText(item: TreeSelectLabeledValue): string {
    return text(labelCache.original(item.label) ?? item.value);
  }

  /** Удаление остаётся именованным и для вычисленной подписи без доступного текста. */
  function tagRemoveText(item: TreeSelectLabeledValue): string {
    const label = tagText(item);
    return titleProducer && label === '' ? String(item.value) : label;
  }

  /** Передаёт вычисленные подписи как данные и связывает старый Snippet с узлом. */
  function tagRenderLabel(item: TreeSelectLabeledValue, snippet: Snippet) {
    const label = treeSelectTagText(item.label ?? item.value, maxTagTextLength);
    if (treeTitleRender && index.values.has(item.value)) {
      return titleSnippet ? snippet : label;
    }

    return typeof label === 'function' || Array.isArray(label) ? snippet : label;
  }

  function rootNode(ref: TreeSelectRootRegistration<RootElement>) {
    return 'nativeElement' in ref ? ref.nativeElement : ref;
  }
  function inputNode(ref: TreeSelectInputRegistration<EditorElement>) {
    return 'inputElement' in ref ? ref.inputElement : ref;
  }
  function registerRoot(registration: TreeSelectRootRegistration<RootElement>) {
    const current = { registration };
    customRoot = current;
    return () => { if (customRoot === current) customRoot = undefined; };
  }
  function registerInput(registration: TreeSelectInputRegistration<EditorElement>) {
    const current = { registration };
    customInput = current;
    return () => { if (customInput === current) customInput = undefined; };
  }
  function handleRootFocus(event: FocusEvent & { currentTarget: EventTarget & (RootElement | HTMLDivElement); }) {
    if (event.target instanceof Node && popup?.contains(event.target)) {
      return;
    }
    focused = true;
    if (!blocked) {
      if (showAction?.includes('focus')) {
        requestOpen(true, false, mountFocus.isInitialFocus(event.target) ? false : undefined);
      }
      onFocus?.(event);
    }
  }
  function handleRootBlur(event: FocusEvent & { currentTarget: EventTarget & (RootElement | HTMLDivElement); }) {
    if (event.target instanceof Node && popup?.contains(event.target)) {
      return;
    }

    const state = committedControl ?? (componentDestroyed ? undefined : readControlState());
    if (!state) {
      return;
    }

    const disabled = editorBlurBlocked;
    const target = event.relatedTarget;
    const enteredPopup = target instanceof Node && popup?.contains(target);
    if (state.customSelector || enteredPopup) {
      focused = false;
    }
    resetSearchOnBlur(state, target);

    const notify = state.onBlur;
    if (!disabled) notify?.(event);
    handleBlurWithin(event, disabled);
  }
  function resetSearchOnBlur(state: ReturnType<typeof readControlState>, target: EventTarget | null) {
    if (!state.multiple || !state.query || clearingSelection) {
      return;
    }

    const notify = state.searchConfig.onSearch;
    function reset() {
      internalSearch = '';
      notify?.call(state.searchConfig, '');
    }

    if (state.customSelector || target !== null && !componentDestroyed) {
      reset();
    }
    else if (!componentDestroyed) {
      // A blur with no destination also occurs while the native editor is being detached.
      const owner = state.root;
      queueMicrotask(() => {
        if (!componentDestroyed && owner?.isConnected && root === owner && search === state.query) {
          reset();
        }
      });
    }
  }
  function customRootClick(event: MouseEvent & { currentTarget: EventTarget & RootElement; }) {
    if (isPopupEvent(event)) {
      return;
    }

    if (visible) {
      scheduleClose();
    }
    else {
      requestOpen(true, true);
    }
    onClick?.(event);
  }
  function customRootKeyboard(event: KeyboardEvent & { currentTarget: EventTarget & RootElement; }) {
    const wasOpen = visible;
    const searchLocked = !componentDestroyed && searchKeyLock.observe(Boolean(search));
    if (event.key === 'Enter' || event.key === ' ') {
      if (event.key === 'Enter' || !suffixSearch) event.preventDefault();
      if (!wasOpen) {
        requestOpen(true, true);
      }
      else {
        handleKeyboard(event, true, searchLocked);
      }
    }
    else if (event.key === 'Backspace' && isMultiple && !search && !searchLocked) {
      const last = [...display].reverse().find(item => !item.disabled);
      if (last) choose(last.value, 'selection', false);
    }
    else if (wasOpen) handleKeyboard(event, true, searchLocked);
    onKeyDown?.(event);
  }
  function componentRootContext(): TreeSelectRootContext<RootElement> {
    // Selector metadata and the suffix are resolved before the custom root replaces the field.
    void semantics;
    void authoredSuffix;
    const own = typeof rootSlot === 'object' ? rootSlot.props : undefined;
    const attrs = Object.assign({}, own);
    const generated = {
      ...attributes,
      ...([attributes['aria-describedby'], field?.describedBy].some(Boolean) ? {
        'aria-describedby': [attributes['aria-describedby'], field?.describedBy].filter(Boolean).join(' ')
      } : {}),
      ...(field?.required ? { 'aria-required': attributes['aria-required'] ?? true } : {}),
      ...(field?.invalid ? { 'aria-invalid': true } : {}),
      ...(Object.hasOwn(componentProps, 'name') ? { name } : {}),
      onclick: customRootClick,
      onfocusin: handleRootFocus,
      onfocusout: handleRootBlur,
      onkeydown: customRootKeyboard,
      onkeyup: (event: KeyboardEvent & { currentTarget: EventTarget & RootElement; }) => {
        if (event.key === 'Enter') enterLocked = false;
        onKeyUp?.(event);
      }
    };
    return { attributes: mergeTreeSelectComponentAttributes(attrs, generated,
      own, 'root'), register: registerRoot };
  }
  function handleEditorInput(event: Event & { currentTarget: EventTarget & (EditorElement | HTMLInputElement); }) {
    const next = readSelectEditorText(event.currentTarget, event, editorPaste, tokenSeparators);
    editorPaste = undefined;
    searchInput(next);
  }
  function handleEditorCompositionEnd(
    event: CompositionEvent & { currentTarget: EventTarget & (EditorElement | HTMLInputElement); }
  ) {
    composing = false;
    const input = event.currentTarget;
    const text = input.value;
    // A canceled composition can leave the closed editor's selection label in the input.
    const showsSelection = input === defaultEditor && !isMultiple && !showSingleQuery
      && event.data === '' && text !== '' && text === inputValue;
    searchInput(showsSelection ? search : text, false);
    attributes.oncompositionend?.(event);
  }
  function handleDefaultBeforeInput(event: InputEvent & { currentTarget: EventTarget & HTMLInputElement; }) {
    const input = event.currentTarget;
    attributes.onbeforeinput?.call(input, event);
    if (event.defaultPrevented || componentDestroyed || isMultiple || showSingleQuery || !canSearch
      || !event.inputType?.startsWith('insert')) {
      return;
    }

    // The closed native editor displays the selection. An insertion starts a separate query.
    const label = inputValue;
    if (label && input.value === label) input.setSelectionRange(0, label.length);
  }
  function handleEditorFocus(event: FocusEvent & { currentTarget: EventTarget & (EditorElement | HTMLInputElement); }) {
    focused = true;
    editorFocused = true;
    onfocus?.(event);
  }
  function handleEditorBlur(event: FocusEvent & { currentTarget: EventTarget & (EditorElement | HTMLInputElement); }) {
    editorFocused = false;
    enterLocked = false;
    const notify = committedControl ? committedControl.onblur : componentDestroyed ? undefined : onblur;
    notify?.(event);
  }
  function componentInputContext(): TreeSelectInputContext<EditorElement> {
    const attrs: TreeSelectInputContext<EditorElement>['attributes'] = {};
    const generated = {
      ...attributes, id: controlId,
      class: [`${prefix}-input`, classes.input].filter(Boolean).join(' '),
      style: serializeInlineStyleLayers([css.input, componentInputWidth === undefined ? undefined : `--select-input-width:${componentInputWidth}`]),
      type: 'text', role: 'combobox', tabindex: attributes.tabindex ?? tabIndex,
      autofocus: attributes.autofocus ?? undefined, ...selectEditorAutofocusAttributes(editorAutoFocus),
      autocomplete: attributes.autocomplete || 'new-password',
      disabled: blocked, readonly: !canSearch, value: editorQuery,
      'aria-haspopup': 'tree', 'aria-controls': !popupRender || menuElement ? `${controlId}-list` : undefined,
      'aria-expanded': visible, 'aria-autocomplete': canSearch ? 'list' : 'none',
      'aria-activedescendant': visible && shown && treeElement ? activeDescendant : undefined,
      'aria-invalid': field?.invalid || resolvedStatus === 'error' || attributes['aria-invalid'] || undefined,
      'aria-describedby': [attributes['aria-describedby'], field?.describedBy].filter(Boolean).join(' ') || undefined,
      'aria-required': attributes.required ?? field?.required ?? attributes['aria-required'], 'aria-busy': loading || undefined,
      oninput: handleEditorInput, onkeydown: handleInputKeyDown, onfocus: handleEditorFocus, onblur: handleEditorBlur,
      onpaste: (event: ClipboardEvent & { currentTarget: EventTarget & (EditorElement | HTMLInputElement); }) => {
        editorPaste = captureSelectEditorPaste(event, event.currentTarget);
        attributes.onpaste?.(event);
      },
      oncompositionstart: (event: CompositionEvent & { currentTarget: EventTarget & (EditorElement | HTMLInputElement); }) => {
        composing = true;
        attributes.oncompositionstart?.(event);
      },
      oncompositionend: handleEditorCompositionEnd
    };
    if (typeof inputSlot === 'object') Object.assign(generated, { placeholder: placeholderText });
    return {
      attributes: mergeTreeSelectComponentAttributes(attrs, generated, inputOwnProps, 'input'),
      register: registerInput
    };
  }
  function requestOpen(next: boolean, allowBlocked = false, previousVisible?: boolean) {
    cancelClose();
    if (next && blocked && !allowBlocked || next === (previousVisible ?? visible)) {
      return;
    }
    if (next && !blocked) {
      initializePanel();
      mounted = true;
    }
    portal.notifyVisibilityOwner(next, () => {
      internalOpen = next;
      onOpenChange?.(next);
    });
  }
  function readControlState() {
    return {
      visible, blocked, multiple: isMultiple, customSelector: Boolean(rootSlot || inputSlot),
      customInput: Boolean(inputSlot), root, query: search, searchConfig,
      onBlur, onblur, onOpenChange, onKeyDown
    };
  }
  function readSearchState() {
    return { previousSearch: search, separators: tokenSeparators, config: searchConfig };
  }
  function searchInput(
    next: string,
    isComposing = composing,
    fromTyping = true,
    state = readSearchState()
  ) {
    const input = fromTyping ? editor : undefined;
    const decision = treeSelectTokenSearch(next, {
      previousSearch: state.previousSearch, separators: state.separators, composing: isComposing, fromTyping
    });

    if (!componentDestroyed) {
      internalSearch = decision.search;
      if (decision.open === false) scheduleClose();
    }
    if (decision.notifySearch) state.config.onSearch?.(decision.search);
    if (decision.open === true) openFromSearch();

    if (componentDestroyed || !input) {
      return;
    }
    // The accepted query can differ from the text the browser just inserted.
    if (decision.split || inputSlot || controlledSearch !== undefined || hideMultipleQuery) {
      restoreEditorValue(input);
    }
  }

  function restoreEditorValue(input: NonNullable<typeof editor>) {
    void tick().then(() => {
      if (componentDestroyed || !input.isConnected || input !== editor) {
        return;
      }
      const value = inputSlot ? inputContext.attributes.value : inputValue;
      if (value == null) {
        return;
      }
      const text = String(value);
      if (input.value !== text) input.value = text;
    });
  }
  function openFromSearch() {
    if (!componentDestroyed) {
      requestOpen(true, Boolean(inputSlot));
      return;
    }

    const state = committedControl;
    if (state && !state.visible && (!state.blocked || state.customInput)) {
      const notify = state.onOpenChange;
      notify?.(true);
    }
  }
  function readChangeState() {
    return {
      previous: items, index, labelProp: treeNodeLabelProp, titleRender: treeTitleRender,
      strict: treeCheckStrictly, labeled, multiple: isMultiple, onChange
    };
  }
  function publish(raw: TreeSelectRawValue[], triggerValue?: TreeSelectRawValue) {
    const formatted = treeSelectStrategy(raw, strategy, index);
    const maxForChange = limit.changeMaxCount;
    if (maxForChange && formatted.length > maxForChange) {
      return;
    }

    const state = readChangeState();
    const values = conduction ? formatted : raw;
    const clearSearch = autoClear;
    const { previous, labelProp, titleRender } = state;
    const nextItems = treeSelectLabels(
      raw.map(value => ({ value })),
      state.index,
      labelProp,
      previous,
      titleRender ? (node, fallback) => labelCache.forChange(titleRender, node, fallback) : undefined
    );
    if (!componentDestroyed) {
      internalValue = nextItems;
      if (clearSearch) {
        internalSearch = '';
      }
    }

    notifyChange(values, state, triggerValue);
  }
  function notifyChange(
    values: TreeSelectRawValue[],
    state: ReturnType<typeof readChangeState>,
    triggerValue?: TreeSelectRawValue
  ) {
    const { onChange: notify, previous, titleRender } = state;
    if (!notify) {
      return;
    }

    const selected = values.map(value => ({ value }));
    const halfChecked = state.strict
      ? previous.filter(item => item.halfChecked && !values.includes(item.value))
      : [];
    const records = [...selected, ...halfChecked];
    const returnItems = treeSelectLabels(
      records, state.index, state.labelProp, previous,
      titleRender ? (node, fallback) => labelCache.forChange(titleRender, node, fallback) : undefined
    );
    const returnValue = state.labeled ? returnItems : returnItems.map(item => item.value);
    notify(
      (state.multiple ? returnValue : returnValue[0]) as ValueType,
      state.labeled ? null : returnItems.map(item => item.label),
      { triggerValue }
    );
  }
  function choose(
    raw: TreeSelectRawValue,
    source: 'option' | 'selection' = 'option',
    focusInput = true,
    deferClose = false
  ) {
    const node = index.values.get(raw);
    if (blocked) {
      return;
    }
    if (source === 'option') {
      if (!node || Reflect.get(node, 'disabled') || limit.disabled.has(raw)) {
        return;
      }
      if (checkable) {
        // Rule 2: treeSelectIndex indexes the raw record and Tree entity under the same key.
        const entity = index.entities.get(String(raw));
        if (treeCheckDisabled(entity!.node)) {
          return;
        }
      }
    }

    const multiple = isMultiple;
    const selected = source === 'selection' ? false : !multiple || !checks.checked.includes(raw);
    const notify = selected ? onSelect : onDeselect;
    const notifyCloseOnRemoval = !multiple && !deferClose && visible ? onOpenChange : undefined;
    const next = multiple
      ? toggleTreeSelect(raw, selected, items, checks, conduction, index)
      : [raw];

    publish(next, raw);
    notify?.(raw, node ? { ...node } : undefined);
    if (componentDestroyed) {
      // A mouse selection can complete its close notification without a mounted panel.
      notifyCloseOnRemoval?.(false);
      return;
    }

    if (!multiple) {
      if (deferClose) {
        scheduleClose();
      }
      else {
        requestOpen(false);
      }
    }
    if (focusInput) editor?.focus();
  }
  function customTagMouseDown(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (visible) {
      scheduleClose();
    }
    else {
      requestOpen(true);
    }
  }
  function handleClearMouseDown(event: MouseEvent) {
    event.preventDefault();
    if (!isMultiple && visible) scheduleClose({ source: 'clear' });
  }
  function isPopupEvent(event: Event) {
    // The dispatch path survives a synchronous detach during option selection.
    return event.composedPath().some(target => ownedPopups.has(target));
  }
  function handleSelectorMouseDown(event: MouseEvent & { currentTarget: HTMLDivElement; }) {
    if (isPopupEvent(event)) {
      return;
    }

    pointerOpen(event);
    onMouseDown?.(event);
    if (inputSlot) markSelectorMouseDown();
  }
  function pointerOpen(event: MouseEvent) {
    if (renderTag && event.target instanceof Element
      && event.target.closest('[data-tree-choice-custom-tag]')) {
      return;
    }
    if (blocked || !(event.target instanceof Node)) {
      return;
    }
    if (event.target instanceof Element
      && event.target.closest('[data-ant-tree-choice-selection-item-remove], [data-ant-tree-choice-clear]')) {
      return;
    }
    const wasOpen = visible;
    const onInput = Boolean(editorContainer && (event.target === editorContainer || editorContainer.contains(event.target)));
    if (editorContainer && !onInput) event.preventDefault();
    const preserveOpen = wasOpen && (!isMultiple && canSearch || isMultiple && onInput);
    focus();
    if (preserveOpen) {
      cancelClose();
    }
    else {
      if (wasOpen) {
        scheduleClose();
      }
      // Source batches focus-open and pointer-open as separate requests.
      else if (visible) {
        onOpenChange?.(true);
      }
      else {
        requestOpen(true);
      }
    }
  }
  function scheduleClose(reason?: CloseReason) {
    cancelClose();
    // rc-select useOpen defers false through MessageChannel until after click and close callbacks.
    const channel = new MessageChannel();
    const request = { channel, source: reason?.source };
    pendingClose = request;
    channel.port1.onmessage = () => {
      if (pendingClose !== request) {
        return;
      }
      if (reason?.source === 'blur') {
        closeAfterBlur(reason.owner);
      }
      else {
        requestOpen(false);
      }
    };
    channel.port2.postMessage(null);
  }
  function cancelClose() {
    pendingClose?.channel.port1.close();
    pendingClose?.channel.port2.close();
    pendingClose = undefined;
  }
  function markSelectorMouseDown() {
    selectorMouseDown?.port1.close();
    selectorMouseDown?.port2.close();
    const channel = new MessageChannel();
    selectorMouseDown = channel;
    channel.port1.onmessage = () => {
      if (selectorMouseDown === channel) selectorMouseDown = undefined;
      channel.port1.close();
      channel.port2.close();
    };
    channel.port2.postMessage(null);
  }
  function connectTagElement(node: HTMLElement, value: TreeSelectRawValue) {
    tagElements.set(value, node);
    return () => { if (tagElements.get(value) === node) tagElements.delete(value); };
  }
  function handleClear() {
    if (blocked) {
      return;
    }

    const searchState = readSearchState();
    const previousClear = clearingSelection;
    clearingSelection = true;
    try {
      onClear?.();
      if (!componentDestroyed) editor?.focus();
      publishClear();
      searchInput('', false, false, searchState);
      completeClearClose();
    }
    finally {
      clearingSelection = previousClear;
    }
  }
  function publishClear() {
    // Clear publishes the selection through the current TreeSelect handler after onClear and focus.
    if (!componentDestroyed) {
      publish([]);
    }
    else if (committedClear) {
      notifyChange([], committedClear);
    }
  }
  function completeClearClose() {
    if (!clearCloseOnRemoval) {
      return;
    }

    // Finish the active pointer clear without retaining its delayed close task after removal.
    clearCloseOnRemoval = false;
    const state = committedControl;
    if (state?.visible) {
      const notify = state.onOpenChange;
      notify?.(false);
    }
  }
  function panelSelect(node: TreeEventNode) {
    choose(node.key as TreeSelectRawValue);
  }
  function expandPanel(keys: TreeKey[]) {
    localExpandedKeys = keys;
    searchExpanded = keys;
    onTreeExpand?.(keys);
  }
  function panelNode(node: TreeEventNode): TreeEventNode<Data> {
    const { key, expanded, selected, checked, halfChecked, loaded, loading, pos, active,
      dragOver, dragOverGapTop, dragOverGapBottom } = node;
    return {
      ...(filteredIndex.values.get(key as TreeSelectRawValue) ?? index.values.get(key as TreeSelectRawValue)),
      key, expanded, selected, checked, halfChecked, loaded, loading, pos, active,
      dragOver, dragOverGapTop, dragOverGapBottom
    } as TreeEventNode<Data>;
  }

  /** Maps truthy authored graphics onto Tree while retaining its fallback for other values. */
  function panelNodeGraphics(data: Data): Pick<TreeBasicDataNode, 'icon' | 'switcherIcon'> {
    const icon = Reflect.get(data, 'icon') as TreeSelectNodeIcon<Data>;
    const switcher = Reflect.get(data, 'switcherIcon') as TreeSelectNodeIcon<Data>;
    const graphics: Pick<TreeBasicDataNode, 'icon' | 'switcherIcon'> = {};
    if (icon) {
      graphics.icon = adaptPanelGraphic(icon, panelNodeIcon, panelNode);
    }
    if (switcher) {
      graphics.switcherIcon = adaptPanelGraphic(switcher, panelNodeSwitcher, panelSwitcherNode);
    }
    return graphics;
  }

  /** Calls the producer from Tree's render so a false node switcher result hides the whole control. */
  function adaptPanelGraphic(
    graphic: TreeSelectNodeIcon<Data>,
    authored: Snippet<[TreeEventNode]>,
    original: (node: TreeEventNode) => TreeEventNode<Data>
  ): TreeIconContent {
    if (typeof graphic === 'object' && graphic !== null && 'render' in graphic) {
      return { render: node => graphic.render(original(node)) };
    }
    return authored;
  }

  /** Keeps the computed leaf flag when reattaching the original TreeSelect row data. */
  function panelSwitcherNode(node: TreeEventNode): TreeEventNode<Data> {
    return { ...panelNode(node), isLeaf: node.isLeaf };
  }

  function loadPanel(node: TreeEventNode) {
    if (componentDestroyed) {
      return Promise.resolve();
    }
    const { key } = node;
    const pending = pendingLoads.get(key);
    if (pending) {
      return pending;
    }

    // Filtering can replace the Tree with the empty view before the request settles.
    const notify = onTreeLoad;
    const response = loadData?.(panelNode(node));
    const request = Promise.resolve(response).then(
      () => completePanelLoad(key, notify)
    ).finally(() => {
      pendingLoads.delete(key);
    });
    if (!componentDestroyed) {
      pendingLoads.set(key, request);
    }
    return request;
  }

  function completePanelLoad(key: TreeKey, notify: TreeSelectProps['onTreeLoad']) {
    if (componentDestroyed) {
      return;
    }
    const keys = appendLoadedTreeKey(treeLoadedKeys ?? loaded, key);
    notify?.(keys);

    if (!componentDestroyed && treeLoadedKeys === undefined) {
      loaded = keys;
    }
  }
  function preserveEditorFocus(event: MouseEvent) {
    if (event.target === popup) {
      return false;
    }

    // Upstream OptionList cancels mousedown inside Tree but allows it on popup padding.
    if (componentResponsive && event.target instanceof Node
      && !(treeElement ?? menuElement)?.contains(event.target)) {
      return false;
    }
    // The scrollbar itself retains focus while handling mousedown.
    return !(event.target instanceof Element && event.target.closest('.ant-tree-list-scrollbar'));
  }
  function preservePopupMouseFocus(event: MouseEvent) {
    // Defer focus preservation to mousedown so other fields receive the compatibility event.
    const menuPress = menuElement && event.composedPath().includes(menuElement);
    if ((menuPress || !customPopup && !onMouseDown) && preserveEditorFocus(event)) {
      event.preventDefault();
    }
  }
  function popupMouseDown(event: MouseEvent & { currentTarget: HTMLDivElement; }) {
    // rc-select attaches the press handler to the popup content, inside the padded shell.
    if (!visible || event.target === event.currentTarget) {
      return;
    }

    cancelClose();
    onMouseDown?.(event);
    if (popup !== event.currentTarget || !event.currentTarget.isConnected) {
      return;
    }

    clearTimeout(popupMouseDownTimer);
    popupMouseDownTimer = setTimeout(() => { popupMouseDownTimer = undefined; }, 0);
  }
  function hasOwnedFocus(element: HTMLElement) {
    const target = getPopupActiveElement(element);
    const popupTarget = popup && getPopupActiveElement(popup);
    return target && element.contains(target) || popupTarget && popup?.contains(popupTarget);
  }
  function closeAfterBlur(element: HTMLElement) {
    // Focus can return before the deferred close runs, including in a popup owned by this selector.
    if (componentDestroyed || !element.isConnected || root !== element || hasOwnedFocus(element)) {
      cancelClose();
      return;
    }

    requestOpen(false);
  }
  function handleBlurWithin(event: FocusEvent, disabled = editorBlurBlocked) {
    if (componentDestroyed) {
      return;
    }
    const element = committedControl ? committedControl.root : root;
    if (!element) {
      return;
    }

    if (event.relatedTarget instanceof Node
      && (element.contains(event.relatedTarget)
        || popup?.contains(
          event.relatedTarget
        ))) {
      return;
    }
    const mouseDownInPopup = popupMouseDownTimer !== undefined || selectorMouseDown !== undefined;
    queueMicrotask(() => {
      if (componentDestroyed || !element.isConnected || root !== element) {
        return;
      }
      if (hasOwnedFocus(element)) {
        return;
      }
      focused = false;
      if (!disabled) field?.onBlur();
      if (componentDestroyed || mouseDownInPopup) {
        return;
      }
      if (visible) {
        scheduleClose({ source: 'blur', owner: element });
      }
      else {
        closeAfterBlur(element);
      }
    });
  }
  function handleInputKeyDown(event: KeyboardEvent & { currentTarget: EventTarget & (EditorElement | HTMLInputElement); }) {
    if (componentDestroyed) {
      return;
    }

    const nativeCancelled = inputSlot ? treeSelectNativeKeyCancelled(event, onkeydown)
      : (onkeydown?.(event), event.defaultPrevented);
    if (componentDestroyed) {
      return;
    }

    const wasBlocked = blocked;
    const cancelled = nativeCancelled || event.isComposing || wasBlocked && !inputSlot;
    if (cancelled) cancelledKeys.add(event);
    const started: EditorKeydown = { visible, search, onKeyDown, requestedOpen: false };
    if (!cancelled && event.key === 'Backspace' && isMultiple && !started.search) {
      started.removeValue = display.findLast(item => !item.disabled)?.value;
    }
    editorKeydowns.set(event, started);

    const directTextarea = Boolean(inputSlot && customInput
      && !('inputElement' in customInput.registration) && editor instanceof HTMLTextAreaElement);
    if (!cancelled && !directTextarea && started.visible && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
    }
    onInputKeyDown?.(event);
    if (componentDestroyed) {
      return;
    }
    if ((!wasBlocked && blocked) || (directTextarea && !started.visible
      && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key))) {
      cancelledKeys.add(event);
      return;
    }
    if (cancelled || event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }
    // rc-select opens the field on an allowed key before the root handler runs.
    if (event.key && !/^F(?:[1-9]|1[0-2])$/.test(event.key)
      && event.code !== 'Semicolon' && event.code !== 'Equal'
      && !['Escape', 'Shift', 'Backspace', 'Tab', 'Meta', 'OS', 'Alt', 'Control', 'CapsLock',
        'ContextMenu', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      started.requestedOpen = !visible;
      requestOpen(true, Boolean(inputSlot));
    }
  }
  function handleKeyDown(event: KeyboardEvent & { currentTarget: EventTarget & (RootElement | HTMLDivElement); }) {
    if (forwardedKeys.has(event)) {
      return;
    }

    const started = editorKeydowns.get(event);
    // The document listener also needs to know if Escape started with the editor closed.
    if (event.key !== 'Escape' || started?.visible !== false) editorKeydowns.delete(event);
    const notify = started ? started.onKeyDown : committedControl?.onKeyDown;
    const cancelled = cancelledKeys.delete(event);
    if (componentDestroyed) {
      if (started && !cancelled && event.key === 'Enter') event.preventDefault();
      notify?.(event);
      return;
    }

    if (event.target === editor && !cancelled && !event.isComposing && (!blocked || inputSlot)) {
      const wasOpen = started?.visible ?? visible;
      if (inputSlot && !wasOpen && started?.requestedOpen && visible
        && (event.key === 'Enter' || event.key === ' ')) {
        onOpenChange?.(true);
      }
      if (!componentDestroyed) {
        const searchLocked = searchKeyLock.observe(Boolean(started?.search ?? search));
        handleKeyboard(event, wasOpen, searchLocked, started);
      }
    }
    const rootNotify = started || componentDestroyed ? notify : onKeyDown;
    rootNotify?.(event);
  }
  function handleKeyboard(event: KeyboardEvent, wasOpen: boolean, searchLocked: boolean, started?: EditorKeydown) {
    if (event.key === 'Escape') {
      if (wasOpen && visible) {
        event.preventDefault();
        event.stopPropagation();
        scheduleClose();
      }
      return;
    }
    if (event.key === 'Backspace' && !searchLocked) {
      const removeValue = started ? started.removeValue
        : isMultiple && !search ? display.findLast(item => !item.disabled)?.value : undefined;
      if (removeValue !== undefined) {
        if (!event.ctrlKey && !event.metaKey && !event.altKey) event.preventDefault();
        choose(removeValue, 'selection');
      }
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!wasOpen) {
        requestOpen(true, Boolean(inputSlot));
        return;
      }
      if (enterLocked) {
        return;
      }
      enterLocked = true;
      const node = treeElement?.isConnected && active !== null && index.values.get(active as TreeSelectRawValue);
      if (node && Reflect.get(node, 'selectable') !== false)
        choose(active as TreeSelectRawValue, 'option', true, true);
      return;
    }
    if (event.key === ' ') {
      if (!canSearch) event.preventDefault();
      if (!wasOpen) requestOpen(true);
      return;
    }
    if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      if (!wasOpen) {
        // The editor handles opening keys. This key can navigate only a tree that was already open.
        return;
      }

      event.preventDefault();
      const forwarded = new KeyboardEvent('keydown', {
        key: event.key, bubbles: true, cancelable: true, composed: true
      });
      forwardedKeys.add(forwarded);
      treeElement?.querySelector('[role="tree"]')?.dispatchEvent(forwarded);
    }
  }
  export function focus(options?: FocusOptions) {
    const ref = rootSlot ? customRoot?.registration : inputSlot ? customInput?.registration : undefined;
    if (ref && 'nativeElement' in ref && ref.focus) {
      ref.focus(options);
    }
    else if (ref && 'inputElement' in ref && ref.focus) {
      ref.focus(options);
    }
    else {
      (rootSlot ? root : editor)?.focus(options);
    }
  }
  export function blur() {
    const ref = rootSlot ? customRoot?.registration : inputSlot ? customInput?.registration : undefined;
    if (ref && 'nativeElement' in ref && ref.blur) {
      ref.blur();
    }
    else if (ref && 'inputElement' in ref && ref.blur) {
      ref.blur();
    }
    else {
      (rootSlot ? root : editor)?.blur();
    }
  }
  export function scrollTo(settings?: TreeScrollConfig | null) {
    if (!tree) {
      return;
    }
    if (visible && shown && listHeight) {
      tree.scrollTo(settings);
      return;
    }

    // A hidden panel can accept an expansion key while retaining its scroll position.
    if (panelExpanded === undefined && settings && typeof settings === 'object'
      && 'key' in settings && settings.autoExpand) {
      tree.scrollTo({ key: settings.key, autoExpand: true });
    }
  }
</script>
<style>
  [data-ant-tree-choice-control] {
    display:flex;
    align-items:center;
    width:100%;
    position:relative;
  }
  [data-ant-tree-choice-content] {
    min-width:0;
    position:relative;
  }
  [data-ant-tree-choice-control]:focus-within {
    outline:2px solid var(--ant-color-primary);
    outline-offset:2px;
  }
  [data-ant-tree-choice-control][data-ant-tree-choice-source-theme] { align-items:flex-start; }
  [data-ant-tree-choice-control][data-ant-tree-choice-source-theme]:focus-within {
    outline:0;
    outline-offset:0;
  }
  [data-ant-tree-choice-control] [data-ant-tree-choice-input] {
    position:relative;
    inset:auto;
    width:100%;
    min-width:0;
    padding:0;
    border:0;
    outline:0;
    background:transparent;
    color:inherit;
    font:inherit;
    line-height:inherit;
    cursor:inherit;
  }
  [data-ant-tree-choice-input]::placeholder { color:transparent; }
  .placeholder {
    position:absolute;
    inset-inline-start:0;
    max-width:100%;
    pointer-events:none;
  }
  [data-ant-tree-choice-multiple] {
    height:auto;
    min-height:var(--ant-native-tree-choice-height);
  }
  [data-ant-tree-choice-component-responsive] {
    display:inline-flex;
    min-height:0;
  }
  [data-ant-tree-choice-component-responsive] [data-ant-tree-choice-input-suffix] {
    display:block;
    line-height:1;
    max-width:calc(100% - 4px);
  }
  [data-ant-tree-choice-component-responsive] .measure-tag {
    height:0;
    overflow-y:hidden;
    opacity:0;
    visibility:visible;
    inset-block-start:auto;
    inset-inline-start:auto;
  }
  [data-ant-tree-choice-component-responsive] [data-ant-tree-choice-selection-item] { max-width:none; }
  [data-ant-tree-choice-component-responsive] .custom-tag {
    display:inline;
    max-width:none;
  }
  [data-ant-tree-choice-multiple] [data-ant-tree-choice-content] { gap:0; }
  [data-ant-tree-choice-multiple] [data-ant-tree-choice-input] {
    flex:1 1 60px;
    width:60px;
    min-width:40px;
    max-width:100%;
  }
  [data-ant-tree-choice-source-theme][data-ant-tree-choice-multiple] [data-ant-tree-choice-input] { line-height:calc(var(--ant-select-internal_fixed_item_margin) * 2 + var(--ant-native-tree-choice-multi-item-height)); }
  [data-ant-tree-choice-multiple] [data-ant-tree-choice-selection-item] {
    flex:none;
    box-sizing:border-box;
    max-width:100%;
    min-width:0;
  }
  [data-ant-tree-choice-source-theme][data-ant-tree-choice-multiple] [data-ant-tree-choice-selection-item] { max-width:calc(100% - var(--ant-select-internal_fixed_item_margin) * 2); }
  [data-ant-tree-choice-selection-item-remove],.clear {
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
  }
  .default-suffix { pointer-events:none; }
  [data-ant-tree-choice-control]:not([data-ant-tree-choice-source-theme]) > .suffix { order:1; }
  [data-ant-tree-choice-source-theme] .clear {
    display:inline-block;
    margin-inline-end:0;
    color:var(--ant-color-text-quaternary);
  }
  [data-ant-tree-choice-source-theme] .clear:hover { color:var(--ant-color-icon); }
  .clear:focus-visible { opacity:1; }
  [data-ant-tree-choice-source-theme]:has(.clear):hover .suffix,[data-ant-tree-choice-source-theme]:has(.clear:focus-visible) .suffix { opacity:0; }
  .single-snippet {
    position:absolute;
    pointer-events:none;
    inset-inline-start:0;
  }
  .measure-tag {
    position:absolute;
    inset-block-start:0;
    inset-inline-start:0;
    visibility:hidden;
    pointer-events:none;
  }
  .custom-tag {
    display:inline-flex;
    flex:none;
    min-width:0;
    max-width:100%;
  }
  [data-ant-tree-choice-input-suffix] {
    display:inline-flex;
    flex:none;
    min-width:0;
    max-width:100%;
  }
  [data-ant-tree-choice-responsive] [data-ant-tree-choice-input] {
    flex:0 0 auto;
    min-width:4px;
  }
  .popup {
    position:fixed;
    margin:0;
    border:0;
    overflow:visible;
  }
  .popup-body > [aria-live="assertive"] {
    width:0;
    height:0;
    display:flex;
    overflow:hidden;
    opacity:0;
    border:0;
    padding:0;
    margin:0;
  }
  /* Let the tree's mouse press handler retain editor focus over a disabled checkbox. */
  .popup-body > :global([data-ant-tree-root]) :global(button[data-ant-tree-checkbox]:disabled) {
    pointer-events:none;
  }
  [data-ant-tree-choice-selection-item-disabled] { color:var(--ant-select-multiple-item-color-disabled); }
  [data-ant-tree-choice-source-theme] [data-ant-tree-choice-selection-item-disabled] { color:inherit; }
  [data-ant-tree-choice-selection-item-remove]:focus-visible,.clear:focus-visible { outline:2px solid var(--ant-color-primary); }
  @media (hover:none) {
    [data-ant-tree-choice-source-theme]:has(.clear) .suffix { opacity:0; }
  }
</style>
{#snippet removeGlyph()}<Icon name="close" iconName="close" />{/snippet}
{#snippet labelNode(item: TreeSelectLabeledValue, tag = false)}
  {@const node = index.values.get(item.value)}
  {#if titleSnippet && node}
    {@render titleSnippet(node)}
  {:else}
    {@const label = item.label ?? item.value}
    <TreeTitle value={tag ? treeSelectTagText(label, maxTagTextLength) : label} node={node ?? {}} />
  {/if}
{/snippet}
{#snippet restLabel()}
  {#if typeof maxTagPlaceholder === 'function'}{#each omittedTags.pending as binding (binding)}
    <SelectLabelBinding {...binding} />{/each}{@render maxTagPlaceholder(omittedTags.records)}
  {:else if maxTagPlaceholder == null}+ {tagOverflow.omitted.length} ...
  {:else if isSelectTagPlaceholderProducer(maxTagPlaceholder)}<RenderContent value={tagView.label} />
  {:else}<TreeTitle value={maxTagPlaceholder} node={{}} />{/if}
{/snippet}
{#snippet customTag(info: Extract<TreeSelectTagInfo, { isMaxTag: false }>, item: TreeSelectLabeledValue)}
  {#if typeof renderTag === 'function'}{@render renderTag(info)}
  {:else if renderTag}
    {@const { value, index, disabled, closable, onClose } = info}
    {@const label = tagRenderLabel(item, info.label)}
    <RenderContent value={renderTag.render({ label, value, index, disabled, closable, onClose, isMaxTag: false })} />
  {/if}
{/snippet}
{#snippet panelTitle(node:TreeDataNode)}
  {@const original = typeof node.key === 'bigint' ? undefined : filteredIndex.values.get(node.key)}
  {#if original}
    {#if titleSnippet}
      {@render titleSnippet(original)}
    {:else if titleProducer}
      <RenderContent value={titleProducer.render(original)} />
    {/if}
  {/if}
{/snippet}
{#snippet panelNodeIcon(node: TreeEventNode)}
  {@const original = panelNode(node)}
  <TreeTitle value={Reflect.get(original, 'icon') as TreeTitleContent<TreeEventNode<Data>>}
    node={original} />
{/snippet}
{#snippet panelNodeSwitcher(node: TreeEventNode)}
  {@const original = panelSwitcherNode(node)}
  <TreeTitle value={Reflect.get(original, 'switcherIcon') as TreeTitleContent<TreeEventNode<Data>>}
    node={original} />
{/snippet}
{#snippet menu()}
  <div class="popup-body" role="presentation" bind:this={menuElement}>
    {#if filtered.length && announcement !== undefined}
      <span aria-live="assertive">{announcement}</span>
    {/if}
    {#if filtered.length}<Tree prefixCls="ant-tree" motion={false} _themeStyle={componentStyle} _componentConfig={false} _nodeDisabled={node => limit.disabled.has(node.key as TreeSelectRawValue)} _clearActiveOnMouseMove bind:this={tree} bind:nativeElement={treeElement} treeData={filteredIndex.data} id={`${controlId}-list`} class={treeSelectTheme.className && 'ant-tree-select-source-tree'}
      height={listHeight} {itemHeight} itemScrollOffset={listItemScrollOffset} virtual={panelVirtual} onScroll={onPopupScroll}
      classNames={{ item: classes.popup.item, itemTitle: classes.popup.itemTitle, itemSwitcher: classes.popup.itemSwitcher }}
      styles={{ item: css.popup.item, itemTitle: css.popup.itemTitle, itemSwitcher: css.popup.itemSwitcher }}
      aria-label={attributes['aria-label'] ?? placeholderText ?? config.locale.searchText}
      focusable={false} multiple={isMultiple} checkable={checkable} checkStrictly
      checkedKeys={{ checked: checks.checked, halfChecked: checks.halfChecked }} selectedKeys={checkable ? [] : checks.checked}
      expandedKeys={panelExpanded} defaultExpandAll={treeDefaultExpandAll} expandAction={treeExpandAction}
      activeKey={active} onActiveChange={key => {
        active = key;
      }} onSelect={(_keys, info) => panelSelect(info.node)} onCheck={(_keys, info) => panelSelect(info.node)} onExpand={expandPanel} loadedKeys={treeLoadedKeys ?? loaded}
      loadData={visible && !search && loadData ? loadPanel : undefined} {showLine} showIcon={Boolean(treeIcon)} switcherIcon={switcher} titleRender={treeTitleRender ? panelTitle : undefined} filterTreeNode={highlightSearchMatch} />
    {:else}<div id={`${controlId}-list`} role="listbox" class={`${prefix}-empty`}>
      {#snippet nativeEmpty()}{config.locale.emptyText}{/snippet}
      <RenderEmpty componentName="TreeSelect" local={notFoundContent} fallback={nativeEmpty} />
    </div>{/if}
  </div>
{/snippet}
{#snippet controlPlaceholder()}
  <div class={['placeholder', `${prefix}-placeholder`, classes.placeholder]}
    style={serializeInlineStyleLayers([placeholderQuery ? 'visibility:hidden' : undefined, css.placeholder])}
    aria-hidden={placeholderText !== undefined || undefined}><RenderContent value={placeholder} /></div>
{/snippet}
{#if selectPrefixCss}<ThemeScopeStyle
  css={selectPrefixCss} scope={`tree-select-control-prefix:${prefix}:${rootPrefix}`} />{/if}{#if treePrefixCss}<ThemeScopeStyle
  css={treePrefixCss} scope={`tree-select-prefix:${treePrefix}:${rootPrefix}`} />{/if}{#if popupMotionCss}<ThemeScopeStyle
  css={popupMotionCss} scope={`tree-select-popup-motion:${prefix}:${rootPrefix}`} />{/if}{#if renderRoot}
  {#if name ?? field?.name}{#each display as item(item.value)}<input type="hidden"
    name={name ?? field?.name} value={String(item.value)} disabled={blocked} />{/each}{/if}<TreeSelectComponentScope>{@render renderRoot(rootContext)}</TreeSelectComponentScope>
{:else}
<div data-ant-tree-choice-control data-ant-select-prefix={prefix} data-ant-select-root-prefix={rootPrefix}
  data-ant-select-icon-prefix={customIconPrefix}
  data-ant-tree-select-prefix={treePrefix} data-ant-tree-select-root-prefix={rootPrefix}
  data-ant-tree-choice-source-theme={Boolean(selectTheme.className) || undefined}
  data-ant-tree-choice-multiple={isMultiple || undefined}
  data-ant-tree-choice-responsive={responsiveTags || undefined}
  data-ant-tree-choice-component-responsive={componentResponsive || undefined}
  style:--ant-native-tree-choice-height={`var(--${privateNamespace}-select-height)`}
  style:--ant-native-tree-choice-multi-item-height={`var(--${privateNamespace}-select-multi-item-height)`}
  bind:this={defaultRoot} role="presentation" onmousedown={handleSelectorMouseDown}
  onclick={event => {
    if (!isPopupEvent(event)) onClick?.(event);
  }}
  onkeydown={handleKeyDown} onkeyup={event => {
    if (event.key === 'Enter') enterLocked = false;
    onKeyUp?.(event);
  }} onfocusin={handleRootFocus} onfocusout={handleRootBlur} dir={config.direction}
  style={serializeInlineStyleLayers([componentStyle, css.root])} class={[
      `${prefix} ant-select-css-var ant-tree-select-css-var`,
      selectTheme.className,
      selectTheme.className && `${prefix}-source-theme`,
      selectTheme.className && canSearch && `${prefix}-show-search`,
      showArrow && `${prefix}-show-arrow`,
      canClear && `${prefix}-allow-clear`,
      loading && `${prefix}-loading`,
      `${prefix}-${appearance}`,
      isMultiple ? `${prefix}-multiple` : `${prefix}-single`,
      visible && `${prefix}-open`,
      focused && `${prefix}-focused`,
      blocked && `${prefix}-disabled`,
      resolvedSize === 'small' && `${prefix}-sm`,
      resolvedSize === 'large' && `${prefix}-lg`,
      resolvedStatus && `${prefix}-status-${resolvedStatus}`,
      feedback.hasFeedback && `${prefix}-has-feedback`,
      feedback.isFormItemInput && `${prefix}-in-form-item`,
      config.direction === 'rtl' && `${prefix}-rtl`,
      compactClasses(prefix, config.direction, compact),
      className,
      rootClassName,
      classes.root
    ]}>
  {#if name??field?.name}{#each display as item(item.value)}<input type="hidden" name={name ?? field?.name} value={String(item.value)} disabled={blocked} />{/each}{/if}
  {#if leading}<div class={[`${prefix}-prefix`, classes.prefix]} style={css.prefix}><RenderContent value={leading} /></div>{/if}
  <div data-ant-tree-choice-content class={[`${prefix}-content`,
    inputSlot && !isMultiple && hasSelectDisplayContent(display[0]?.label) && `${prefix}-content-has-value`,
    inputSlot && !isMultiple && canSearch && search && `${prefix}-content-has-search-value`, classes.content]}
    style={css.content} bind:this={tagContent}>
    {#if !display.length && (!isMultiple || !placeholderQuery)}
      {#if componentResponsive}<div data-tree-choice-overflow-prefix style:order={-1}
        class={[`${prefix}-content-item`, `${prefix}-content-item-prefix`]}>{@render controlPlaceholder()}</div>
      {:else}{@render controlPlaceholder()}{/if}
    {/if}
    {#if isMultiple}{#if placeholderProducer}{#each omittedTags.pending as binding (binding)}
      <SelectLabelBinding {...binding} />{/each}{/if}{#each tagView.tags as item, index(item.value)}
      {@const hidden = responsiveTags && (!clientMounted || !visibleTagKeys.has(item.value))}
      {#snippet tagLabel()}{@render labelNode(item, true)}{/snippet}
      {#snippet choiceItem()}
      <span data-ant-tree-choice-selection-item={!renderTag || undefined}
        data-ant-tree-choice-selection-item-disabled={!renderTag && (blocked || item.disabled) || undefined}
        data-tree-choice-tag={!componentResponsive && responsiveTags || undefined}
        data-tree-choice-custom-tag={renderTag ? '' : undefined}
        class={[renderTag ? 'custom-tag' : `${prefix}-selection-item`, !componentResponsive && hidden && 'measure-tag',
          !renderTag && (blocked || item.disabled) && `${prefix}-selection-item-disabled`, !renderTag && classes.item]}
        style={renderTag ? undefined : css.item}
        title={renderTag ? undefined : tagText(item)} role="presentation"
        onmousedown={renderTag ? customTagMouseDown : undefined}
        aria-hidden={!componentResponsive && hidden || undefined} inert={!componentResponsive && hidden}
        {@attach node => connectTagElement(node, item.value)}>
        {#if renderTag}{@render customTag({
          label: tagLabel, value: item.value, index, disabled: item.disabled,
          closable: !blocked && !item.disabled, isMaxTag: false,
          onClose: event => {
            event?.stopPropagation();
            choose(item.value, 'selection', false);
          }
        }, item)}{:else}
          <span class={[`${prefix}-selection-item-content`, classes.itemContent]} style={css.itemContent}>{@render tagLabel()}</span>{#if !blocked && !item.disabled}
            {@const tagIcon = resolveSelectTagRemoveIcon(removeIcon, removeGlyph)}
            <button type="button" data-ant-tree-choice-selection-item-remove
              class={[`${prefix}-selection-item-remove`, classes.itemRemove]} style={css.itemRemove}
              aria-label={`${config.locale.removeText ?? 'Remove'} ${tagRemoveText(item)}`}
              onpointerdown={event => event.preventDefault()} onclick={() => choose(item.value, 'selection')}>
              {#if tagIcon.fallback}
                <span class={selectRemoveFallbackClass(prefix, classes.itemRemove)}>
                  <RenderContent value={tagIcon.content} />
                </span>
              {:else}<RenderContent value={tagIcon.content} />{/if}
            </button>{/if}
        {/if}
      </span>
      {/snippet}
      {#if componentResponsive}<div data-tree-choice-tag class={[`${prefix}-content-item`, hidden && 'measure-tag']}
        style:order={index} aria-hidden={hidden || undefined} inert={hidden}>{@render choiceItem()}</div>
      {:else}{@render choiceItem()}{/if}
    {/each}
    {#if tagOverflow.omitted.length || responsiveTags && display.length}
      {#snippet restItem()}
      <span data-ant-tree-choice-selection-item={!renderTag || undefined}
        data-tree-choice-rest={!componentResponsive && responsiveTags || undefined}
        data-tree-choice-custom-tag={renderTag ? '' : undefined}
        class={[`${prefix}-selection-overflow-item-rest`,
          renderTag ? 'custom-tag' : `${prefix}-selection-item`, !renderTag && classes.item,
          !componentResponsive && hiddenRest && 'measure-tag']}
        style={renderTag ? undefined : css.item}
        title={renderTag ? undefined : placeholderTitle} role="presentation"
        onmousedown={renderTag ? customTagMouseDown : undefined}
        aria-hidden={!componentResponsive && hiddenRest || undefined}
        inert={!componentResponsive && hiddenRest}>
        {#if typeof renderTag === 'function'}{@render renderTag({
          label: restLabel, isMaxTag: true, disabled: false, closable: false
        })}{:else if renderTag}<RenderContent value={tagView.summary} />
        {:else}<span class={[`${prefix}-selection-item-content`, classes.itemContent]} style={css.itemContent}>{@render restLabel()}</span>{/if}
      </span>
      {/snippet}
      {#if componentResponsive}<div data-tree-choice-rest
        class={[`${prefix}-content-item`, `${prefix}-content-item-rest`, hiddenRest && 'measure-tag']}
        style:order={hiddenRest ? Number.MAX_SAFE_INTEGER : (componentOverflow?.omittedStart ?? 1) - 1}
        aria-hidden={hiddenRest || undefined} inert={hiddenRest}>{@render restItem()}</div>
      {:else}{@render restItem()}{/if}
    {/if}
    {:else if renderInput && display[0]}<span style:visibility={canSearch && search ? 'hidden' : undefined}>{@render labelNode(display[0])}</span>
    {:else if !showSingleQuery && (titleSnippet || typeof display[0]?.label==='function' || Array.isArray(display[0]?.label)) && display[0]}<span class="single-snippet">{@render labelNode(display[0])}</span>{/if}
    {#if renderInput}{#if isMultiple}<span data-ant-tree-choice-input-suffix
      class={componentResponsive ? `${prefix}-content-item ${prefix}-content-item-suffix` : undefined}
      style:order={componentResponsive ? (componentOverflow?.omittedStart ?? 1) - 1 : undefined}
      bind:this={componentInputSuffix}><TreeSelectComponentScope>{@render renderInput(inputContext)}</TreeSelectComponentScope></span>
    {:else}<TreeSelectComponentScope>{@render renderInput(inputContext)}</TreeSelectComponentScope>{/if}{:else}
    <input {...attributes} bind:this={defaultEditor} id={controlId} data-ant-tree-choice-input class={[`${prefix}-input`, classes.input]} style={css.input} type="text" role="combobox" tabindex={attributes.tabindex ?? tabIndex}
      {...selectEditorAutofocusAttributes(editorAutoFocus)}
      aria-haspopup="tree" aria-controls={!popupRender || menuElement ? `${controlId}-list` : undefined} aria-expanded={visible} aria-autocomplete={canSearch ? 'list' : 'none'} aria-activedescendant={visible && shown && treeElement ? activeDescendant : undefined} aria-invalid={field?.invalid || resolvedStatus === 'error'
        || attributes['aria-invalid']
        || undefined} aria-describedby={[attributes['aria-describedby'], field?.describedBy].filter(
            Boolean
          )
            .join(
              ' '
            )
            || undefined} aria-required={attributes.required ?? field?.required} aria-busy={loading || undefined} autocomplete="off" disabled={blocked} readonly={!canSearch} placeholder={display.length ? '' : placeholderText} value={inputValue}
          onbeforeinput={handleDefaultBeforeInput} oninput={handleEditorInput} onpaste={event => {
            editorPaste = captureSelectEditorPaste(event, event.currentTarget);
            attributes.onpaste?.(event);
          }} oncompositionstart={event => {
            composing = true;
            attributes.oncompositionstart?.(event);
          }} oncompositionend={handleEditorCompositionEnd}
          onkeydown={handleInputKeyDown} onfocus={handleEditorFocus} onblur={handleEditorBlur} />
    {/if}
  </div>
  {#if showSuffix}
    <div class={['suffix', defaultSuffix && 'default-suffix', (selectTheme.className || !defaultSuffix) && `${prefix}-suffix`,
        loading && `${prefix}-suffix-loading`, classes.suffix]} style={css.suffix} aria-hidden={defaultSuffix && !feedback.hasFeedback || undefined}>
      {#if authoredSuffix?.snippet}{@render authoredSuffix.snippet(readSuffixInfo(visible, editorFocused))}
      {:else if authoredSuffix}<RenderContent value={authoredSuffix.content} />
      {:else if defaultSuffix}
        {@const glyph = loading ? 'loading' : visible && suffixSearch ? 'search' : 'down'}
        <Icon name={glyph} iconName={glyph} />
      {:else}<RenderContent value={suffixIcon} />{/if}{#if suffix == null && feedback.hasFeedback}<FormFeedbackIcon descriptor={feedback.icon} />{/if}
    </div>
  {/if}
  {#if canClear}
    <button type="button" data-ant-tree-choice-clear class={['clear', (selectTheme.className || clearConfig) && `${prefix}-clear`, classes.clear]}
      style={css.clear}
      aria-label={clearConfig?.label ?? config.locale.clearText}
      onkeydown={event => {
        if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
      }}
      onmousedown={handleClearMouseDown} onclick={handleClear}>
      {#if allowClear === true}<Icon name="close-circle-filled" iconName="close-circle" />
      {:else}<RenderContent value={clearConfig?.clearIcon || '×'} />{/if}
    </button>
  {/if}
</div>{/if}<NoCompactStyle>{#if popupView.mounted}
{@const initialPopupStyle = untrack(() => serializeInlineStyleLayers(popupLayers))}
<div data-ant-select-prefix={prefix} data-ant-select-root-prefix={rootPrefix}
  data-ant-tree-select-motion=""
  data-ant-tree-select-prefix={treePrefix} data-ant-tree-select-root-prefix={rootPrefix}
  {...popupPortalAttributes} bind:this={popup} role="presentation" popover="manual"
  hidden={!popupPresent || !shown} dir={config.direction}
  onclick={handlePopupClick} class={[
    `popup ${prefix}-dropdown ant-select-css-var ${treePrefix}-dropdown ant-tree-select-css-var`,
    selectTheme.className,
    selectTheme.className && 'ant-tree-select-source-popup',
    config.direction === 'rtl' && `${treePrefix}-dropdown-rtl`,
    alignedPopupClass && `${prefix}-dropdown-placement-${alignedPopupClass}`,
    popupMotionState.className,
    !visible && !popupMotionState.present && `${prefix}-dropdown-hidden`,
    rootClassName, classes.root, classes.popup.root
  ]} style={initialPopupStyle}
  {@attach popupStyle.attach}
  {@attach popupMotion.attach}
  {@attach portal}
  onfocusout={handleBlurWithin}>
  <SelectPopupContent value={popupView.value} origin={menu} active={popupView.active}
    isolate={popupView.isolate} cacheWhenClosed={popupView.cacheWhenClosed} />
</div>{/if}</NoCompactStyle>
