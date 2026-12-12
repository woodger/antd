<script lang="ts" generics="OptionType extends object = AutoCompleteItem, RootElement extends HTMLElement = HTMLDivElement, EditorElement extends HTMLElement = HTMLInputElement | HTMLTextAreaElement">
  import '../style/base.css';
  import '../select/select.css';
  import '../vendor/tree-select-popup-motion.css';
  // Connects the editor to suggestions, the active row, and backfill. Validates input and emits
  // selection separately from search.
  import { autoCompleteMatchesData, autoCompleteNext } from './auto-complete.engine';
  import { onMount, tick, untrack } from 'svelte';
  import { on } from 'svelte/events';
  import type {
    AutoCompleteProps,
    AutoCompleteInput,
    AutoCompleteItem,
    AutoCompleteSemanticInfo
  } from './auto-complete.types';
  import type {
    SelectScrollConfig, SelectPopupContent as PopupContent, SelectConfigSemanticInfo,
    SelectClassNames, SelectStyles, SelectFlattenOption, SelectStyle, SelectSearchConfig
  } from '../select/select.types';
  import type { RenderEmptyContent } from '../types';
  import {
    collectSelectData,
    copySelectData,
    emptySelectDataCache,
    filterSelectData,
    flattenSelectData,
    resolveSelectDataCache,
    selectDataAttributes,
    selectDataContent,
    selectDataTitle,
    selectFields,
    sortSelectData
  } from '../select/select-data.engine';
  import type { SelectDataRow } from '../select/select-data.types';
  import {
    captureSelectEditorPaste, readSelectEditorText, type SelectEditorPaste
  } from '../select/select-token.engine';
  import { selectValueTitle } from '../select/select-value.engine';
  import {
    hasSelectDisplayContent, mergeSelectSemanticMaps, mergeSelectStyle, resolveSelectSemanticValue, serializeSelectStyle
  } from '../select/select-semantic.engine';
  import { createSelectStyle, selectStyleAttributes } from '../select/select-style.model.svelte';
  import { resolveSelectPopupRootStyle, resolveSelectStyleFrame } from '../select/select-style.engine';
  import { createSelectComponentInputStyle } from '../select/select-component-input-style.dom';
  import RenderContent from '../RenderContent.svelte';
  import SelectPopupContent from '../select/SelectPopupContent.svelte';
  import SelectOptionList from '../select/SelectOptionList.svelte';
  import { createSelectOptionList } from '../select/select-option-list.model.svelte';
  import type { SelectOptionListItem, SelectOptionListRenderInfo } from '../select/select-option-list.types';
  import { createSelectActive } from '../select/select-active.model.svelte';
  import { dismissSelectEditorEscape, selectPlatformKeyOffset } from '../select/select-keyboard.dom';
  import { useConfig } from '../config-provider/config-context';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { getSelectPrefixCss } from '../select/select-prefix.engine';
  import { defaultIconPrefix } from '../icon/icon-prefix.engine';
  import { useVariant } from '../config-provider/variant.svelte';
  import { useCompact } from '../space/space-compact-context';
  import { compactClasses } from '../space/space-compact.engine';
  import { useForm, useFormField } from '../form/form-context';
  import { useFormItemStatusContext } from '../form/form-item-status';
  import { useFormFeedback } from '../form/form-feedback-context';
  import FormFeedbackIcon from '../form/FormFeedbackIcon.svelte';
  import { connectPopup, isNativeOutsidePress, isPopupFocusWithin } from '../popup/popup.dom';
  import { handlePopupClick } from '../popup/popup-ownership.dom';
  import { selectPopupMotionCss, selectPopupMotionName } from '../popup/select-popup-motion.engine';
  import { createPopupCssMotion } from '../popup/popup-css-motion.model.svelte';
  import { createTreeSelectAlign } from '../tree-select/tree-select-align.dom';
  import { createOverlayStyle } from '../popup/overlay-style.model.svelte';
  import { serializeInlineStyleLayers } from '../style/inline-style.engine';
  import { createPopupContainer } from '../popup/popup-container.model.svelte.js';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useToken, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { useZIndex } from '../popup/z-index-context.svelte';
  import SelectIcon from '../select/SelectIcon.svelte';
  import { resolveSelectSuffix, resolveSelectMenuIcon, resolveSelectClear } from '../select/select-icons.engine';
  import { selectIconAttribute } from '../select/select-icon-attribute.engine';
  import { connectSelectMouseBoundary } from '../select/select-mouse-boundary.dom';
  import { connectSelectPopupPress, hasSelectOwnedFocus } from '../select/select-popup-boundary.dom';
  import {
    createSelectEditorAutofocus, selectEditorAutofocus, selectEditorAutofocusAttributes
  } from '../select/select-editor-focus.dom';
  import SelectComponent from '../select/SelectComponent.svelte';
  import { clearSelectComponentHydration, selectComponentHydrationAttributes, takeSelectComponentHydration } from '../select/select-components-hydration.dom';
  import type { SelectRootContext, SelectRootRegistration, SelectInputRegistration } from '../select/select-components.types';
  import { mergeSelectComponentAttributes, focusSelectComponent, blurSelectComponent, selectComponentNativeElement, selectComponentInputElement } from '../select/select-components.engine';

  let {
    nativeElement = $bindable(),
    inputElement = $bindable(),
    ...componentProps
  }: AutoCompleteProps<OptionType, RootElement, EditorElement> = $props();
  let {
    prefixCls,
    components,
    prefix: prefixContent,
    suffix,
    suffixIcon,
    loadingIcon,
    loading,
    menuItemSelectedIcon,
    removeIcon: _removeIcon,
    options = [],
    fieldNames,
    optionRender,
    labelRender,
    // Combobox keeps Select's collection settings in semantic props.
    maxCount: _maxCount,
    maxTagTextLength: _maxTagTextLength,
    maxTagCount: _maxTagCount,
    maxTagPlaceholder: _maxTagPlaceholder,
    tagRender: _tagRender,
    value,
    defaultValue,
    open,
    defaultOpen = false,
    showAction,
    autoFocus,
    tabIndex,
    animation,
    transitionName,
    choiceTransitionName: _choiceTransitionName,
    placement,
    popupAlign,
    builtinPlacements,
    direction: localDirection,
    showSearch,
    tokenSeparators,
    onChange,
    onSelect,
    onDeselect: _onDeselect,
    onOpenChange,
    onClear,
    onInputKeyDown,
    onKeyDown,
    onKeyUp,
    onClick,
    onMouseDown,
    onMouseEnter,
    onMouseLeave,
    onFocus,
    onBlur,
    onPopupScroll,
    getPopupContainer,
    backfill = false,
    defaultActiveFirstOption = false,
    allowClear = false,
    notFoundContent,
    popupMatchSelectWidth,
    listHeight = 256,
    listItemHeight,
    showScrollBar,
    maxLength,
    onActive,
    size,
    status,
    variant,
    children,
    class: className = '',
    rootClassName = '',
    classNames,
    styles,
    popupRender,
    popupStyle: authoredPopupStyle,
    style,
    id,
    name,
    disabled,
    readonly,
    ...attributes
  } = $derived(componentProps);
  type Entry = SelectDataRow<string, OptionType>;
  const config = useConfig();
  const tokens = useToken();
  const direction = $derived(localDirection ?? config.direction);
  const requestedPlacement = $derived(
    placement ?? (direction === 'rtl' ? 'bottomRight' : 'bottomLeft')
  );
  let { virtual, placeholder, ...nativeAttributes } = $derived(attributes);
  let placeholderText = $derived(typeof placeholder === 'string' || typeof placeholder === 'number'
    ? String(placeholder) : undefined);
  let editorTabIndex = $derived(Object.hasOwn(attributes, 'tabindex') ? attributes.tabindex : tabIndex);
  let editorMaxLength = $derived(Object.hasOwn(attributes, 'maxlength')
    ? attributes.maxlength : maxLength);
  let effectiveVirtual = $derived(Object.hasOwn(attributes, 'virtual') ? virtual : config.virtual);
  let prefix = $derived(config.getPrefixCls('select', prefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  let customIconPrefix = $derived(config.iconPrefixCls === defaultIconPrefix
    ? undefined : config.iconPrefixCls);
  let privateNamespace = $derived(rootPrefix.replaceAll('.', ''));
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getSelectPrefixCss(prefix, rootPrefix, customIconPrefix));
  const popupName = $derived(selectPopupMotionName(animation, transitionName, prefix, rootPrefix));
  const motionCss = $derived(runtimeStyles && selectPopupMotionCss(prefix, rootPrefix));
  const variantContext = useVariant('select', () => ({ variant }));
  let appearance = $derived(variantContext.variant);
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
  const componentTheme = useComponentTheme('Select');
  const layer = useZIndex('popup');
  const generated = $props.id();
  let innerValue = $state<string | undefined>(untrack(() => {
    const initialValue = value === undefined ? defaultValue : value;
    return initialValue ?? undefined;
  }));
  let innerOpen = $state(untrack(() => open ?? defaultOpen));
  let actualValue = $derived((value === undefined ? innerValue : value) ?? undefined);
  let openOnFocus = $derived(showAction?.includes('focus') === true);
  let text = $derived(components ? String(actualValue ?? '') : actualValue ?? '');
  let localQuery = $state(untrack(() => text));
  let blocked = $derived(
    disabled ?? field?.disabled ?? form?.disabled ?? config.componentDisabled
  );
  let semanticSize = $derived(size ?? compact?.size ?? config.explicitComponentSize);
  let resolvedSize = $derived(semanticSize ?? config.componentSize);
  let resolvedStatus = $derived(
    status || ('status' in itemStatus ? itemStatus.status : field?.status)
  );
  let effectiveShowSearch = $derived(showSearch ?? config.select?.showSearch);
  let controlId = $derived(id ?? field?.id ?? `ant-auto-complete-${generated}`);
  let searchConfig = $derived<SelectSearchConfig<string, OptionType>>(
    { ...(typeof effectiveShowSearch === 'object' ? effectiveShowSearch : {}) }
  );
  const controlledQuery = $derived(searchConfig.searchValue);
  const filterFields = $derived(searchConfig.optionFilterProp);
  // The editor value and the query that drives suggestions have independent owners.
  const listSearch = $derived(controlledQuery ?? localQuery);
  let fields = $derived(selectFields(fieldNames));
  let maps = $derived(collectSelectData<string, OptionType>(options, fields));
  const querySource = $derived({ text, maps, controlledQuery, filterFields });
  let synchronizedQuerySource = untrack(() => querySource);
  const filtered = $derived(filterSelectData(options, listSearch, fields, {
    filterOption: searchConfig.filterOption ?? false,
    optionFilterProp: filterFields,
    defaultMatch: autoCompleteMatchesData
  }));
  const ordered = $derived(sortSelectData(filtered, listSearch, searchConfig.filterSort));
  let entries = $derived(flattenSelectData<string, OptionType>(ordered, fields));
  let previousCache = $state.raw(emptySelectDataCache<string, OptionType>());
  let cache = $derived(resolveSelectDataCache(
    actualValue === undefined ? [] : [actualValue], maps, fields, previousCache
  ));
  $effect(() => { previousCache = cache; });
  let displayValue = $derived(text ? cache.display[0] : undefined);
  let displayLabel = $derived.by(() => {
    const item = displayValue;
    if (typeof labelRender !== 'function' || !item) {
      return (item?.label ?? actualValue) as RenderEmptyContent;
    }
    return labelRender({ label: item.label, value: item.value, key: item.value,
      disabled: maps.valueOptions.has(item.value) ? item.disabled : undefined,
      title: item.title }) ?? item.value;
  });
  let selectedRow = $derived(displayValue
    ? entries.find(entry => !entry.group && entry.value === displayValue.value) : undefined);
  let selectedClass = $derived(typeof selectedRow?.data.className === 'string'
    ? selectedRow.data.className : undefined);
  let selectedStyle = $derived(selectedRow?.data.style);
  let hasSelectedStyle = $derived(Boolean(selectedClass || selectedStyle));
  let selectedTitle = $derived(attributes.title !== undefined ? attributes.title
    : selectValueTitle(selectedRow ? {
      label: selectedRow.data.label,
      title: selectedRow.data.title
    } : undefined)
      || selectValueTitle(displayValue ? { label: displayLabel, title: displayValue.title } : undefined));
  let hasDisplayValue = $derived(Boolean(displayValue && hasSelectDisplayContent(displayLabel)));
  let semantics = $derived.by(() => {
    const ownInfo: AutoCompleteSemanticInfo<OptionType, RootElement, EditorElement> = {
      props: { ...componentProps, popupRender, onOpenChange, popupMatchSelectWidth }
    };
    const ownClasses = resolveSelectSemanticValue(classNames, ownInfo);
    const ownStyles = resolveSelectSemanticValue(styles, ownInfo);
    const own = mergeSelectSemanticMaps({}, { classes: ownClasses, styles: ownStyles });
    const finalClasses: SelectClassNames = {
      root: [`${prefix}-auto-complete`, className, rootClassName, own.classes.root,
        children && `${prefix}-customize`].filter(Boolean).join(' '),
      prefix: own.classes.prefix,
      input: own.classes.input,
      placeholder: own.classes.placeholder,
      content: own.classes.content,
      clear: own.classes.clear,
      popup: { root: own.classes.popup.root ?? '', list: own.classes.popup.list,
        listItem: own.classes.popup.listItem }
    };
    const finalStyles: SelectStyles = {
      root: mergeSelectStyle(own.styles.root, style) ?? {},
      input: own.styles.input,
      prefix: own.styles.prefix,
      placeholder: own.styles.placeholder,
      content: own.styles.content,
      clear: own.styles.clear,
      popup: { root: own.styles.popup.root ?? {}, list: own.styles.popup.list,
        listItem: own.styles.popup.listItem }
    };
    const { onOpenChange: _onOpenChange, allowClear: _allowClear, ...forwarded } = componentProps;
    const info: SelectConfigSemanticInfo = {
      props: { suffixIcon: null, ...forwarded, prefixCls: prefix, classNames: finalClasses,
        styles: finalStyles, mode: 'SECRET_COMBOBOX_MODE_DO_NOT_USE', popupRender, onOpenChange,
        popupMatchSelectWidth, allowClear, getInputElement: children ? () => children : undefined,
        children: [], variant: appearance, status: resolvedStatus, disabled: blocked, size: semanticSize }
    };
    const contextClasses = resolveSelectSemanticValue(config.select?.classNames, info);
    const contextStyles = resolveSelectSemanticValue(config.select?.styles, info);
    const merged = mergeSelectSemanticMaps({ classes: contextClasses, styles: contextStyles },
      { classes: finalClasses, styles: finalStyles }, config.select?.style, style ?? undefined);
    const controlSlots = ['root', 'prefix', 'input', 'placeholder', 'content', 'clear'] as const;
    const sourceControlColors = style != null && typeof style === 'object'
      || Boolean(config.select?.class) || config.select?.style != null
      || controlSlots.some(slot => Boolean(ownClasses?.[slot]) || ownStyles?.[slot] != null)
      || [...controlSlots, 'suffix' as const].some(slot =>
        Boolean(contextClasses?.[slot]) || contextStyles?.[slot] != null);
    return { ...merged, rootClass: [contextClasses?.root, rootClassName, own.classes.root]
      .filter(Boolean).join(' '), sourceControlColors };
  });
  let legacyColor = $derived(!children && !components?.root && !components?.input && !semantics.sourceControlColors
    && (typeof style === 'string' || Boolean(className)));
  let popupView = $derived.by(() => {
    void semantics;
    return { mounted, content: popupRender ? popupRender(menu) : menu };
  });
  let hydrated = $state(false);
  let visible = $derived(
    hydrated
    && !blocked
    && !readonly
    && (open ?? innerOpen)
    && (entries.length > 0 || Boolean(notFoundContent))
  );
  let active = $state(-1);
  let keyboardPreview = $state<string>();
  let searchText = $derived.by(() => {
    const candidate = keyboardPreview;
    if (!visible || candidate === undefined || candidate === '') {
      return text;
    }

    // The preview survives closing and can outlive the options that produced it.
    const available = entries.some(entry => !entry.group && entry.value === candidate && !entry.data.disabled);
    return available ? candidate : text;
  });
  let focused = $state(false);
  let resolvedSuffix = $derived(resolveSelectSuffix({ suffix,
    suffixIcon: Object.hasOwn(componentProps, 'suffixIcon') ? suffixIcon : null,
    loadingIcon, showSearch, context: config.select,
    info: { searchValue: text, open: visible, focused, showSearch: true, loading },
    hasFeedback: feedback.hasFeedback
  }, { down: downIcon, search: searchIcon, loading: spinnerIcon }));
  let clearIcon = $derived(resolveSelectClear({ allowClear, combobox: true,
    disabled: Boolean(blocked || readonly), displayCount: displayValue ? 1 : 0, searchValue: text }, clearGlyph,
    typeof allowClear !== 'object' || typeof allowClear.clearIcon === 'function'
      && !Object.hasOwn(allowClear, 'label') ? config.locale.clearText : 'Clear'));
  let showClear = $derived(clearIcon.visible);
  let defaultRoot = $state<HTMLDivElement>();
  let defaultEditor = $state<HTMLInputElement | HTMLTextAreaElement>();
  const editorPastes = new WeakMap<EventTarget, SelectEditorPaste>();
  const composingEditors = new WeakSet<EventTarget>();
  let customRoot = $state.raw<{ registration: SelectRootRegistration<RootElement> }>();
  let customInput = $state.raw<{ registration: SelectInputRegistration<EditorElement> }>();
  let rootSlot = $derived(components?.root);
  let inputSlot = $derived(!rootSlot && !children ? components?.input : undefined);
  let editorAutoFocus = $derived(selectEditorAutofocus(
    autoFocus, Object.hasOwn(attributes, 'autofocus'), ownComponentProps(inputSlot)
  ));
  const { commit: commitEditorAutofocus } = createSelectEditorAutofocus();
  const componentInputStyle = createSelectComponentInputStyle();
  let replacingDefaultComponentRoot = false;
  let editorBlurBlocked = untrack(() => blocked);
  $effect.pre(() => {
    replacingDefaultComponentRoot = Boolean(rootSlot);
    // Writing the native disabled flag can dispatch blur during the DOM update.
    editorBlurBlocked = blocked;
  });
  let root = $derived(rootSlot ? customRoot && selectComponentNativeElement(customRoot.registration) : defaultRoot);
  let editor = $derived((rootSlot ? customRoot && selectComponentInputElement(customRoot.registration)
    : inputSlot ? customInput && selectComponentInputElement(customInput.registration) : defaultEditor) as HTMLInputElement | HTMLTextAreaElement | undefined);
  let popup = $state<HTMLDivElement>();
  const ownedPopups = new WeakSet<EventTarget>();
  let popupPress: ReturnType<typeof connectSelectPopupPress> | undefined;
  $effect(() => {
    const surface = popup;
    if (!surface) {
      return;
    }

    ownedPopups.add(surface);
    const connection = connectSelectPopupPress(surface, preservePopupMouseFocus, popupMouseDown);
    popupPress = connection;
    return () => {
      connection.disconnect();
      popupPress = undefined;
    };
  });
  $effect(() => {
    const selector = defaultRoot;
    if (selector && !rootSlot && onClick) {
      return on(selector, 'click', selectorClick);
    }
  });
  $effect(() => {
    const selector = root;
    if (selector && (onMouseEnter || onMouseLeave)) {
      return connectSelectMouseBoundary(selector, () => popup, onMouseEnter, onMouseLeave);
    }
  });
  let menuElement = $state<HTMLDivElement>();
  let shown = $state(false);
  let popupAlignment: ReturnType<typeof createTreeSelectAlign> | undefined;
  const popupMotion = createPopupCssMotion({
    get visible() { return visible; },
    get name() { return popupName; },
    get enabled() { return tokens.token.motion !== false; },
    get hidden() { return !shown; },
    get alignment() { return popupAlignment; }
  });
  const popupMotionState = $derived(popupMotion.state);
  const popupVisible = $derived(visible || popupMotionState.present);
  let popupPlacement = $state<string>();
  let mounted = $state(false);
  let customPopupVisited = $state(false);
  let customPopup = $derived(Boolean(popupRender) || customPopupVisited);
  $effect(() => { if (visible && popupRender && popup) customPopupVisited = true; });
  const rootStyle = createSelectStyle(() => semantics.styles.root, () => [
    componentTheme.style,
    [['--ant-native-select-height', `var(--${privateNamespace}-select-height)`],
      ['--ant-native-select-color', `var(--${privateNamespace}-select-color)`]] as const
  ]);
  const initialRootStyle = untrack(rootStyle.initialStyle);
  const contentStyle = createSelectStyle(() => semantics.styles.content);
  const initialContentStyle = untrack(contentStyle.initialStyle);
  const inputStyle = createSelectStyle(() => semantics.styles.input);
  let initialInputStyle = $state(untrack(inputStyle.initialStyle));
  $effect(() => {
    const control = editor;
    if (control && !rootSlot && !inputSlot) {
      return untrack(() => inputStyle.attach(control));
    }
  });
  $effect(() => {
    const control = editor;
    void searchText;
    if (!rootSlot && !inputSlot && control instanceof HTMLTextAreaElement) control.defaultValue = control.value;
  });
  const anchorWidthVariable = '--ant-native-auto-complete-anchor-width';
  let matchedWidth = $derived(popupMatchSelectWidth ?? config.popupMatchSelectWidth ?? true);
  let realVirtual = $derived(effectiveVirtual !== false && matchedWidth !== false);
  let itemHeight = $derived(listItemHeight ?? tokens.token.controlHeight);
  let listLabel = $derived(attributes['aria-label'] ?? placeholderText ?? config.locale.searchText);
  const popupRootStyle = $derived(
    resolveSelectPopupRootStyle(semantics.styles.popup.root, layer.zIndex, authoredPopupStyle)
  );
  let popupBefore = $derived([
    componentTheme.style,
    layer.style,
    !visible ? 'pointer-events:none' : undefined,
    popupMotionState.style,
    `${matchedWidth === true ? 'width' : 'min-width'}:var(${anchorWidthVariable})`
  ]);
  let popupAfter = $derived([
    typeof matchedWidth === 'number' ? [['width', `${matchedWidth}px`]] as const : undefined
  ]);
  let popupLayers = $derived([
    ...popupBefore,
    serializeSelectStyle(popupRootStyle),
    ...popupAfter
  ]);
  const popupStyle = createOverlayStyle(() => popupBefore, anchorWidthVariable, () => visible,
    { style: () => popupRootStyle, after: () => popupAfter });
  const portal = createPopupContainer(() => ({
    open: visible,
    reference: root,
    getPopupContainer: getPopupContainer || config.getPopupContainer,
    themeStyle: serializeInlineStyleLayers(popupLayers),
    preserveVariables: [anchorWidthVariable]
  }), () => {
    void listSearch;
    void innerValue;
    if (visible) void active;
    else void innerOpen;
  });
  const popupPortalAttributes = portal.prepareAttributes();
  let enterLock = false;
  let mouseActivated = false;
  let pendingClearClose = $state.raw<MessageChannel>();
  let pendingPointerUpdate: MessageChannel | undefined;
  let componentDestroyed = false;
  let searchBeforeClose = false;
  let previous = untrack(() => ({ value, open }));
  onMount(() => {
    clearSelectComponentHydration(defaultRoot);
    // The initial editor focus precedes opening the list in the source commit.
    if (!rootSlot && editorAutoFocus === true) {
      void tick().then(() => { if (!componentDestroyed) hydrated = true; });
    }
    else {
      hydrated = true;
    }
    return () => {
      componentDestroyed = true;
      cancelClearClose();
      cancelPointerUpdate();
    };
  });
  $effect(() => {
    const control = rootSlot ? undefined
      : editor ?? selectComponentNativeElement(customInput?.registration);
    const nextAutoFocus = editorAutoFocus;
    untrack(() => commitEditorAutofocus(control, nextAutoFocus));
  });

  $effect.pre(() => {
    const source = querySource;
    if (source === synchronizedQuerySource || pendingClearClose && !searchBeforeClose) {
      return;
    }

    // React synchronizes search with the accepted text when the value or option mapping changes.
    // The pending close can retain the current list until that update finishes.
    synchronizedQuerySource = source;
    localQuery = source.text;
  });

  // Without bind, a spread-prop update can reset the local ref prop.
  $effect(() => {
    nativeElement = root as RootElement | HTMLDivElement | undefined;
    return () => { nativeElement = undefined; };
  });
  $effect(() => {
    inputElement = editor as EditorElement | HTMLInputElement | HTMLTextAreaElement | undefined;
    return () => { inputElement = undefined; };
  });

  $effect(() => {
    const next = { value, open };
    if (next.value !== previous.value) {
      innerValue = next.value ?? undefined;
      keyboardPreview = undefined;
    }
    if (next.open !== previous.open) {
      cancelClearClose();
      innerOpen = Boolean(next.open);
    }
    if (blocked) {
      // Disabling closes a local popup even if there is no editor blur.
      innerOpen = false;
      focused = false;
    }
    previous = next;
  });
  $effect(() => {
    if (visible) mounted = true;
  });
  $effect(() => {
    if (!popupVisible || !popup || !root) {
      return;
    }
    const node = popup;
    const anchor = root;
    const source = untrack(() => createTreeSelectAlign(anchor, node, () => untrack(() => ({
      placement: requestedPlacement,
      popupAlign,
      builtinPlacements,
      popupOverflow: config.popupOverflow,
      open: visible,
      inMotion: popupMotionState.running,
      renderReady: popupMotionState.renderReady,
      motion: popupMotionState,
      onMotionTransitionEnd: event => popupMotion.current?.complete(event.revision),
      style: serializeInlineStyleLayers(popupLayers),
      container: getPopupContainer || config.getPopupContainer
        ? node.parentNode as HTMLElement | ShadowRoot : node.ownerDocument.body
    }))));
    popupAlignment = source;
    const disconnect = untrack(() => connectPopup(node, anchor, {
      placement: 'bottom',
      autoAdjustOverflow: true,
      maxWidth: false,
      constrainWidth: false,
      allowOffscreenAnchor: true,
      get interactive() { return untrack(() => visible); },
      get outsideEvents() { return rootSlot ? 'mouse' : 'mousedown'; },
      outsidePointerPress: isNativeOutsidePress,
      isRelatedTarget: target => Boolean(rootSlot && isPopupFocusWithin(node, target)),
      dismissOnEscape: event => {
        const started = editorKeydowns.get(event);
        editorKeydowns.delete(event);
        return started?.visible !== false && (!customPopup || Boolean(menuElement));
      },
      preserveFocus: false,
      anchorWidthVariable,
      getAnchorWidth: () => source.width,
      getPosition: (anchorRect, popupRect, viewport) => {
        optionList.prepare();
        return source.position(anchorRect, popupRect, viewport);
      },
      applyPosition: position => source.commitFrame(() => popupStyle.position(
        position,
        source.style
      )),
      onAlign: position => { popupPlacement = position.alignedPlacement; },
      onPlacement: () => { },
      onVisibilityChange: next => {
        shown = next;
      },
      onDismiss: reason => {
        if (rootSlot || inputSlot || reason === 'outside') {
          // Если нажатие переводит фокус, закрытие выполнит путь blur.
          scheduleClose();
        }
        else {
          requestOpen(false);
        }
      }
    }));
    source.connect(disconnect.forceAlign);
    source.forceAlign();
    return () => {
      if (popupAlignment === source) popupAlignment = undefined;
      disconnect();
      source.destroy();
    };
  });
  let listItems = $derived<SelectOptionListItem<Entry>[]>(entries.map((entry, index) => ({
    key: entry.key,
    originalIndex: index,
    item: entry,
    group: entry.group,
    ariaLabel: !entry.group && typeof entry.label === 'string' ? entry.label : undefined,
    // Source srlist text reads literal data.value; selection remains logically mapped.
    ariaValue: entry.data.value as string | number | undefined,
    get ariaSelected() {
      return !entry.group && String(entry.value).toLowerCase() === listSearch.toLowerCase();
    },
    ariaDisabled: entry.data.disabled as boolean | undefined,
    disabled: Boolean(entry.data.disabled),
    ariaAttributes: selectDataAttributes(entry, fields).aria as SelectOptionListItem<Entry>['ariaAttributes']
  })));
  const notifyActive = createSelectActive<string>(() => {
    const callback = onActive;
    return callback ? value => portal.notifyOwner(() => callback(value)) : undefined;
  });
  let listVisited = false;
  let lastListLength = -1;
  let lastListSearch: string | undefined;
  $effect(() => {
    const expanded = visible;
    if (customPopup && !menuElement) {
      listVisited = false;
      return;
    }
    const rows = optionList.items;
    const query = listSearch;
    if (!listVisited && !expanded) {
      return;
    }
    if (!listVisited || rows.length !== lastListLength || query !== lastListSearch) {
      listVisited = true;
      lastListLength = rows.length;
      lastListSearch = query;
      untrack(() => activate(defaultActiveFirstOption ? autoCompleteNext(
        rows.map(row => row.item),
        -1,
        1
      ) : -1));
    }
  });
  const optionList = createSelectOptionList<Entry>({
    items: () => listItems,
    height: () => listHeight,
    estimate: () => itemHeight,
    realVirtual: () => realVirtual,
    open: () => visible && (!customPopup || Boolean(menuElement)),
    lockOptions: () => Boolean(pendingClearClose),
    searchValue: () => listSearch,
    // Source selected-prefix lookup deliberately reads literal data.value.
    selectedIndex: (): number => !actualValue ? -1 : optionList.items.findIndex(row => listSearch
      ? String(row.item.data.value).startsWith(listSearch) : row.item.data.value === actualValue),
    onSelectedActive: index => activate(index)
  });

  function activate(index: number, keyboard = false) {
    if (customPopup && !menuElement) {
      return;
    }
    active = index;
    const entry = optionList.items[index]?.item;
    notifyActive(entry?.value ?? null);
    if (keyboard) {
      optionList.scrollActive(index);
      if (backfill && entry?.value !== undefined) keyboardPreview = entry.value;
    }
  }

  function moveActive(rows: readonly SelectOptionListItem<Entry>[], index: number, offset: -1 | 1) {
    const entries = rows.map(row => row.item);
    activate(autoCompleteNext(entries, index, offset), true);
  }

  function handleReservePointerUpdate() {
    if (pendingPointerUpdate) {
      return;
    }
    const channel = new MessageChannel();
    pendingPointerUpdate = channel;
    channel.port1.onmessage = () => {
      if (pendingPointerUpdate === channel) cancelPointerUpdate();
    };
    channel.port2.postMessage(null);
  }
  function cancelPointerUpdate() {
    pendingPointerUpdate?.port1.close();
    pendingPointerUpdate?.port2.close();
    pendingPointerUpdate = undefined;
  }

  function register(element: HTMLInputElement | HTMLTextAreaElement) {
    if (untrack(() => defaultEditor) !== element) initialInputStyle = untrack(inputStyle.initialStyle);
    defaultEditor = element;
    const stopCompositionStart = on(element, 'compositionstart', () => composingEditors.add(element));
    const stopCompositionEnd = on(element, 'compositionend', () => composingEditors.delete(element));

    return {
      destroy() {
        stopCompositionStart();
        stopCompositionEnd();
        editorPastes.delete(element);
        composingEditors.delete(element);
        if (untrack(() => defaultEditor) === element) defaultEditor = undefined;
      }
    };
  }
  /** Сохраняет порядок callback и локального open, включая снятие поля из callback. */
  function publishOpen(next: boolean, previousVisible: boolean, notify: typeof onOpenChange) {
    const requested = next !== previousVisible;
    function apply() {
      if (requested) notify?.(next);
      innerOpen = next;
    }

    if (requested && !componentDestroyed) portal.notifyVisibilityOwner(next, apply);
    else apply();
  }

  function requestOpen(next: boolean, previousVisible = visible) {
    cancelClearClose();
    if (next && (blocked || readonly)) {
      return;
    }
    publishOpen(next, previousVisible, onOpenChange);
  }
  const componentClearMouseDowns = new WeakSet<MouseEvent>();
  function handleClearMouseDown(event: MouseEvent) {
    event.preventDefault();
    if (inputSlot) {
      componentClearMouseDowns.add(event);
      return;
    }
    if (!visible) {
      return;
    }
    scheduleClose();
  }
  function handleClearKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
  }
  function suffixMouseDown(event: MouseEvent) {
    if (blocked || readonly) {
      return;
    }
    event.preventDefault();
    if (inputSlot) {
      return;
    }
    editor?.focus({ preventScroll: true });
    requestOpen(true);
  }
  function isMenuIconEvent(event: Event) {
    return event.composedPath().some(node => node instanceof Element
      && node.classList.contains(`${prefix}-item-option-state`));
  }

  /** Authored popup controls and scrollbar drags keep their native focus behavior. */
  function preservesPopupFocus(event: Event) {
    const path = event.composedPath();
    const scrollbar = path.some(node => node instanceof Element
      && node.classList.contains(`${prefix}-dropdown-list-scrollbar`));
    if (scrollbar || isMenuIconEvent(event)) {
      return false;
    }

    return !customPopup || path.some(node => node instanceof Element
      && (node.classList.contains(`${prefix}-dropdown-list`)
        || node.classList.contains(`${prefix}-item-empty`)));
  }

  function preservePopupMouseFocus(event: MouseEvent) {
    if (preservesPopupFocus(event)) event.preventDefault();
  }

  function popupMouseDown(event: MouseEvent) {
    if (componentDestroyed || !visible) {
      return;
    }
    cancelClearClose();
    onMouseDown?.(event);
  }

  function menuMouseDown(event: MouseEvent) {
    event.preventDefault();
  }

  function scheduleClose(synchronizeSearch = false, blurOwner?: HTMLElement) {
    if (componentDestroyed) {
      return;
    }
    cancelClearClose();
    searchBeforeClose = synchronizeSearch;
    // Upstream closes on the next task. Query updates use a separate queue.
    const channel = new MessageChannel();
    pendingClearClose = channel;
    channel.port1.onmessage = () => {
      // Blur during DOM removal can schedule a task during cleanup. A stale message still releases
      // its ports.
      channel.port1.close();
      channel.port2.close();
      if (componentDestroyed || pendingClearClose !== channel) {
        return;
      }
      if (blurOwner && (root !== blurOwner || !blurOwner.isConnected || hasSelectOwnedFocus(blurOwner, popup))) {
        cancelClearClose();
        return;
      }
      requestOpen(false);
    };
    channel.port2.postMessage(null);
  }
  function cancelClearClose() {
    pendingClearClose?.port1.close();
    pendingClearClose?.port2.close();
    pendingClearClose = undefined;
    searchBeforeClose = false;
  }
  function prepareValueChange(next: string) {
    const notify = next === actualValue ? undefined : onChange;
    const option = notify ? selectionOption(next) : undefined;

    return () => {
      if (!componentDestroyed) innerValue = next;
      notify?.(next, copySelectData(option));
    };
  }

  function editQuery(
    input: HTMLInputElement | HTMLTextAreaElement,
    event: Event,
    componentInput = false
  ) {
    const separators = tokenSeparators;
    const paste = editorPastes.get(input);
    editorPastes.delete(input);
    const next = readSelectEditorText(input, event, paste, separators);

    keyboardPreview = undefined;
    const search = searchConfig;
    const changed = next !== text;
    const publishChange = changed ? prepareValueChange(next) : undefined;
    const notifySearch = changed ? search.onSearch : undefined;

    // The tokenizer may synchronously update its owner. Combobox uses only the original query.
    const composing = composingEditors.has(input)
      || event instanceof InputEvent && event.isComposing;
    if (typeof separators === 'function' && !composing) separators(next);

    if (publishChange) {
      if (!componentDestroyed) localQuery = next;
      publishChange();
      notifySearch?.call(componentInput ? undefined : search, next);
    }

    if (!next) {
      return;
    }

    // rc-select resolves opening after the query callbacks. If they removed the field,
    // the last committed listener can still receive the request.
    if (componentDestroyed) {
      const { visible: wasVisible, onOpenChange: notifyOpen } = committedComponentState;
      if (!wasVisible) notifyOpen?.(true);
    }
    else if (componentInput) {
      requestComponentOpen(true);
    }
    else {
      // Opening is requested against the last committed visibility, before the draft filters it.
      requestOpen(true, committedComponentState.visible);
    }
  }

  function handleInput(event: Event) {
    const control = event.currentTarget as HTMLInputElement | HTMLTextAreaElement;
    if (blocked || readonly) {
      editorPastes.delete(control);
      return;
    }

    editQuery(control, event);
    if (componentDestroyed) {
      return;
    }

    void tick().then(() => {
      if (control.isConnected && value !== undefined && control.value !== text)
        control.value = text;
    });
  }
  function selectionOption(value: string) {
    const current = maps.valueOptions.get(value);
    return current ?? cache.options.get(value);
  }

  function choose(entry: Entry) {
    if (blocked || readonly || entry.group || entry.data.disabled || entry.value === undefined) {
      return;
    }
    const value = entry.value;
    const overridden = Boolean(rootSlot) || Boolean(inputSlot);
    // An owner can synchronously replace options, handlers, or the field in onChange.
    const notifySelection = onSelect;
    const selectedOption = notifySelection ? selectionOption(value) : undefined;
    const publishChange = prepareValueChange(value);

    publishChange();
    notifySelection?.(value, copySelectData(selectedOption) as OptionType);

    if (componentDestroyed) {
      return;
    }

    keyboardPreview = undefined;
    scheduleClose(Boolean(pendingPointerUpdate));
    if (!overridden) editor?.focus({ preventScroll: true });
  }
  function handleClear() {
    if (blocked || readonly) {
      return;
    }
    const overridden = Boolean(rootSlot) || Boolean(inputSlot);
    const before = actualValue;
    const beforeText = text;
    // Keep the callbacks and empty option from before a synchronous owner update.
    const notifyChange = onChange;
    const search = searchConfig;
    const notifySearch = search.onSearch;
    const separators = tokenSeparators;
    const emptyOption = beforeText && notifyChange ? selectionOption('') : undefined;

    onClear?.();
    if (!componentDestroyed) {
      if (overridden) {
        focus();
      }
      else {
        editor?.focus({ preventScroll: true });
      }
    }

    if (!componentDestroyed) innerValue = undefined;
    if (before !== undefined) notifyChange?.(undefined, undefined);

    // Rc-select uses a separate search path after clearing the display values.
    if (typeof separators === 'function') separators('');
    if (!componentDestroyed) localQuery = '';
    if (beforeText) {
      if (!componentDestroyed) innerValue = '';
      if (before !== '') notifyChange?.('', copySelectData(emptyOption));
      notifySearch?.call(search, '');
    }

    if (!componentDestroyed) keyboardPreview = undefined;
  }
  const editorKeydowns = new WeakMap<KeyboardEvent, {
    visible: boolean;
    onKeyDown: typeof onKeyDown;
  }>();
  const editorEscapes = new WeakSet<KeyboardEvent>();

  function takeEditorKeydown(event: KeyboardEvent) {
    const started = editorKeydowns.get(event);
    // The document listener also needs to know if Escape started with the editor closed.
    if (event.key !== 'Escape' || started?.visible !== false) editorKeydowns.delete(event);
    return started;
  }

  function isEditorOpenKey(event: KeyboardEvent) {
    if (event.ctrlKey || event.altKey || event.metaKey || !event.keyCode) {
      return false;
    }

    return event.code !== 'Semicolon' && event.code !== 'Equal' && !/^F(?:[1-9]|1[0-2])$/.test(event.key)
      && !['Escape', 'Shift', 'Backspace', 'Tab', 'Meta', 'OS', 'Alt', 'Control', 'CapsLock',
        'ContextMenu', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.key);
  }

  function confirmActiveOption(
    event: KeyboardEvent,
    rows: readonly SelectOptionListItem<Entry>[],
    index: number
  ) {
    const option = rows[index]?.item;
    if (!option || option.group || option.data.disabled) {
      scheduleClose();
      return;
    }

    event.preventDefault();
    choose(option);
  }

  function handleKeydown(event: KeyboardEvent) {
    if (componentDestroyed) {
      return;
    }

    // A committed owner update applies to the list, while this key keeps its original root action.
    const wasVisible = visible;
    editorKeydowns.set(event, { visible: wasVisible, onKeyDown });
    const { key } = event;
    const arrow = key === 'ArrowDown' || key === 'ArrowUp';
    const textarea = editor instanceof HTMLTextAreaElement;
    const alreadyPrevented = event.defaultPrevented;
    if (wasVisible && !textarea && arrow) {
      event.preventDefault();
    }
    onInputKeyDown?.(event);
    if (componentDestroyed || alreadyPrevented || event.isComposing || blocked || readonly
      || (wasVisible && event.cancelBubble)) {
      return;
    }
    if (!wasVisible && textarea && arrow) {
      return;
    }
    if (wasVisible && customPopup && !menuElement) {
      if (arrow) event.preventDefault();
      return;
    }

    if ((!wasVisible && (key === 'Enter' || key === ' ')) || isEditorOpenKey(event)) {
      requestOpen(true);
    }
    if (componentDestroyed || !wasVisible || blocked || readonly) {
      return;
    }

    const platformOffset = selectPlatformKeyOffset(event);
    if (platformOffset) {
      moveActive(optionList.items, active, platformOffset);
      return;
    }
    if (arrow) {
      event.preventDefault();
      moveActive(optionList.items, active, key === 'ArrowUp' ? -1 : 1);
    }
    else if ((key === 'Enter' && !enterLock) || key === 'Tab') {
      if (key === 'Enter') enterLock = true;
      confirmActiveOption(event, optionList.items, active);
    }
    else if (key === 'Escape') {
      editorEscapes.add(event);
    }
  }
  function defaultRootKeydown(event: KeyboardEvent) {
    const started = takeEditorKeydown(event);
    const notify = started ? started.onKeyDown : onKeyDown;
    if (!editorEscapes.delete(event)) {
      notify?.(event);
      return;
    }

    dismissSelectEditorEscape(event, notify, () => {
      if (!componentDestroyed) requestOpen(false);
    });
  }
  function handleBlur(event: FocusEvent) {
    // Removal can dispatch native blur after Svelte pauses the rendered branch.
    const state = committedComponentState;
    const disabled = editorBlurBlocked;
    focused = false;
    enterLock = false;
    const target = event.relatedTarget;
    const press = componentDestroyed ? undefined : popupPress?.pressRegion(state.popup);
    if (!portal.hasPendingVisibilityClose() && press !== 'content'
      && (!state.customPopup || !(target instanceof Node && state.popup?.contains(target)))) {
      if (!state.visible || press !== 'padding' || !scheduleBlurClose()) {
        cancelClearClose();
        publishOpen(false, state.visible, state.onOpenChange);
      }
    }
    if (!disabled) {
      field?.onBlur();
      const notifyBlur = state.onBlur;
      notifyBlur?.(event);
    }
  }
  function handlePopupFocusOut(event: FocusEvent & { currentTarget: HTMLDivElement }) {
    if (!customPopup || !event.currentTarget.isConnected) {
      return;
    }
    const next = event.relatedTarget;
    if (next instanceof Node && (root?.contains(next) || popup?.contains(next))) {
      return;
    }
    focused = false;
    enterLock = false;
    if (popupPress?.pressRegion(popup) !== 'content' && !scheduleBlurClose()) {
      requestOpen(false);
    }
  }

  function scheduleBlurClose(owner?: HTMLElement) {
    if (componentDestroyed) {
      return false;
    }

    const selector = owner ?? root;
    if (!selector?.isConnected) {
      return false;
    }
    scheduleClose(false, selector);
    return true;
  }
  /** The native event path retains an owned popup after synchronous option selection. */
  function isPopupEvent(event: Event) {
    return event.composedPath().some(target => ownedPopups.has(target));
  }

  function selectorClick(event: MouseEvent) {
    if (!componentDestroyed && !isPopupEvent(event)) onClick?.(event);
  }

  function handleRootMouseDown(event: MouseEvent) {
    if (componentDestroyed || isPopupEvent(event)) {
      return;
    }

    if (inputSlot) {
      const state = committedComponentState;
      const target = event.target;
      if (!state.blocked && !state.readonly && target instanceof Node && !state.popup?.contains(target)) {
        if (target !== editor && !editor?.contains(target)) event.preventDefault();
        if (componentClearMouseDowns.has(event)) {
          if (state.visible) scheduleClose();
        }
        else {
          customInput?.registration.focus?.();
          if (!state.visible) requestComponentOpen(true, state.visible);
        }
      }
      state.onMouseDown?.(event);
      return;
    }

    pressDefaultEditor(event);
    if (!componentDestroyed) onMouseDown?.(event);
  }

  function pressDefaultEditor(event: MouseEvent) {
    const target = event.target;
    if (blocked || readonly || !(target instanceof Node)
      || target instanceof Element && target.closest('button')) {
      return;
    }
    const openBeforeFocus = openOnFocus ? visible : undefined;
    if (target === editor || editor?.contains(target)) {
      mouseActivated = true;
      editor?.focus({ preventScroll: true });
      requestOpen(true, openBeforeFocus);
      return;
    }
    event.preventDefault();
    editor?.focus({ preventScroll: true });
    requestOpen(true, openBeforeFocus);
  }
  function handleReset(event: Event) {
    if (Boolean(rootSlot) || Boolean(inputSlot) || event.target !== editor?.form) {
      return;
    }
    queueMicrotask(() => {
      if (!event.defaultPrevented && editor?.isConnected) {
        editorPastes.delete(editor);
        composingEditors.delete(editor);
        innerValue = defaultValue ?? undefined;
        localQuery = text;
        keyboardPreview = undefined;
        innerOpen = false;
        editor.value = text;
      }
    });
  }
  let input = $derived<AutoCompleteInput>({
    attributes: {
      ...selectStyleAttributes(semantics.styles.input),
      id: controlId,
      value: searchText,
      name: name ?? field?.name,
      placeholder: placeholderText,
      ...(maxLength !== undefined ? { maxlength: editorMaxLength } : {}),
      ...selectEditorAutofocusAttributes(editorAutoFocus),
      ...(tabIndex !== undefined ? { tabindex: editorTabIndex } : {}),
      disabled: blocked,
      readonly,
      required: attributes.required ?? field?.required,
      dir: attributes.dir ?? direction,
      autocomplete: attributes.autocomplete ?? 'off',
      role: 'combobox',
      'aria-label': attributes['aria-label'] ?? field?.label,
      'aria-expanded': visible,
      'aria-controls': visible && (!customPopup || menuElement) ? `${controlId}_list` : undefined,
      'aria-activedescendant': visible && active >= 0 && (!customPopup || menuElement)
        ? `${controlId}_list_${active}` : undefined,
      'aria-autocomplete': 'list',
      'aria-invalid': field?.invalid || resolvedStatus === 'error' || attributes['aria-invalid'] || undefined,
      'aria-describedby': [attributes['aria-describedby'], field?.describedBy].filter(Boolean).join(
        ' '
      )
        || undefined,
      class: [`${prefix}-input`, semantics.classes.input].filter(Boolean).join(' '),
      style: initialInputStyle,
      oninput: handleInput,
      ...(tokenSeparators !== undefined ? { onpaste: handleEditorPaste } : {}),
      onkeydown: handleKeydown,
      onkeyup: event => {
        if (event.key === 'Enter')
          enterLock = false;
      },
      onclick: event => {
        const activated = mouseActivated && event.detail !== 0;
        mouseActivated = false;
        if (!activated) requestOpen(true);
      },
      onfocus: event => {
        focused = true;
        const notify = onFocus;
        if (openOnFocus) requestOpen(true);
        notify?.(event);
      },
      onblur: handleBlur
    },
    register
  });
  function registerComponentRoot(registration: SelectRootRegistration<RootElement>) {
    const current = { registration };
    customRoot = current;
    return () => { if (customRoot === current) customRoot = undefined; };
  }
  let componentInputRegistrationToken: object | undefined;
  const initializedComponentTextareas = new WeakSet<HTMLTextAreaElement>();
  function registerComponentInput(registration: SelectInputRegistration<EditorElement>) {
    const current = { registration };
    const control = selectComponentInputElement(registration);
    const hydrating = control && takeSelectComponentHydration(control);
    if (control instanceof HTMLTextAreaElement && !initializedComponentTextareas.has(control)) {
      initializedComponentTextareas.add(control);
      if (!hydrating) {
        const initialValue = untrack(() => {
          const attrs = componentEditorContext.attributes;
          return attrs.value ?? attrs.defaultValue ?? attrs.defaultvalue;
        });
        if (initialValue != null && control.defaultValue !== String(initialValue))
          control.defaultValue = String(initialValue);
        control.setSelectionRange(0, 0);
      }
    }
    untrack(() => componentInputStyle.prepare(control,
      resolveSelectStyleFrame(componentInputRawStyle()), hydrating));
    if (control) composingEditors.delete(control);
    customInput = current;
    componentInputRegistrationToken = current;
    return () => {
      if (componentInputRegistrationToken === current) componentInputRegistrationToken = undefined;
      if (customInput === current) {
        customInput = undefined;
        if (control) {
          editorPastes.delete(control);
          composingEditors.delete(control);
        }
      }
    };
  }
  function requestComponentOpen(next: boolean, wasVisible = committedComponentState.visible) {
    cancelClearClose();
    publishOpen(next, wasVisible, committedComponentState.onOpenChange);
  }
  function componentRootFocus(event: FocusEvent) {
    if (isPopupEvent(event)) {
      return;
    }
    const state = committedComponentState;
    focused = true;
    if (state.blocked) {
      return;
    }
    if (state.openOnFocus && !state.readonly) requestComponentOpen(true, state.visible);
    state.onFocus?.(event);
  }
  function componentRootBlur(event: FocusEvent) {
    // The default root uses the same teardown guard as merged custom callbacks.
    const owner = event.currentTarget;
    if ((owner instanceof Element && !owner.isConnected) || isPopupEvent(event)) {
      return;
    }
    const state = committedComponentState;
    const disabled = editorBlurBlocked;
    // Focusout can reach the native root while its reactive state is being disposed.
    const selector = owner instanceof HTMLElement ? owner : undefined;
    focused = false;
    enterLock = false;
    if (state.visible && popupPress?.pressRegion(state.popup) !== 'content'
      && !(event.relatedTarget instanceof Node && state.popup?.contains(event.relatedTarget))
      && !scheduleBlurClose(selector)) {
      scheduleClose();
    }
    if (!disabled) {
      field?.onBlur();
      state.onBlur?.(event);
    }
  }
  function componentDefaultRootBlur(event: FocusEvent) {
    if (replacingDefaultComponentRoot) {
      return;
    }
    if (editorBlurBlocked) {
      focused = false;
      enterLock = false;
      return;
    }
    componentRootBlur(event);
  }
  function componentRootClick(event: MouseEvent) {
    if (componentDestroyed || isPopupEvent(event)) {
      return;
    }

    const state = committedComponentState;
    requestComponentOpen(!state.visible, state.visible);
    state.onClick?.(event);
  }
  function componentRootKeydown(event: KeyboardEvent) {
    const state = committedComponentState;
    const started = takeEditorKeydown(event);
    const notify = started ? started.onKeyDown : state.onKeyDown;
    if (componentDestroyed || cancelledComponentInputKeys.delete(event)) {
      notify?.(event);
      return;
    }

    const wasVisible = started?.visible ?? state.visible;
    const enter = event.key === 'Enter';
    const space = event.key === ' ';
    if ((enter || space) && !wasVisible) requestComponentOpen(true);
    if (wasVisible && !state.blocked && !state.readonly && (!enter || !enterLock) && !space) {
      if (enter) enterLock = true;
      if (state.customPopup && !menuElement) {
        notify?.(event);
        return;
      }
      const rows = state.rows;
      const platformOffset = event.isComposing ? 0 : selectPlatformKeyOffset(event);
      if (platformOffset) {
        moveActive(rows, state.active, platformOffset);
      }
      else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        moveActive(rows, state.active, event.key === 'ArrowUp' ? -1 : 1);
      }
      else if (enter || event.key === 'Tab') {
        confirmActiveOption(event, rows, state.active);
      }
      else if (event.key === 'Escape') {
        event.stopPropagation();
        scheduleClose();
      }
    }
    notify?.(event);
  }
  function componentRootKeyup(event: KeyboardEvent) {
    if (event.key === 'Enter') enterLock = false;
    committedComponentState.onKeyUp?.(event);
  }
  const cancelledComponentInputKeys = new WeakSet<KeyboardEvent>();
  function componentInputKeydown(event: KeyboardEvent) {
    if (componentDestroyed) {
      return;
    }

    const state = committedComponentState;
    editorKeydowns.set(event, { visible: state.visible, onKeyDown: state.onKeyDown });
    const rawTextarea = customInput?.registration instanceof HTMLTextAreaElement;
    if (!rawTextarea && state.visible && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
    }
    onInputKeyDown?.(event);
    const current = committedComponentState;
    const target = event.currentTarget;
    const composing = event.isComposing || Boolean(target && composingEditors.has(target));
    if (componentDestroyed || composing || current.blocked || current.readonly) {
      cancelledComponentInputKeys.add(event);
      return;
    }
    if (rawTextarea && !state.visible && ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      return;
    }
    if (isEditorOpenKey(event)) {
      requestComponentOpen(true);
    }
  }
  function handleEditorPaste(event: ClipboardEvent) {
    const target = event.currentTarget;
    attributes.onpaste?.call(
      target as HTMLInputElement,
      event as ClipboardEvent & { currentTarget: EventTarget & HTMLInputElement }
    );
    if (componentDestroyed || !(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
      return;
    }

    const paste = captureSelectEditorPaste(event, target);
    if (paste) editorPastes.set(target, paste);
    else editorPastes.delete(target);
  }
  function startEditorComposition(event: CompositionEvent) {
    const target = event.currentTarget;
    if (target) composingEditors.add(target);
    attributes.oncompositionstart?.call(
      target as HTMLInputElement,
      event as CompositionEvent & { currentTarget: EventTarget & HTMLInputElement }
    );
  }
  function endEditorComposition(event: CompositionEvent) {
    const target = event.currentTarget;
    if (target) composingEditors.delete(target);
    attributes.oncompositionend?.call(
      target as HTMLInputElement,
      event as CompositionEvent & { currentTarget: EventTarget & HTMLInputElement }
    );
  }
  let componentInputChangeToken = 0;
  function componentInputChange(event: Event) {
    const node = event.currentTarget as HTMLInputElement | HTMLTextAreaElement;

    editQuery(node, event, true);
    if (componentDestroyed) {
      return;
    }

    const token = ++componentInputChangeToken, registration = componentInputRegistrationToken;
    void tick().then(() => {
      if (!node.isConnected || token !== componentInputChangeToken || registration !== componentInputRegistrationToken) {
        return;
      }
      const accepted = committedComponentInputAttributes.value;
      if (accepted !== undefined && accepted !== null && node.value !== String(accepted)) node.value = String(accepted);
    });
  }
  function ownComponentProps(slot: unknown): object | undefined {
    return slot && typeof slot === 'object' ? Reflect.get(slot, 'props') as object | undefined : undefined;
  }
  function componentRootContext(): SelectRootContext<RootElement> {
    void actualValue;
    void visible;
    void focused;
    void blocked;
    void semantics;
    void resolvedSuffix;
    void displayLabel;
    const { tabindex: _tabindex, maxlength: _maxlength, autofocus: _autofocus,
      ...remaining } = nativeAttributes;
    const generated = { ...remaining,
      ...(localDirection !== undefined && remaining.dir === undefined ? { dir: localDirection } : {}),
      ...(Object.hasOwn(componentProps, 'name') ? { name } : {}),
      ...(Object.hasOwn(componentProps, 'readonly') ? { readonly } : {}),
      onfocusin: componentRootFocus, onfocusout: componentRootBlur,
      onkeydown: componentRootKeydown, onkeyup: componentRootKeyup, onclick: componentRootClick };
    const own = ownComponentProps(rootSlot);
    const attrs = {} as SelectRootContext<RootElement>['attributes'];
    return {
      attributes: mergeSelectComponentAttributes(attrs, generated, own, 'root'),
      register: registerComponentRoot
    };
  }
  function componentInputContext() {
    const aria = Object.fromEntries(Object.entries(nativeAttributes).filter(([key]) => key.startsWith('aria-')));
    const rawStyle = componentInputRawStyle();
    const styleText = rawStyle === null || typeof rawStyle === 'string' ? rawStyle : resolveSelectStyleFrame(rawStyle).text;
    const generated = { id: controlId, type: 'text', ...aria,
      readonly: Boolean(readonly), tabindex: editorTabIndex, maxlength: editorMaxLength,
      style: styleText, autofocus: attributes.autofocus, ...selectEditorAutofocusAttributes(editorAutoFocus),
      autocomplete: attributes.autocomplete || 'new-password',
      class: [`${prefix}-input`, semantics.classes.input].filter(Boolean).join(' '),
      disabled: blocked, value: searchText,
      oninput: componentInputChange, onkeydown: componentInputKeydown,
      onblur: () => { enterLock = false; },
      onpaste: handleEditorPaste,
      oncompositionstart: startEditorComposition,
      oncompositionend: endEditorComposition,
      role: 'combobox', 'aria-expanded': visible, 'aria-haspopup': 'listbox',
      'aria-owns': visible ? `${controlId}_list` : undefined, 'aria-autocomplete': 'list',
      'aria-controls': visible ? `${controlId}_list` : undefined,
      'aria-activedescendant': visible ? `${controlId}_list_${active}` : undefined };
    const own = ownComponentProps(inputSlot);
    const fallback = typeof inputSlot === 'object' ? { placeholder: placeholderText } : {};
    const attrs = mergeSelectComponentAttributes<Record<string, unknown>>(
      {},
      { ...fallback, ...generated },
      own,
      'input'
    );
    attrs.style = styleText;
    return { attributes: attrs, register: registerComponentInput };
  }
  function componentInputRawStyle() {
    const own = ownComponentProps(inputSlot);
    return own && Object.hasOwn(own, 'style') ? Reflect.get(own, 'style') as SelectStyle | undefined : semantics.styles.input;
  }
  function componentDefaultRootAttributes() {
    const { tabindex: _tabindex, maxlength: _maxlength, autofocus: _autofocus,
      onpaste: _onpaste, oncompositionstart: _oncompositionstart, oncompositionend: _oncompositionend,
      ...remaining } = nativeAttributes;
    return { ...Object.fromEntries(Object.entries(remaining).filter(([key]) => !key.startsWith('aria-'))),
      ...(Object.hasOwn(componentProps, 'name') ? { name } : {}),
      ...(Object.hasOwn(componentProps, 'readonly') ? { readonly } : {}),
      onfocusin: componentRootFocus, onfocusout: componentDefaultRootBlur,
      onkeydown: componentRootKeydown, onkeyup: componentRootKeyup };
  }
  let componentRootAttributes = $derived.by(componentDefaultRootAttributes);
  let rootContext = $derived.by(componentRootContext);
  let componentEditorContext = $derived.by(componentInputContext);
  function readComponentState() {
    return { visible, blocked, readonly, openOnFocus, active, rows: optionList.items, popup, customPopup,
      onFocus, onBlur, onKeyDown, onKeyUp, onClick, onMouseDown, onOpenChange };
  }
  let committedComponentState = untrack(readComponentState);
  function readComponentInputAttributes(): Record<string, unknown> {
    if (!inputSlot) {
      return {};
    }
    return componentEditorContext.attributes;
  }
  let committedComponentInputAttributes = untrack(readComponentInputAttributes);
  $effect(() => { committedComponentState = readComponentState(); });
  $effect(() => { committedComponentInputAttributes = readComponentInputAttributes(); });
  $effect(() => {
    const attrs = inputSlot ? componentEditorContext.attributes : undefined;
    const accepted = attrs?.value;
    const control = editor;
    if (inputSlot && control && accepted !== undefined && accepted !== null) {
      const text = String(accepted);
      if ((control instanceof HTMLTextAreaElement || control instanceof HTMLInputElement
        && (attrs?.type !== 'number' || control.ownerDocument.activeElement !== control))
        && control.defaultValue !== text) {
        control.defaultValue = text;
      }
    }
    componentInputStyle.commit(inputSlot ? control : undefined, resolveSelectStyleFrame(componentInputRawStyle()), {
      lifetime: rootSlot ? undefined : 'single', syncWidth: false, value: searchText
    });
  });
  $effect(() => {
    const disabled = blocked, expanded = visible, overridden = Boolean(rootSlot) || Boolean(inputSlot);
    if (!overridden) {
      return;
    }
    untrack(() => {
      if (disabled) {
        void resolvedSuffix;
        focused = false;
        requestComponentOpen(false, expanded);
      }
    });
  });
  export function focus(options?: FocusOptions) {
    if (customRoot) {
      if (arguments.length) {
        return focusSelectComponent(customRoot.registration, options);
      }
      return focusSelectComponent(customRoot.registration);
    }
    if (customInput) {
      return focusSelectComponent(customInput.registration, options);
    }
    defaultEditor?.focus(options);
  }
  export function blur() {
    if (customRoot) {
      return blurSelectComponent(customRoot.registration);
    }
    if (customInput) {
      return blurSelectComponent(customInput.registration);
    }
    defaultEditor?.blur();
  }
  export function scrollTo(config?: SelectScrollConfig | null) {
    optionList.scrollTo(config);
  }
</script>

<style>
  .auto-complete {
    display: inline-flex;
    width: 100%;
    min-width: 0;
  }
  .auto-complete[data-ant-auto-complete-customize] {
    height: auto;
    min-height: var(--ant-native-select-height);
    padding: 0;
  }
  [data-ant-auto-complete-content] {
    flex: 1;
    min-width: 0;
  }
  .auto-complete [data-ant-auto-complete-input] {
    position: absolute;
    inset: 0;
    width: 100%;
    min-width: 0;
    padding: 0;
    border: 0;
    outline: 0;
    background: transparent;
    color: var(--ant-native-select-color, var(--ant-color-text));
    font: inherit;
    line-height: inherit;
    opacity: 1;
  }
  .auto-complete:where([data-ant-auto-complete-legacy-color]) > [data-ant-auto-complete-content] { -webkit-text-fill-color: transparent; }
  .auto-complete:where([data-ant-auto-complete-legacy-color]) > :where([data-ant-auto-complete-content]) > [data-ant-auto-complete-input] {
    color: inherit;
    -webkit-text-fill-color: currentColor;
  }
  .auto-complete:where([data-ant-auto-complete-legacy-color]) > :where([data-ant-auto-complete-content]) > [data-ant-auto-complete-placeholder] { -webkit-text-fill-color: currentColor; }
  .auto-complete:where([data-ant-auto-complete-legacy-color]) > :where([data-ant-auto-complete-content]) > :not([data-ant-auto-complete-input]):not([data-ant-auto-complete-placeholder]) {
    opacity: 0;
    -webkit-text-fill-color: currentColor;
  }
  [data-ant-auto-complete-input]::placeholder { color: var(--ant-color-text-placeholder); }
  [data-ant-auto-complete-content]:has(> [data-ant-auto-complete-placeholder]) > [data-ant-auto-complete-input]::placeholder { color: transparent; }
  .auto-complete:focus-within {
    outline: 2px solid var(--ant-color-primary);
    outline-offset: 2px;
  }
  .auto-complete[data-ant-auto-complete-source-theme]:focus-within {
    outline: 0;
    outline-offset: 0;
  }
  .auto-complete[data-ant-auto-complete-source-theme][data-ant-auto-complete-customize] { min-height: 0; }
  .auto-complete[data-ant-auto-complete-component-input] {
    height: auto;
    min-height: 0;
    align-items: flex-start;
  }
  .auto-complete[data-ant-auto-complete-component-input] > [data-ant-auto-complete-content] {
    flex: 1 1 auto;
    /* A filled field hides ::before, and the absolutely positioned editor contributes no height. */
    min-height: 1lh;
  }
  .clear {
    display: flex;
    flex: none;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ant-color-text-tertiary);
    cursor: pointer;
  }
  .clear:focus-visible { outline: 2px solid var(--ant-color-primary); }
  .feedback-suffix {
    display: block;
    flex: none;
  }
  /* The retained native popup is a child; Source's portal does not affect :last-child. */
  .auto-complete[data-ant-select-prefix]:not(:has(> .clear)) > .feedback-suffix { opacity: 1; }
  [data-ant-auto-complete-source-theme] .clear {
    display: inline-block;
    flex: 0 1 auto;
    color: var(--ant-color-text-quaternary);
  }
  [data-ant-auto-complete-source-theme] .clear:hover { color: var(--ant-color-icon); }
  [data-ant-auto-complete-source-theme] .clear:focus-visible { opacity: 1; }
  .popup {
    position: fixed;
    margin: 0;
    border: 0;
    overflow: visible;
  }
  .popup[hidden] { pointer-events: none; }
  [data-ant-auto-complete-item] {
    display: block;
    width: 100%;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: start;
  }
  /* Options follow rc-select's flex column layout. An empty result stays a regular block. */
  .popup[data-ant-auto-complete-source-popup]:not([hidden]) {
    display: flex;
    flex-direction: column;
  }
  .popup[data-ant-auto-complete-custom-popup]:not([hidden]) { display: block; }
  [data-ant-auto-complete-source-popup] [data-ant-auto-complete-item] {
    flex: none;
    font-size: var(--ant-select-option-font-size);
    line-height: var(--ant-select-option-line-height);
    font-weight: 400;
    color: var(--ant-color-text);
  }
  [data-ant-auto-complete-source-popup] [data-ant-auto-complete-item-option] { display: flex; }
  [data-ant-auto-complete-source-popup] [data-ant-auto-complete-item-group] {
    font-size: var(--ant-font-size-sm);
    color: var(--ant-color-text-description);
  }
  [data-ant-auto-complete-source-popup] [data-ant-auto-complete-item-option-disabled] { color: var(--ant-color-text-disabled); }
</style>

<svelte:document onreset={handleReset} />
{#snippet menu()}
{#snippet optionRow(entry: Entry, info: SelectOptionListRenderInfo)}
  {@const index = info.index}
  {@const content = selectDataContent(entry) as RenderEmptyContent}
  {@const title = selectDataTitle(entry) as string | undefined}
  {@const physical = selectDataAttributes(entry, fields).physical}
  {@const aria = info.virtual
    ? { 'aria-selected': undefined, 'aria-disabled': info.attributes['aria-disabled'] }
    : info.attributes}
  {#if entry.group}<div data-ant-auto-complete-item data-ant-auto-complete-item-group
    class={[`${prefix}-item ${prefix}-item-group`, entry.data.className as string | undefined]}
    {title} {@attach info.attach}><RenderContent value={content} /></div>
  {:else}
    {@const optionForRender = entry as SelectFlattenOption<string, OptionType>}
    {@const rowStyle = createSelectStyle(() => mergeSelectStyle(semantics.styles.popup.listItem, entry.data.style))}
    {@const initialRowStyle = untrack(rowStyle.initialStyle)}
    {@const menuIcon = resolveSelectMenuIcon(menuItemSelectedIcon, config.select?.menuItemSelectedIcon, null,
      { value: entry.value, disabled: Boolean(entry.data.disabled), isSelected: false })}
    <button data-ant-auto-complete-item data-ant-auto-complete-item-option
      {...physical}
      data-ant-auto-complete-item-option-disabled={entry.data.disabled || undefined}
      type="button" tabindex={Object.hasOwn(physical, 'tabindex') ? physical.tabindex as number | undefined : -1}
      disabled={Boolean(entry.data.disabled)}
      {...aria}
      {@attach info.attach}
      class={[
          `${prefix}-item ${prefix}-item-option`,
          componentTheme.className && entry.groupOption && `${prefix}-item-option-grouped`,
          index === active && `${prefix}-item-option-active`,
          entry.data.disabled && `${prefix}-item-option-disabled`,
          entry.data.className as string | undefined,
          entry.data.class as string | undefined,
          semantics.classes.popup.listItem
        ]}
      {...selectStyleAttributes(mergeSelectStyle(semantics.styles.popup.listItem, entry.data.style))} style={initialRowStyle} {title}
      {@attach rowStyle.attach}
      onpointermove={event => {
          const callback = physical.onpointermove;
          if (typeof callback === 'function') callback(event);
          if (!entry.data.disabled && index !== active) {
            handleReservePointerUpdate();
            activate(index);
          }
        }}
      onmousemove={() => {
          if (!entry.data.disabled && index !== active) {
            handleReservePointerUpdate();
            activate(index);
          }
        }}
      onclick={() => choose(entry)}>
      <span class={componentTheme.className ? `${prefix}-item-option-content` : undefined}>
        {#if typeof optionRender === 'function'}{@render optionRender(optionForRender, { index })}
        {:else if optionRender}<RenderContent value={optionRender.render(optionForRender, { index })} />
        {:else}<RenderContent value={content} />{/if}
      </span>{#if menuIcon.visible}<span {...{ class: `${prefix}-item-option-state`, unselectable: 'on', 'aria-hidden': 'true', style: 'user-select: none;', onmousedown: menuMouseDown }}>{#if menuIcon.fallback}<span class={`${prefix}-item-option-state-icon`}><RenderContent value={menuIcon.content} /></span>{:else}<RenderContent value={menuIcon.content} />{/if}</span>{/if}
    </button>
  {/if}
{/snippet}
{#if optionList.items.length}
  <SelectOptionList model={optionList} renderItem={optionRow} id={`${controlId}_list`}
    prefixCls={prefix} class={semantics.classes.popup.list} style={semantics.styles.popup.list}
    bind:listElement={menuElement}
    {direction} {showScrollBar} activeIndex={active} ariaLabel={listLabel}
    onScroll={onPopupScroll} />
{:else}
  <div bind:this={menuElement} class={`${prefix}-item-empty`} role="listbox"
    id={`${controlId}_list`} aria-label={listLabel}><RenderContent value={notFoundContent} /></div>
{/if}
{/snippet}

{#snippet downIcon()}<SelectIcon name="down" />{/snippet}
{#snippet searchIcon()}<SelectIcon name="search" />{/snippet}
{#snippet spinnerIcon()}<SelectIcon name="loading" />{/snippet}
{#snippet clearGlyph()}<SelectIcon name="close-circle" />{/snippet}

{#snippet componentPopup(view: { mounted: boolean; content: PopupContent })}
{#if view.mounted}
    {@const initialPopupStyle = untrack(() => popupStyle.initialStyle())}
    <div data-ant-select-prefix={prefix} data-ant-select-root-prefix={rootPrefix}
      data-ant-select-popup-motion
      data-ant-auto-complete-source-popup={Boolean(componentTheme.className) && entries.length > 0 || undefined}
      data-ant-auto-complete-custom-popup={customPopup || undefined}
      bind:this={popup} popover="manual" hidden={!popupVisible || !shown} onclick={handlePopupClick}
      class={[`popup ${prefix}-dropdown ant-select-css-var`, componentTheme.className,
          componentTheme.className && entries.length > 0 && `${prefix}-source-popup`,
          componentTheme.className && direction === 'rtl' && `${prefix}-dropdown-rtl`,
          popupPlacement && `${prefix}-dropdown-placement-${popupPlacement}`,
          popupMotionState.className, !popupVisible && `${prefix}-dropdown-hidden`,
          rootClassName, semantics.classes.popup.root]} dir={direction}
      {...selectStyleAttributes(popupRootStyle)} {...popupPortalAttributes} style={initialPopupStyle}
      onfocusout={handlePopupFocusOut}
      onmouseenter={handleReservePointerUpdate}
      {@attach popupStyle.attach}
      {@attach popupMotion.attach}
      {@attach portal}
      aria-label={listLabel}>
      <SelectPopupContent value={view.content} origin={menu} active={visible} isolate={Boolean(popupRender)} />
    </div>
  {/if}
{/snippet}

{#snippet body(view: { mounted: boolean; content: PopupContent })}
{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`auto-complete-prefix:${prefix}:${rootPrefix}`} />{/if}{#if motionCss}<ThemeScopeStyle css={motionCss} scope={`select-popup-motion:${prefix}:${rootPrefix}`} />{/if}
{#if rootSlot}<SelectComponent component={rootSlot} context={rootContext} root />{@render componentPopup(view)}{:else}
<!-- svelte-ignore a11y_no_static_element_interactions (The root forwards mouse focus to the native input, which handles the keyboard.) --><div data-ant-select-prefix={prefix} data-ant-select-root-prefix={rootPrefix}
  data-ant-select-icon-prefix={customIconPrefix}
  data-ant-auto-complete-source-theme={Boolean(componentTheme.className) || undefined}
  title={attributes.title}
  {...{ loadingIcon: selectIconAttribute(loadingIcon) }}
  data-ant-auto-complete-customize={Boolean(children) || undefined}
  data-ant-auto-complete-legacy-color={legacyColor || undefined}
  bind:this={defaultRoot} dir={direction}
  data-ant-auto-complete-component-input={Boolean(inputSlot) || undefined}
  {...selectComponentHydrationAttributes(Boolean(inputSlot))}
  {...inputSlot ? componentRootAttributes : { onkeydown: defaultRootKeydown, onkeyup: onKeyUp }}
  {...selectStyleAttributes(semantics.styles.root)} style={initialRootStyle} {@attach rootStyle.attach}
  onmousedown={handleRootMouseDown}
  class={[
      `auto-complete ${prefix} ant-select-css-var ${prefix}-single ${prefix}-auto-complete ${prefix}-show-search`,
      componentTheme.className,
      componentTheme.className && `${prefix}-source-theme`,
      componentTheme.className && showClear && `${prefix}-allow-clear`,
      componentTheme.className && direction === 'rtl' && `${prefix}-rtl`,
      `${prefix}-${appearance}`,
      resolvedSize === 'large' && `${prefix}-lg`,
      resolvedSize === 'small' && `${prefix}-sm`,
      focused && `${prefix}-focused`,
      visible && `${prefix}-open`,
      blocked && `${prefix}-disabled`,
      resolvedStatus && `${prefix}-status-${resolvedStatus}`,
      feedback.hasFeedback && `${prefix}-has-feedback`,
      resolvedSuffix.hasSuffix && `${prefix}-show-arrow`,
      loading && `${prefix}-loading`,
      feedback.isFormItemInput && `${prefix}-in-form-item`,
      children && `${prefix}-customize`,
      compactClasses(prefix, direction, compact),
      config.select?.class,
      className,
      semantics.rootClass
    ]}>
  {#if prefixContent}{@const prefixStyle = createSelectStyle(() => semantics.styles.prefix)}{@const initialPrefixStyle = untrack(prefixStyle.initialStyle)}<div class={[`${prefix}-prefix`, semantics.classes.prefix]}
    {...selectStyleAttributes(semantics.styles.prefix)} style={initialPrefixStyle} {@attach prefixStyle.attach}><RenderContent value={prefixContent} /></div>{/if}<div data-ant-auto-complete-content class={[`${prefix}-content`,
      !legacyColor && hasDisplayValue && `${prefix}-content-has-value`,
      !legacyColor && searchText && `${prefix}-content-has-search-value`,
      !legacyColor && hasSelectedStyle && `${prefix}-content-has-option-style`, semantics.classes.content]}
    {...selectStyleAttributes(semantics.styles.content)} style={initialContentStyle} {@attach contentStyle.attach}
    title={hasSelectedStyle ? undefined : selectedTitle}>
    {#if children}{@render children(input)}{:else if inputSlot}<SelectComponent component={inputSlot} context={componentEditorContext} />{:else}
      {#if displayValue}
        {#if hasSelectedStyle}{@const valueStyle = createSelectStyle(() => mergeSelectStyle(searchText ? { visibility: 'hidden' } : undefined, selectedStyle))}{@const initialValueStyle = untrack(valueStyle.initialStyle)}<div class={[`${prefix}-content-value`, selectedClass]}
          {...selectStyleAttributes(mergeSelectStyle(searchText ? { visibility: 'hidden' } : undefined, selectedStyle))} style={initialValueStyle} {@attach valueStyle.attach}
          title={selectedTitle}><RenderContent value={displayLabel} /></div>
        {:else}<RenderContent value={displayLabel} />{/if}
      {:else}{@const placeholderStyle = createSelectStyle(() => mergeSelectStyle(searchText ? { visibility: 'hidden' } : undefined, semantics.styles.placeholder))}{@const initialPlaceholderStyle = untrack(placeholderStyle.initialStyle)}<div data-ant-auto-complete-placeholder class={[`${prefix}-placeholder`, semantics.classes.placeholder]}
          {...selectStyleAttributes(mergeSelectStyle(searchText ? { visibility: 'hidden' } : undefined, semantics.styles.placeholder))} style={initialPlaceholderStyle} {@attach placeholderStyle.attach}><RenderContent value={placeholder} /></div>
      {/if}<input {...nativeAttributes} {...input.attributes} use:register data-ant-auto-complete-input
        class={[`${prefix}-input`, semantics.classes.input]} type="text" />
    {/if}
  </div>{#if resolvedSuffix.visible}{@const suffixStyle = createSelectStyle(() => semantics.styles.suffix)}{@const initialSuffixStyle = untrack(suffixStyle.initialStyle)}<div class={[`${prefix}-suffix`, 'feedback-suffix', loading && `${prefix}-suffix-loading`, semantics.classes.suffix]} {...selectStyleAttributes(semantics.styles.suffix)} style={initialSuffixStyle} {@attach suffixStyle.attach} {...{ onmousedown: suffixMouseDown }}><RenderContent value={resolvedSuffix.content} />{#if resolvedSuffix.appendFeedback && feedback.icon}<FormFeedbackIcon descriptor={feedback.icon} />{/if}</div>{/if}{#if showClear}{@const clearStyle = createSelectStyle(() => semantics.styles.clear)}{@const initialClearStyle = untrack(clearStyle.initialStyle)}<button type="button" class={['clear', componentTheme.className && `${prefix}-clear`, semantics.classes.clear]} {...selectStyleAttributes(semantics.styles.clear)} style={initialClearStyle} {@attach clearStyle.attach} aria-label={clearIcon.label} onmousedown={handleClearMouseDown} onkeydown={handleClearKeyDown} onclick={handleClear}>
    <RenderContent value={clearIcon.content} />
  </button>{/if}{@render componentPopup(view)}
</div>{/if}

{/snippet}

{@render body(popupView)}
