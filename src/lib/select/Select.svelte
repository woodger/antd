<script lang="ts" generics="Value extends string | number = string, Mode extends 'multiple' | 'tags' | undefined = undefined, OptionType extends object = SelectOption<Mode extends 'tags' ? Value | string : Value>, LabelInValue extends boolean = false, RootElement extends HTMLElement = HTMLDivElement, EditorElement extends HTMLElement = HTMLInputElement">
  import '../style/base.css';
  import './select.css';
  import '../vendor/tree-select-popup-motion.css';
  // Connects selection, search, and list visibility to the Select editor and popup. The label cache
  // is separate from options, and handlers emit events.
  import { onMount, onDestroy, tick, untrack, type Snippet } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { getSelectPrefixCss } from './select-prefix.engine';
  import { defaultIconPrefix } from '../icon/icon-prefix.engine';
  import { useVariant } from '../config-provider/variant.svelte';
  import RenderEmpty from '../empty/RenderEmpty.svelte';
  import RenderContent from '../RenderContent.svelte';
  import SelectPopupContent from './SelectPopupContent.svelte';
  import { hasSelectControlSemantics, hasSelectDisplayContent, mergeSelectSemanticMaps, mergeSelectStyle, resolveSelectSemanticValue, serializeSelectStyle } from './select-semantic.engine';
  import { createSelectStyle, selectStyle, selectStyleAttributes } from './select-style.model.svelte';
  import { resolveSelectPopupRootStyle, resolveSelectStyleFrame } from './select-style.engine';
  import { createSelectComponentInputStyle, type SelectComponentInputLifetime } from './select-component-input-style.dom';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useToken, useRuntimeStyles } from '../theme/theme-context.svelte';
  import { useZIndex } from '../popup/z-index-context.svelte';
  import SelectOptionList from './SelectOptionList.svelte';
  import { createSelectOptionList } from './select-option-list.model.svelte';
  import type { SelectOptionListItem, SelectOptionListRenderInfo } from './select-option-list.types';
  import { createSelectActive } from './select-active.model.svelte';
  import { dismissSelectEditorEscape, selectPlatformKeyOffset } from './select-keyboard.dom';
  import { connectPopup, getPopupActiveElement, isNativeOutsidePress, isPopupFocusWithin }
    from '../popup/popup.dom';
  import { handlePopupClick } from '../popup/popup-ownership.dom';
  import { selectPopupMotionCss, selectPopupMotionName } from '../popup/select-popup-motion.engine';
  import { createPopupCssMotion } from '../popup/popup-css-motion.model.svelte';
  import { createTreeSelectAlign } from '../tree-select/tree-select-align.dom';
  import { createOverlayStyle } from '../popup/overlay-style.model.svelte';
  import { serializeInlineStyleLayers } from '../style/inline-style.engine';
  import { createPopupContainer } from '../popup/popup-container.model.svelte.js';
  import { useCompact } from '../space/space-compact-context';
  import { compactClasses } from '../space/space-compact.engine';
  import { useFormField } from '../form/form-context';
  import { useFormItemStatusContext } from '../form/form-item-status';
  import { useFormFeedback } from '../form/form-feedback-context';
  import FormFeedbackIcon from '../form/FormFeedbackIcon.svelte';
  import {
    getEnabledIndex,
    isSelectCountReached,
    isSelectOptionDisabled,
    matchesSelectDataLabel
  } from './select.engine';
  import {
    selectFields,
    collectSelectData,
    flattenSelectData,
    filterSelectData,
    sortSelectData,
    copySelectData,
    selectDataAttributes,
    selectDataContent,
    selectDataTitle
  } from './select-data.engine';
  import type { SelectDataRow, SelectOptionSnapshot } from './select-data.types';
  import {
    emptySelectValueCache, resolveSelectValueCache, rememberSelectOptions, convertSelectValues,
    selectValueDrafts,
    selectValueRaw, selectValueEvent, selectValueOutput, selectValueText, selectValueTitle, keepSelectSuppliedValue,
    hasSelectLabelFeatures,
    type SelectValueItem
  } from './select-value.engine';
  import { ruRU, type SelectOption, type RenderEmptyContent } from '../types';
  import type {
    SelectProps,
    SelectScrollConfig,
    SelectFlattenOption,
    SelectSearchConfig,
    SelectTagPlaceholder,
    SelectTagInfo,
    SelectTagRender,
    SelectLabelRenderInfo,
    SelectSemanticInfo,
    SelectConfigSemanticInfo,
    SelectStyle
  } from './select.types';
  import { getSelectTagText } from './select-tag-text.engine';
  import {
    getSelectTagPlaceholderTitle, isSelectTagPlaceholderProducer, resolveSelectTagView
  } from './select-tag-render.engine';
  import { getSelectTagOptions } from './select-tags.engine';
  import { getSelectTagOverflow } from './select-tag-overflow.engine';
  import { connectSelectTagOverflow, measureSelectInput, measureSelectSourceInput } from './select-tag-overflow.dom';
  import { connectTreeSelectComponentOverflow } from '../tree-select/tree-select-component-overflow.dom';
  import type { TreeSelectComponentOverflowLayout } from '../tree-select/tree-select-component-overflow.engine';
  import {
    captureSelectEditorPaste, readSelectEditorText, resolveSelectTokenOptions,
    selectUsesNewlineTokens, splitSelectTokens, type SelectEditorPaste
  } from './select-token.engine';
  import SelectComponent from './SelectComponent.svelte';
  import { clearSelectComponentHydration, selectComponentHydrationAttributes, takeSelectComponentHydration } from './select-components-hydration.dom';
  import type { SelectRootRegistration, SelectInputRegistration } from './select-components.types';
  import { mergeSelectComponentAttributes, focusSelectComponent, blurSelectComponent, selectComponentNativeElement, selectComponentInputElement } from './select-components.engine';
  import { treeSelectNativeKeyCancelled } from '../tree-select/tree-select-components.engine';
  import SelectIcon from './SelectIcon.svelte';
  import {
    resolveSelectSuffix, resolveSelectMenuIcon, resolveSelectRemoveIcon, resolveSelectClear,
    selectRemoveFallbackClass
  } from './select-icons.engine';
  import { selectIconAttribute } from './select-icon-attribute.engine';
  import { connectSelectMouseBoundary } from './select-mouse-boundary.dom';
  import { connectSelectPopupPress, hasSelectOwnedFocus } from './select-popup-boundary.dom';
  import { createSelectSearchKeyLock } from './select-search-key-lock.dom';
  import {
    createSelectEditorAutofocus, selectEditorAutofocus, selectEditorAutofocusAttributes
  } from './select-editor-focus.dom';

  type RawValue = Value | string;
  type OptionValue = Mode extends 'tags' ? RawValue : Value;
  type Row = SelectDataRow<RawValue, OptionType>;
  type OptionSnapshot = SelectOptionSnapshot<OptionType>;

  let {
    open = $bindable<boolean | undefined>(),
    open: providedOpen,
    value = $bindable<SelectProps<Value, Mode, OptionType, LabelInValue, RootElement, EditorElement>['value']>(),
    value: providedValue,
    nativeElement = $bindable(),
    inputElement = $bindable(),
    ...componentProps
  }: SelectProps<Value, Mode, OptionType, LabelInValue, RootElement, EditorElement> = $props();
  let {
    _autoWidth = false,
    prefixCls,
    components,
    prefix: leading,
    suffix,
    suffixIcon,
    loadingIcon,
    menuItemSelectedIcon,
    removeIcon,
    rootClassName,
    classNames,
    styles,
    popupRender,
    popupStyle: authoredPopupStyle,
    options = [],
    fieldNames,
    optionLabelProp,
    labelInValue,
    labelRender,
    optionRender,
    mode,
    defaultOpen,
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
    popupMatchSelectWidth,
    listHeight = 256,
    listItemHeight,
    showScrollBar,
    defaultActiveFirstOption = true,
    onActive,
    tokenSeparators,
    maxCount,
    maxLength: _maxLength,
    maxTagTextLength,
    maxTagCount,
    maxTagPlaceholder,
    tagRender,
    defaultValue,
    size,
    variant,
    showSearch,
    loading,
    notFoundContent,
    onPopupScroll,
    getPopupContainer,
    allowClear,
    status,
    disabled,
    id,
    name,
    placeholder,
    onValueChange,
    onChange,
    onSelect,
    onDeselect,
    onClear,
    onOpenChange,
    onInputKeyDown, onKeyDown, onKeyUp, onFocus, onBlur, onClick, onMouseDown,
    onMouseEnter,
    onMouseLeave,
    onmousedown,
    onkeydown,
    onbeforeinput,
    onpaste,
    oncompositionstart,
    oncompositionend,
    onfocus,
    onblur,
    onclick,
    style,
    class: className = '',
    ...attributes
  } = $derived(componentProps);

  const config = useConfig();
  const tokens = useToken();
  const direction = $derived(localDirection ?? config.direction);
  const requestedPlacement = $derived(
    placement ?? (direction === 'rtl' ? 'bottomRight' : 'bottomLeft')
  );
  let { virtual, title: rootTitle, ...nativeAttributes } = $derived(attributes);
  let editorTabIndex = $derived(Object.hasOwn(attributes, 'tabindex') ? attributes.tabindex : tabIndex);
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
  const componentTheme = useComponentTheme('Select');
  const layer = useZIndex('popup');
  const compact = useCompact();
  const controlRef = {
    get nativeElement() {
      return rootSlot ? reference : container;
    },
    focus,
    blur
  };
  const field = useFormField(() => controlRef);
  const itemStatus = useFormItemStatusContext();
  const feedback = useFormFeedback();
  let appearance = $derived(variantContext.variant);
  let mergedShowSearch = $derived(showSearch ?? config.select?.showSearch);
  let mergedAllowClear = $derived(allowClear ?? config.select?.allowClear ?? false);
  let semanticSize = $derived(size ?? compact?.size ?? config.explicitComponentSize);
  const generatedId = $props.id();
  const initialDefault = untrack(
    () => Array.isArray(defaultValue) ? [...defaultValue] : defaultValue
  );
  const initialMultiple = untrack(() => mode === 'multiple' || mode === 'tags');
  let useDefault = $state(true);
  let internalOpen = $state(untrack(() => defaultOpen ?? false));
  let isOpen = $derived(providedOpen ?? internalOpen);
  let openOnFocus = $derived(showAction?.includes('focus') === true);
  let previousOwnerOpen = untrack(() => providedOpen);
  let hydrated = $state(false);
  let focused = $state(false);
  let committedOpenChange = untrack(() => onOpenChange);
  let committedKeyDown = untrack(() => onKeyDown);
  let closeRequestRevision = 0;
  let clearingSelection = false;
  let submittingTagQuery: string | undefined;
  let committedBlur = untrack(() => onblur);
  let committedPublicBlur = untrack(() => onBlur);
  $effect(() => {
    committedOpenChange = onOpenChange;
    committedKeyDown = onKeyDown;
    committedBlur = onblur;
    committedPublicBlur = onBlur;
  });
  let internalSearch = $state('');
  let searchConfig = $derived<SelectSearchConfig<RawValue, OptionType>>(
    { ...(typeof mergedShowSearch === 'object' ? mergedShowSearch : {}) }
  );
  let controlledSearch = $derived(searchConfig.searchValue);
  let search = $derived(controlledSearch ?? internalSearch);
  let searchCallback = $derived(searchConfig.onSearch);
  let filter = $derived(searchConfig.filterOption ?? true);
  let autoClearSearch = $derived(searchConfig.autoClearSearchValue ?? true);
  let cachedData = $state.raw(emptySelectValueCache<RawValue, OptionType>());
  let internalLabels = $state.raw<readonly SelectValueItem<RawValue>[]>();
  let uncontrolledLabels = $state.raw<readonly SelectValueItem<RawValue>[]>();
  let labelFeaturesUsed = $state(untrack(() => hasSelectLabelFeatures(
    labelInValue, optionLabelProp, labelRender,
    selectValueDrafts(
      value !== undefined ? value : initialDefault,
      initialMultiple
    )
  )));
  let activeIndex = $state(-1);
  let componentAccessibilityIndex = $state(0);
  let container = $state<HTMLDivElement>();
  let defaultReference = $state<HTMLDivElement>();
  let defaultControl = $state<HTMLInputElement>();
  let customRoot = $state.raw<{ registration: SelectRootRegistration<RootElement> }>();
  let customInput = $state.raw<{ registration: SelectInputRegistration<EditorElement> }>();
  let rootSlot = $derived(components?.root);
  let inputSlot = $derived(!rootSlot && components?.input);
  let editorAutoFocus = $derived(selectEditorAutofocus(
    autoFocus, Object.hasOwn(attributes, 'autofocus'), ownComponentProps(inputSlot)
  ));
  const { commit: commitEditorAutofocus } = createSelectEditorAutofocus();
  let reference = $derived(rootSlot ? selectComponentNativeElement(customRoot?.registration) : defaultReference);
  let control = $derived((rootSlot ? selectComponentInputElement(customRoot?.registration)
    : inputSlot ? selectComponentInputElement(customInput?.registration) : defaultControl) as HTMLInputElement | undefined);
  let rootContext = $derived(rootSlot ? componentRootContext() : undefined);
  let inputContext = $derived(inputSlot ? componentInputContext() : undefined);
  const componentInputStyle = createSelectComponentInputStyle();
  let componentInputWidth = $state<number>();
  // Disabling search hides the local draft without dropping the filter or moving the active row.
  const hideMultipleQuery = $derived(mode === 'multiple' && autoClearSearch && !(hydrated && isOpen));
  const componentInputValue = $derived.by(() => !canSearch || hideMultipleQuery ? '' : search);
  // The standard editor exposes a supplied query in server markup until hydration.
  const nativeEditorQuery = $derived(hydrated ? componentInputValue : search);
  function componentInputLifetime(): SelectComponentInputLifetime {
    return rootSlot ? undefined : multiple ? 'multiple' : 'single';
  }
  let committedInputAttributes: Record<string, unknown> = {};
  $effect(() => {
    const context = inputContext;
    committedInputAttributes = context?.attributes as Record<string, unknown> ?? {};
    const input = control;
    const value = committedInputAttributes.value;
    if (inputSlot && input && value != null) {
      const text = String(value);
      if (input.value !== text) input.value = text;
      // React DOM mirrors controlled value to defaultValue before layout measurement.
      // A focused number input retains its existing default until blur.
      if ((input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement
        && (committedInputAttributes.type !== 'number' || input.ownerDocument.activeElement !== input))
        && (input.defaultValue !== text || input instanceof HTMLInputElement && !input.hasAttribute('value'))) {
        input.defaultValue = text;
      }
    }
    // This effect already runs after attrs/value forwarding for ordinary snippets.
    // Read raw object styles as well as the serialized public context: width 20
    // -> '20px' must apply even when attrs.style itself has not changed.
    componentInputWidth = componentInputStyle.commit(inputSlot ? input : undefined,
      componentInputStyleFrame(), { lifetime: componentInputLifetime(), syncWidth: multiple,
        value: componentInputValue });
  });
  let list = $state<HTMLDivElement>();
  const ownedPopups = new WeakSet<EventTarget>();
  let popupPress: ReturnType<typeof connectSelectPopupPress> | undefined;
  $effect(() => {
    const popup = list;
    if (!popup) {
      return;
    }

    ownedPopups.add(popup);
    const connection = connectSelectPopupPress(popup, preservePopupMouseFocus, popupMouseDown);
    popupPress = connection;
    return () => {
      connection.disconnect();
      popupPress = undefined;
    };
  });
  $effect(() => {
    const selector = reference;
    if (selector && (onMouseEnter || onMouseLeave)) {
      return connectSelectMouseBoundary(selector, () => list, onMouseEnter, onMouseLeave);
    }
  });
  let menuElement = $state<HTMLDivElement>();
  let contentElement = $state<HTMLDivElement>();
  let responsiveCount = $state(Number.POSITIVE_INFINITY);
  let componentOverflow = $state.raw<TreeSelectComponentOverflowLayout>();
  let componentInputSuffix = $state<HTMLDivElement>();
  const tagElements = new Map<RawValue, HTMLElement>();
  let shown = $state(false);
  let popupPlacement = $state<string>();
  let typeahead = '';
  let lastTyped = 0;
  let composing = false;
  let enterLocked = false;
  let tabKeyDown = false;
  const searchKeyLock = createSelectSearchKeyLock();
  let mouseActivated = false;
  let forwardedSelectorClick: { openBeforeFocus: boolean | undefined; event?: MouseEvent } | undefined;
  let editorPaste: SelectEditorPaste | undefined;
  let controlId = $derived(id ?? field?.id ?? `ant-select-${generatedId}`);
  let tagMode = $derived(mode === 'tags');
  let multiple = $derived(mode === 'multiple' || tagMode);
  let canSearch = $derived(tagMode || (typeof mergedShowSearch === 'object' ? true : mergedShowSearch ?? multiple));
  // Readonly excludes the input from native validation. required in multiple mode blocks input through beforeinput.
  let isReadOnly = $derived(!canSearch && (!multiple || !attributes.required));
  let intrinsicWidth = $derived(_autoWidth && !multiple && isReadOnly);
  // Переданный value определяет выбор. Запись в bindable передаёт запрос владельцу.
  let effectiveValue = $derived(providedValue === undefined ? value : providedValue);
  let localDrafts = $derived.by(() => {
    // Owner values follow the current mode. Local values keep the shape from the last selection.
    const current = effectiveValue;
    if (current !== undefined) {
      const arrayValue = providedValue === undefined ? Array.isArray(current) : multiple;
      return selectValueDrafts(current, arrayValue);
    }
    if (useDefault) {
      return selectValueDrafts(initialDefault, initialMultiple);
    }

    // A repeated parent spread can reset the bindable shadow. Keep raw keys so labels stay live.
    const saved = uncontrolledLabels?.map(item => item.value);
    return selectValueDrafts(saved, true);
  });
  let labelFeatures = $derived(hasSelectLabelFeatures(
    labelInValue,
    optionLabelProp,
    labelRender,
    localDrafts,
    internalLabels
  ));
  let valueDrafts = $derived(effectiveValue === undefined && uncontrolledLabels
    && (labelFeatures || labelFeaturesUsed) ? uncontrolledLabels : localDrafts);
  let selectedRaw = $derived(multiple ? undefined : selectValueRaw<RawValue>(valueDrafts[0]));
  let selectedValues = $derived(multiple ? valueDrafts.map(item => selectValueRaw<RawValue>(item)!) : []);
  let labeledDrafts = $derived(providedValue === undefined && internalLabels && (labelFeatures || labelFeaturesUsed)
    ? valueDrafts.map(draft => {
        const raw = selectValueRaw<RawValue>(draft);
        return draft && typeof draft === 'object' && Reflect.get(draft, 'label') !== undefined
          ? draft : internalLabels?.find(item => item.value === raw) ?? draft;
      }) : valueDrafts);
  $effect(() => {
    if (labelFeatures) labelFeaturesUsed = true;
  });
  $effect.pre(() => {
    if (providedValue !== undefined) uncontrolledLabels = undefined;
  });
  let selectedKeys = $derived(new Set(selectedValues));
  let countReached = $derived(multiple && isSelectCountReached(selectedValues.length, maxCount));
  let fields = $derived(selectFields(fieldNames));
  let dataMaps = $derived(collectSelectData<RawValue, OptionType>(
    options, fields, searchConfig.optionFilterProp, optionLabelProp
  ));
  let selectionData = $derived(resolveSelectValueCache(
    labeledDrafts, dataMaps, fields, cachedData, optionLabelProp
  ));
  let displayValues = $derived(selectionData.values.map(createDisplayValue));
  let selectionOptions = $derived(new Map(displayValues.map(item => [item.value, item])));
  let selected = $derived(selectedRaw === undefined ? undefined : selectionOptions.get(selectedRaw));
  // Non-null lookup is safe here. The cache indexes the same drafts, including remote labels.
  // Repeated keys intentionally use the last display option.
  let tags = $derived(selectedValues.map(item => selectionOptions.get(item)!));
  let responsiveTags = $derived(multiple && maxTagCount === 'responsive');
  let componentResponsive = $derived(Boolean(inputSlot) && multiple && responsiveTags);
  let tagOverflow = $derived(componentResponsive
    ? { visible: tags.slice(0, componentOverflow?.visibleCount ?? 0),
        omitted: tags.slice(componentOverflow?.omittedStart ?? 1) }
    : getSelectTagOverflow(tags,
      responsiveTags ? responsiveCount : typeof maxTagCount === 'number' ? maxTagCount : undefined));
  let renderedTags = $derived(componentResponsive
    ? tags.slice(0, componentOverflow?.renderCount ?? 0) : responsiveTags ? tags : tagOverflow.visible);
  let visibleTagKeys = $derived(new Set(tagOverflow.visible.map(tag => tag.value)));
  let tagPlaceholder = $derived(maxTagPlaceholder as SelectTagPlaceholder<RawValue> | undefined);
  let renderTag = $derived(tagRender as SelectTagRender<RawValue> | undefined);
  let tagView = $derived(resolveSelectTagView(
    renderedTags, renderTag, resolveTagPlaceholder, tags.length > 0
  ));
  let tagPlaceholderTitle = $derived(getSelectTagPlaceholderTitle(tagView.label));
  let filterConfig = $derived({
    filterOption: filter,
    optionFilterProp: searchConfig.optionFilterProp === '' ? [''] : searchConfig.optionFilterProp
  });
  let filteredOptions = $derived(tagMode
    ? getSelectTagOptions(options, selectionData.display, dataMaps, fields, search, filterConfig)
    : filterSelectData(
      options,
      search,
      fields,
      { ...filterConfig, defaultMatch: matchesSelectDataLabel }
    ));
  let orderedOptions = $derived(sortSelectData(
    filteredOptions, search, searchConfig.filterSort
  ));
  let filtered = $derived(flattenSelectData<RawValue, OptionType>(orderedOptions, fields));
  let selectedOption = $derived.by(() => {
    if (multiple || selectedRaw === undefined) {
      return undefined;
    }

    const selectedRow = filtered.find(row => !row.group && row.value === selectedRaw);
    return selectedRow?.data;
  });
  let selectedClass = $derived(typeof selectedOption?.className === 'string' ? selectedOption.className : undefined);
  let selectedStyle = $derived(selectedOption?.style);
  let hasSelectedStyle = $derived(Boolean(selectedClass || selectedStyle));
  let selectedTitle = $derived(attributes.title !== undefined ? attributes.title
    : selectValueTitle(selectedOption ? { label: selectedOption.label, title: selectedOption.title } : undefined)
      || selectValueTitle(selected));
  let selectedLayer = $derived(!multiple && Boolean(selected));
  let selectedHasValue = $derived(hasSelectDisplayContent(selected?.label));
  let selectedText = $derived(typeof selected?.label === 'string' || typeof selected?.label === 'number'
    ? String(selected.label) : '');
  let placeholderText = $derived(typeof placeholder === 'string' || typeof placeholder === 'number'
    ? String(placeholder) : undefined);
  let placeholderAriaHidden = $derived(placeholderText !== undefined || placeholder == null || undefined);
  let selectedLabelScope = $derived(labelFeatures || labelFeaturesUsed
    || typeof selected?.label === 'function' || Array.isArray(selected?.label));

  // Calls labelRender while resolving displayValues, before reading disabled from the cache.
  function createDisplayValue(item: SelectValueItem<RawValue>) {
    const displayValue = { ...item };
    const renderedLabel = labelRender
      ? labelRender(item as SelectLabelRenderInfo<Mode extends 'tags' ? Value | string : Value>)
      : item.label;
    displayValue.label = renderedLabel ?? item.value;

    const row = selectionData.display.find(display => display.value === item.value);
    displayValue.disabled = row?.disabled;
    return displayValue;
  }

  /** Uses the initial rc-overflow boundary until the responsive width has been measured. */
  function resolveTagPlaceholder(): RenderEmptyContent {
    if (typeof tagPlaceholder === 'function') {
      return restLabel;
    }
    if (!isSelectTagPlaceholderProducer(tagPlaceholder)) {
      return tagPlaceholder ?? `+ ${tagOverflow.omitted.length} ...`;
    }

    const pendingLayout = responsiveTags && responsiveCount === Number.POSITIVE_INFINITY;
    const start = componentResponsive ? componentOverflow?.omittedStart ?? 1
      : pendingLayout ? 1 : tagOverflow.visible.length;
    const omitted = tags.slice(start).map(({ label, value, disabled, title }) => ({
      label, value, key: value, disabled, title
    }));
    return tagPlaceholder.render(omitted);
  }

  function nativeTitle(title: unknown) {
    return typeof title === 'string' || typeof title === 'number' ? String(title) : undefined;
  }

  /** Preserves the leaf record and the value type of the selected mode. */
  function getRenderOption(option: Row): SelectFlattenOption<OptionValue, OptionType> {
    return option as SelectFlattenOption<OptionValue, OptionType>;
  }
  $effect(() => {
    cachedData = selectionData;
  });
  $effect.pre(() => {
    const visible = new Set(tagOverflow.visible.map(tag => tag.value));
    const input = control;
    const active = input?.ownerDocument.activeElement;
    if (!input || !active || ![...tagElements].some(([value, node]) =>
      !visible.has(value) && node.contains(active))) {
      return;
    }

    // The hidden native remove button transfers focus to the input without undoing the owner's new selection.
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
  let measuredInputWidth = $state<number>();
  $effect(() => {
    if (!componentResponsive) componentOverflow = undefined;
  });
  $effect(() => {
    if (!componentResponsive || !contentElement || !componentInputSuffix) {
      return;
    }
    const host = contentElement, suffix = componentInputSuffix;
    const overflow = untrack(() => connectTreeSelectComponentOverflow(host, suffix, () => tags.length,
      layout => { componentOverflow = layout; }, {
        tag: ':scope > [data-select-tag]', rest: ':scope > [data-select-rest]',
        prefix: ':scope > [class*="-content-item-prefix"]'
      }));
    // Query, style, and width changes retain the measurement history for rest and suffix.
    $effect(() => {
      void tags.length;
      overflow.schedule();
    });
    return overflow.destroy;
  });
  $effect(() => {
    if (!contentElement || !responsiveTags || componentResponsive) {
      return;
    }
    const sourceWidth = sourceInputWidth;
    const input = sourceWidth ? control : undefined;
    void tags;
    void maxTagTextLength;
    void tagPlaceholder;
    void renderTag;
    void nativeEditorQuery;
    const host = contentElement;
    let disposed = false;
    let disconnect: (() => void) | undefined;
    void tick().then(() => {
      if (!disposed) {
        const update = (count: number) => { responsiveCount = count; };
        if (sourceWidth) {
          // rc-overflow 1.0.1 Item64–68 and Overflow137–147 use the suffix offsetWidth, avoiding a
          // new scrollWidth after the upstream width history is saved.
          disconnect = connectSelectTagOverflow(host, update, {
            tag: ':scope > [data-select-tag]', rest: ':scope > [data-select-rest]', input
          });
        }
        else {
          disconnect = connectSelectTagOverflow(host, update);
        }
      }
    });
    return () => {
      disposed = true;
      disconnect?.();
    };
  });
  let resolvedDisabled = $derived(disabled ?? field?.disabled ?? config.componentDisabled);
  let resolvedStatus = $derived(
    status || ('status' in itemStatus ? itemStatus.status : field?.status)
  );
  let resolvedSize = $derived(size ?? compact?.size ?? config.componentSize);
  let semanticInfo = $derived<SelectSemanticInfo<Value, Mode, OptionType, LabelInValue, RootElement, EditorElement>>({ props: {
    ...componentProps,
    ...(providedValue !== undefined ? { value: providedValue } : {}),
    ...(providedOpen !== undefined ? { open: providedOpen } : {}),
    variant: appearance, status: resolvedStatus, disabled: resolvedDisabled, size: semanticSize
  } });
  let semantics = $derived.by(() => {
    const contextInfo: SelectConfigSemanticInfo = semanticInfo;
    const contextClasses = resolveSelectSemanticValue(config.select?.classNames, contextInfo);
    const localClasses = resolveSelectSemanticValue(classNames, semanticInfo);
    const contextStyles = resolveSelectSemanticValue(config.select?.styles, contextInfo);
    const localStyles = resolveSelectSemanticValue(styles, semanticInfo);
    const merged = mergeSelectSemanticMaps({ classes: contextClasses, styles: contextStyles },
      { classes: localClasses, styles: localStyles }, config.select?.style,
      typeof style === 'object' ? style : undefined);
    const sourceControlColors = style != null && typeof style === 'object'
      || config.select?.style != null && typeof config.select.style === 'object'
      || Boolean(config.select?.class)
      || hasSelectControlSemantics({ classes: contextClasses, styles: contextStyles },
        { classes: localClasses, styles: localStyles });
    return { ...merged, sourceControlColors };
  });
  let sourceInputWidth = $derived(semantics.sourceControlColors);
  const rootStyle = createSelectStyle(() => semantics.styles.root, () => [componentTheme.style, [
    ['--ant-native-select-height', `var(--${privateNamespace}-select-height)`],
    ['--ant-native-select-multi-item-height', `var(--${privateNamespace}-select-multi-item-height)`],
    ['--ant-native-select-color', `var(--${privateNamespace}-select-color)`],
    ...(semantics.sourceControlColors || inputSlot && multiple ? [['--ant-native-select-empty-input-gap',
      `var(--${privateNamespace}-select-multi-item-padding-horizontal)`]] as const : [])
  ]]);
  const inputStyle = createSelectStyle(() => semantics.styles.input, () =>
    sourceInputWidth || measuredInputWidth === undefined ? [] : [[['width', `${measuredInputWidth}px`]]], () =>
    sourceInputWidth ? [[['--select-input-width', measuredInputWidth === undefined ? '' : String(measuredInputWidth)]]] : []);
  function attachInputStyle(input: HTMLInputElement) {
    // When font and query update together, apply the owner's styles before measuring the value.
    inputStyle.attach(input);
    $effect(() => {
      if (!multiple) {
        measuredInputWidth = undefined;
        return;
      }
      const sourceWidth = sourceInputWidth;
      // The legacy path keeps its hash dependency and responsive short circuit.
      if (!sourceWidth && !responsiveTags && !componentTheme.className) {
        measuredInputWidth = undefined;
        return;
      }
      void nativeEditorQuery;
      measuredInputWidth = sourceWidth ? measureSelectSourceInput(input) : measureSelectInput(input);
    });
  }
  const initialRootStyle = untrack(rootStyle.initialStyle);
  const initialInputStyle = untrack(inputStyle.initialStyle);
  const initialContentStyle = untrack(() => serializeSelectStyle(semantics.styles.content));
  const initialSuffixStyle = untrack(() => serializeSelectStyle(semantics.styles.suffix));
  let compactItemClasses = $derived(compactClasses(prefix, direction, compact));
  // Numeric 0 remains content. null and the empty string hide the empty list.
  let hiddenEmpty = $derived(filtered.length === 0
    && (notFoundContent === null || notFoundContent === false || notFoundContent === ''));
  let expanded = $derived(hydrated && isOpen && !resolvedDisabled && !hiddenEmpty);
  // A declined opening or an empty result can hide the popup while editing continues.
  // After an actual close the native field displays the selection even if the owner keeps a query.
  const showSingleQuery = $derived(!multiple && hydrated && canSearch && !resolvedDisabled
    && (isOpen || controlledSearch === undefined && search !== ''));
  const hasSingleQuery = $derived(showSingleQuery && Boolean(search));
  let editorPlaceholder = $derived.by(() => {
    if (multiple) {
      return selectedValues.length ? undefined : placeholderText;
    }
    if (selectedLayer) {
      return undefined;
    }

    return showSingleQuery ? selectedText || placeholderText : placeholderText;
  });
  let popupAlignment: ReturnType<typeof createTreeSelectAlign> | undefined;
  const popupMotion = createPopupCssMotion({
    get visible() { return expanded; },
    get name() { return popupName; },
    get enabled() { return tokens.token.motion !== false; },
    get hidden() { return !shown; },
    get alignment() { return popupAlignment; }
  });
  const popupMotionState = $derived(popupMotion.state);
  const popupVisible = $derived(expanded || popupMotionState.present);
  let resolvedSuffix = $derived(resolveSelectSuffix({
    suffix, suffixIcon, loadingIcon, showSearch, context: config.select,
    info: { searchValue: search, open: expanded, focused, showSearch: Boolean(canSearch), loading },
    hasFeedback: feedback.hasFeedback
  }, { down: downIcon, search: searchIcon, loading: spinnerIcon }));
  let clearIcon = $derived(resolveSelectClear({ allowClear, contextAllowClear: config.select?.allowClear,
    disabled: resolvedDisabled, displayCount: displayValues.length, searchValue: search }, clearGlyph,
    typeof mergedAllowClear === 'object' ? 'Clear' : config.locale.clearText));
  // A closed Native single editor hides its retained controlled query.
  let showClear = $derived(clearIcon.visible
    && (multiple || controlledSearch === undefined || expanded || Boolean(selected)));
  function readBlurState() {
    return {
      tagMode, multiple, search, expanded, reference, disabled: resolvedDisabled, componentInput: Boolean(inputSlot),
      pendingMultiple: mode === 'multiple' && isOpen && hiddenEmpty,
      hasOpenOwner: providedOpen !== undefined || onOpenChange !== undefined,
      deferQueryClose: providedOpen === true && !tagMode && Boolean(search),
      clearSearch: !multiple && Boolean(search)
        && (controlledSearch === undefined || showSearch == null && typeof config.select?.showSearch === 'object')
        ? searchCallback : undefined
    };
  }
  // Removing a focused branch fires connected blur after Svelte pauses its
  // deriveds. Use the state belonging to that committed DOM, as for callbacks.
  let committedBlurState = untrack(readBlurState);
  $effect(() => { committedBlurState = readBlurState(); });
  // Setting disabled can synchronously blur before post-commit snapshots update.
  // Keep this new-input phase current before DOM writes, without reading paused deriveds.
  let editorBlurDisabled = untrack(() => resolvedDisabled);
  $effect.pre(() => {
    editorBlurDisabled = resolvedDisabled;
  });
  let popupVisited = $state(false);
  $effect(() => { if (expanded && popupRender && list) popupVisited = true; });
  let componentPopupVisited = $state(false);
  $effect(() => { if (expanded && (rootSlot || inputSlot)) componentPopupVisited = true; });
  let customPopup = $derived(Boolean(popupRender) || popupVisited);
  let popupPresent = $derived(popupVisible || popupVisited
    || Boolean(rootSlot || inputSlot) && componentPopupVisited);
  // Reading present computes the entire object, so producers run for closed controls and during
  // SSR. Only the DOM below is conditional.
  let popupView = $derived.by(() => {
    void semantics;
    return { present: popupPresent, content: popupRender ? popupRender(originMenu) : originMenu };
  });

  onMount(() => {
    clearSelectComponentHydration(defaultReference);
    // Upstream measures and focuses the initially closed editor before showing the list.
    if (componentResponsive || !rootSlot && editorAutoFocus === true) {
      void tick().then(() => { if (!componentDestroyed) hydrated = true; });
    }
    else {
      hydrated = true;
    }
    if (providedOpen === undefined) open = internalOpen;
  });
  $effect(() => {
    const editor = rootSlot ? undefined
      : control ?? selectComponentNativeElement(customInput?.registration);
    const nextAutoFocus = editorAutoFocus;
    untrack(() => commitEditorAutofocus(editor, nextAutoFocus));
  });

  $effect.pre(() => {
    const next = providedOpen;
    if (!Object.is(next, previousOwnerOpen)) {
      previousOwnerOpen = next;
      internalOpen = next ?? false;
      if (!next && !multiple) {
        if (inputSlot) {
          clearComponentSearchAfterClose();
        }
        else {
          internalSearch = '';
        }
      }
    }
    if (resolvedDisabled) {
      internalOpen = false;
      // Source renders the disabled, still-focused suffix before clearing focus.
      untrack(() => resolvedSuffix);
      focused = false;
    }
  });
  let popupContainerGetter = $derived(getPopupContainer || config.getPopupContainer);
  const anchorWidthVariable = '--ant-native-select-anchor-width';
  let matchedWidth = $derived(popupMatchSelectWidth ?? config.popupMatchSelectWidth ?? true);
  let realVirtual = $derived(effectiveVirtual !== false && matchedWidth !== false);
  let itemHeight = $derived(listItemHeight ?? tokens.token.controlHeight);
  let listLabel = $derived(attributes['aria-label'] ?? placeholderText ?? config.locale.searchText);
  const popupRootStyle = $derived(
    resolveSelectPopupRootStyle(semantics.styles.popup.root, layer.zIndex, authoredPopupStyle)
  );
  let popupBaseLayers = $derived([
    componentTheme.style,
    layer.style,
    !expanded ? 'pointer-events:none' : undefined,
    popupMotionState.style,
    `${matchedWidth === true ? 'width' : 'min-width'}:var(${anchorWidthVariable})`
  ]);
  let popupAfterLayers = $derived([
    typeof matchedWidth === 'number' ? [['width', `${matchedWidth}px`]] as const : undefined
  ]);
  let popupLayers = $derived([
    ...popupBaseLayers,
    serializeSelectStyle(popupRootStyle),
    ...popupAfterLayers
  ]);
  const popupStyle = createOverlayStyle(() => popupBaseLayers, anchorWidthVariable, () => expanded, {
    style: () => popupRootStyle, after: () => popupAfterLayers
  });
  const portal = createPopupContainer(() => ({
    open: expanded,
    rendered: popupPresent,
    reference,
    getPopupContainer: popupContainerGetter,
    themeStyle: serializeInlineStyleLayers(popupLayers),
    preserveVariables: [anchorWidthVariable]
  }), () => {
    void providedValue;
    // Снимок запроса выбора меняется и при фиксированном value.
    void internalLabels;
    void search;
    void internalSearch;
    if (expanded) void activeIndex;
    else if (popupPresent) void internalOpen;
    Object.values(componentProps);
  });
  const popupPortalAttributes = portal.prepareAttributes();

  $effect(() => {
    if (!popupVisible || !list || !reference) {
      return;
    }

    const popup = list;
    const anchor = reference;
    const source = untrack(() => createTreeSelectAlign(anchor, popup, () => untrack(() => ({
      placement: requestedPlacement,
      popupAlign,
      builtinPlacements,
      popupOverflow: config.popupOverflow,
      open: expanded,
      inMotion: popupMotionState.running,
      renderReady: popupMotionState.renderReady,
      motion: popupMotionState,
      onMotionTransitionEnd: event => popupMotion.current?.complete(event.revision),
      style: serializeInlineStyleLayers(popupLayers),
      container: popupContainerGetter
        ? popup.parentNode as HTMLElement | ShadowRoot : popup.ownerDocument.body
    }))));
    popupAlignment = source;
    const disconnect = untrack(() => connectPopup(popup, anchor, {
      placement: 'bottom',
      get trigger() { return untrack(() => popupContainerGetter ? anchor : container); },
      dismissOnEscape: event => {
        const started = editorKeydowns.get(event);
        editorKeydowns.delete(event);
        return started?.expanded !== false && untrack(() => !customPopup || Boolean(menuElement));
      },
      autoAdjustOverflow: true,
      maxWidth: false,
      constrainWidth: false,
      allowOffscreenAnchor: true,
      get interactive() { return untrack(() => expanded); },
      get outsideEvents() { return rootSlot ? 'mouse' : 'mousedown'; },
      outsidePointerPress: isNativeOutsidePress,
      isRelatedTarget: target => Boolean(rootSlot && isPopupFocusWithin(popup, target)),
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
      onPlacement: () => {},
      onVisibilityChange: next => { shown = next; },
      onDismiss: reason => {
        if (reason === 'outside') {
          // Если нажатие переводит фокус, закрытие выполнит путь blur.
          scheduleComponentClose('dismiss', true);
        }
        else if (rootSlot || inputSlot) {
          scheduleComponentClose();
        }
        else {
          setOpen(false);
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

  $effect(() => {
    if (!control || !multiple) {
      return;
    }

    const input = control;
    input.setCustomValidity(
      attributes.required && !selectedValues.length
        ? config.locale.selectRequiredText ?? ruRU.selectRequiredText
        : ''
    );

    return () => input.setCustomValidity('');
  });

  $effect(() => {
    nativeElement = reference as typeof nativeElement;
    return () => { nativeElement = undefined; };
  });
  $effect(() => {
    inputElement = control as typeof inputElement;
    return () => { inputElement = undefined; };
  });

  let listItems = $derived<SelectOptionListItem<Row>[]>(filtered.map((option, index) => {
    const data = option.data;
    const selected = () => !option.group && option.value !== undefined
      && (multiple ? selectedKeys.has(option.value) : option.value === selectedRaw);
    return {
      key: option.key,
      originalIndex: index,
      item: option,
      group: option.group,
      ariaLabel: !option.group && typeof option.label === 'string' ? option.label : undefined,
      ariaValue: typeof data.value === 'string' || typeof data.value === 'number' ? data.value : undefined,
      ariaAttributes: selectDataAttributes(option, fields).aria as SelectOptionListItem<Row>['ariaAttributes'],
      // The upstream collection is cached while closed. rawValues continues to update ARIA.
      get ariaSelected() { return selected(); },
      ariaDisabled: data.disabled as boolean | undefined,
      get disabled() { return isSelectOptionDisabled(data.disabled, selected(), countReached); }
    };
  }));
  const notifyActive = createSelectActive<RawValue>(
    () => {
      const callback = onActive as ((value: RawValue | null) => void) | undefined;
      return callback ? value => {
        if (!customPopup || menuElement?.isConnected) portal.notifyOwner(() => callback(value));
      } : undefined;
    }
  );
  let listVisited = false;
  let lastListLength = -1;
  let lastListSearch: string | undefined;
  let openingKeyboardActivation: { index: number } | undefined;
  let previousControlledSearch = untrack(() => controlledSearch);

  // Releasing the controlled query discards drafts before the editor and list render.
  $effect.pre(() => {
    const next = controlledSearch;
    if (next === previousControlledSearch) {
      return;
    }

    // An empty owner can discard a draft while keeping the same effective query.
    const releasingEmptyQuery = next === undefined && previousControlledSearch === '';
    if (releasingEmptyQuery && untrack(() => internalSearch) !== '') {
      lastListSearch = undefined;
    }
    previousControlledSearch = next;
    internalSearch = next ?? '';
  });

  // Upstream retains OptionList after its first open. Conditional native DOM does not reset activation.
  $effect(() => {
    const visible = expanded;
    if (customPopup && !menuElement) {
      listVisited = false;
      return;
    }
    const rows = optionList.items;
    const query = search;
    // A released empty query can invalidate activation with the same text.
    void controlledSearch;
    if (!listVisited && !visible) {
      return;
    }
    if (!listVisited || rows.length !== lastListLength || query !== lastListSearch) {
      listVisited = true;
      lastListLength = rows.length;
      lastListSearch = query;
      untrack(() => activate(openingKeyboardActivation?.index ?? (defaultActiveFirstOption
        ? getEnabledIndex(rows, -1, 'first') : -1)));
    }
  });
  let holdClosingOptions = $state(false);
  const optionList = createSelectOptionList<Row>({
    items: () => listItems,
    height: () => listHeight,
    estimate: () => itemHeight,
    realVirtual: () => realVirtual,
    open: () => expanded && (!customPopup || Boolean(menuElement)),
    lockOptions: () => holdClosingOptions,
    searchValue: () => search,
    selectedIndex: (): number => openingKeyboardActivation?.index ?? (multiple || selectedRaw === undefined
      ? -1 : optionList.items.findIndex(row =>
        search ? String(row.item.data.value).startsWith(search)
          : row.item.data.value === selectedRaw)),
    onSelectedActive: index => activate(index)
  });

  function activate(index: number, keyboard = false) {
    if (customPopup && !menuElement) {
      return;
    }
    activeIndex = index;
    componentAccessibilityIndex = index;
    notifyActive(optionList.items[index]?.item.value ?? null);
    if (keyboard) optionList.scrollActive(index);
  }

  function enabledIndex(current: number, direction: 'next' | 'previous' | 'first' | 'last') {
    return getEnabledIndex(listItems, current, direction);
  }

  // The unset index stands immediately before the first slot in the open list's cycle.
  function moveActiveOption(direction: 'next' | 'previous') {
    const rows = optionList.items;
    const current = activeIndex === -1 && direction === 'previous' ? rows.length - 1 : activeIndex;
    const next = getEnabledIndex(rows, current, direction);
    activate(next, true);
  }

  // Tab consumes native traversal only when a selectable row accepts the key.
  function confirmActiveOption(event: KeyboardEvent) {
    const fromTab = event.key === 'Tab';
    const row = optionList.items[activeIndex];
    if (row && !row.group && !row.disabled && row.item.value !== undefined) {
      choose(row.item, { fromTab });
      if (fromTab) event.preventDefault();
      return;
    }

    if (!multiple) {
      if (fromTab) {
        scheduleComponentClose('dismiss', true);
      }
      else {
        setOpen(false);
      }
    }
  }

  function registerRoot(registration: SelectRootRegistration<RootElement>) {
    const current = { registration };
    customRoot = current;
    return () => { if (customRoot === current) customRoot = undefined; };
  }
  const initializedComponentEditors = new WeakSet<HTMLElement>();
  function registerInput(registration: SelectInputRegistration<EditorElement>) {
    const editor = selectComponentInputElement(registration);
    const hydrating = editor && takeSelectComponentHydration(editor);
    if (editor && !initializedComponentEditors.has(editor)) {
      initializedComponentEditors.add(editor);
      if (!hydrating && editor instanceof HTMLTextAreaElement) {
        const initialValue = untrack(() => {
          const attrs = inputContext?.attributes;
          return attrs?.value ?? attrs?.defaultValue ?? attrs?.defaultvalue;
        });
        if (initialValue != null && editor.defaultValue !== String(initialValue))
          editor.defaultValue = String(initialValue);
        editor.setSelectionRange(0, 0);
      }
    }
    untrack(() => componentInputStyle.prepare(editor, componentInputStyleFrame(), hydrating));
    const current = { registration };
    customInput = current;
    return () => { if (customInput === current) customInput = undefined; };
  }
  function componentDOMAttributes(aria = true) {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(nativeAttributes)) {
      if (['tabindex', 'maxlength', 'autofocus'].includes(key) || !aria && key.startsWith('aria-')) continue;
      result[key] = value;
    }
    if (localDirection !== undefined && result.dir === undefined) result.dir = localDirection;
    if (Object.hasOwn(componentProps, 'name')) result.name = name;
    return result;
  }
  function componentFocus(event: FocusEvent) {
    if (isPopupEvent(event)) {
      return;
    }
    focused = true;
    if (resolvedDisabled) {
      return;
    }
    const notify = onFocus;
    if (openOnFocus) setOpen(true);
    notify?.(event);
  }
  function componentBlur(event: FocusEvent) {
    if (componentDestroyed || isPopupEvent(event)) {
      return;
    }
    focused = false;
    resetEditorKeyState();
    const state = committedBlurState;
    const disabled = editorBlurDisabled;
    finishEditorBlurQuery(state);
    if (state.expanded && !disabled && popupPress?.pressRegion(list) !== 'content'
      && !(event.relatedTarget instanceof Node && list?.contains(event.relatedTarget))) {
      scheduleComponentClose('blur');
    }
    if (!disabled) {
      field?.onBlur();
      committedPublicBlur?.(event);
    }
  }
  function componentPublicBlur(event: FocusEvent) {
    if (componentDestroyed || editorBlurDisabled || isPopupEvent(event)) {
      return;
    }

    // Restoring rows can schedule onActive. Reset in the same event as onBlur so it runs first.
    if (committedBlurState.pendingMultiple && event.target === defaultControl) internalSearch = '';
    committedPublicBlur?.(event);
  }
  let componentCloseTimer: ReturnType<typeof setTimeout> | undefined;
  let componentCloseChannel: MessageChannel | undefined;
  let componentDestroyed = false;
  let componentSearchTask = 0;
  function clearComponentSearchAfterClose() {
    const task = ++componentSearchTask;
    const registration = customInput;
    void tick().then(() => {
      if (componentDestroyed || task !== componentSearchTask || isOpen || customInput !== registration) {
        return;
      }
      internalSearch = '';
    });
  }
  function cancelComponentClose() {
    holdClosingOptions = false;
    if (componentCloseTimer !== undefined) clearTimeout(componentCloseTimer);
    componentCloseTimer = undefined;
    componentCloseChannel?.port1.close();
    componentCloseChannel?.port2.close();
    componentCloseChannel = undefined;
  }
  onDestroy(() => {
    componentDestroyed = true;
    cancelComponentClose();
    searchKeyLock.clear();
  });
  function scheduleComponentClose(
    reason: 'dismiss' | 'blur' | 'tab' | 'selection' = 'dismiss',
    useMessageChannel = false
  ) {
    if (componentDestroyed) {
      return;
    }
    cancelComponentClose();
    const fromBlur = reason === 'blur' || reason === 'tab';
    const blurOwner = fromBlur ? committedBlurState.reference : undefined;
    // A single selection or multiple blur can clear the query before dismissal.
    // Activation still belongs to the filtered rows until the owner responds.
    holdClosingOptions = reason === 'selection'
      || fromBlur && committedBlurState.deferQueryClose && committedBlurState.multiple;
    const close = () => {
      holdClosingOptions = false;
      const selector = reference;
      if (!selector?.isConnected) {
        return;
      }
      // The native clear and remove buttons are separate Tab stops inside the selector.
      // Only returning to the editor or entering the popup cancels a Tab dismissal.
      const focusOwner = reason === 'tab' && defaultControl ? defaultControl : selector;
      if (fromBlur && (selector !== blurOwner || hasSelectOwnedFocus(focusOwner, list))) {
        return;
      }
      setOpen(false, fromBlur);
    };
    if (useMessageChannel) {
      const channel = new MessageChannel();
      componentCloseChannel = channel;
      channel.port1.onmessage = () => {
        // A stale task still releases its own ports.
        channel.port1.close();
        channel.port2.close();
        if (componentDestroyed || componentCloseChannel !== channel) {
          return;
        }
        componentCloseChannel = undefined;
        close();
      };
      channel.port2.postMessage(null);
    }
    else {
      componentCloseTimer = setTimeout(() => {
        componentCloseTimer = undefined;
        close();
      }, 0);
    }
  }
  type EditorKeydown = {
    expanded: boolean;
    multiple: boolean;
    search: string;
    onKeyDown: typeof onKeyDown;
    preventEnterDefault: boolean;
    repeatOpenAtRoot?: boolean;
    removeLast?: () => void;
  };
  const editorKeydowns = new WeakMap<KeyboardEvent, EditorKeydown>();
  const editorEscapes = new WeakSet<KeyboardEvent>();
  function handleEditorRootKeyDown(event: KeyboardEvent) {
    const started = editorKeydowns.get(event);
    // The document listener also needs to know if Escape started with the editor closed.
    if (event.key !== 'Escape' || started?.expanded !== false) editorKeydowns.delete(event);
    const notify = started ? started.onKeyDown : componentDestroyed ? committedKeyDown : onKeyDown;
    if (componentDestroyed) {
      if (started?.preventEnterDefault) event.preventDefault();
      notify?.(event);
      return;
    }
    if (editorEscapes.delete(event)) {
      dismissSelectEditorEscape(event, notify, () => {
        if (!componentDestroyed) setOpen(false);
      });
      return;
    }

    // The input and the bubbling BaseSelect handler both see the original closed popup.
    if (started?.repeatOpenAtRoot) {
      setOpen(true, false, started.expanded);
    }
    notify?.(event);
  }
  function componentRootKeyboard(event: KeyboardEvent) {
    const wasOpen = expanded;
    const searchLocked = !componentDestroyed && searchKeyLock.observe(Boolean(search));
    if (event.key === 'Enter' || event.key === ' ') {
      if (event.key === 'Enter' || !canSearch) event.preventDefault();
      if (!wasOpen) setOpen(true);
    }
    if (wasOpen && event.key !== ' ') {
      handleKeyboardNavigation(event, searchLocked);
    }
    else if (event.key === 'Backspace' && multiple && !search && !searchLocked) {
      const last = [...tags].reverse().find(tag => !tag.disabled);
      if (last) remove(last.value, false);
    }
    onKeyDown?.(event);
  }
  /** Scope callbacks even when a selection detaches its popup during the click. */
  function isPopupEvent(event: Event) {
    return event.composedPath().some(target => ownedPopups.has(target));
  }

  /** Report the native press after the editor or selector has processed it. */
  function selectorMouseDown(event: MouseEvent & { currentTarget: HTMLDivElement; }) {
    if (componentDestroyed || isPopupEvent(event)) {
      return;
    }

    if (!resolvedDisabled) {
      applySelectorPress(event);
    }
    if (!componentDestroyed) onMouseDown?.(event);
  }

  function applySelectorPress(event: MouseEvent & { currentTarget: HTMLDivElement; }) {
    if (clearPresses.has(event)) {
      if (expanded && !multiple) scheduleComponentClose();
      return;
    }

    const target = event.target;
    const onEditor = target === control || target instanceof Node && control?.contains(target);
    // The default editor and its affixes already handle their own presses.
    if (!inputSlot && (onEditor || event.defaultPrevented)) {
      return;
    }
    if (!inputSlot && onclick) {
      // Native onclick can veto activation when a background press forwards to the input.
      handleSelectorBackground(event);
      return;
    }

    const openBeforeFocus = openOnFocus ? expanded : undefined;
    if (!onEditor) event.preventDefault();
    if (inputSlot) {
      focusSelectComponent(customInput?.registration);
    }
    else {
      control?.focus();
    }

    const wasOpen = openBeforeFocus ?? expanded;
    if (!(wasOpen && (!multiple && canSearch || multiple && onEditor))) {
      requestSelectorPressOpen(!wasOpen, openBeforeFocus);
    }
  }

  /** A close from a press leaves the current menu in place for its event callbacks. */
  function requestSelectorPressOpen(next: boolean, previousOpen?: boolean) {
    if (!next && onMouseDown) {
      scheduleComponentClose();
    }
    else {
      setOpen(next, false, previousOpen);
    }
  }

  function selectorClick(event: MouseEvent) {
    if (!componentDestroyed && forwardedSelectorClick?.event !== event && !isPopupEvent(event)) {
      onClick?.(event);
    }
  }

  function componentRootClick(event: MouseEvent) {
    if (!isPopupEvent(event)) {
      setOpen(!expanded);
      selectorClick(event);
    }
  }

  function ownComponentProps(slot: unknown): object | undefined {
    return slot && typeof slot === 'object' && 'props' in slot ? slot.props as object | undefined : undefined;
  }
  function componentRootContext() {
    void value;
    void providedOpen;
    void internalSearch;
    void focused;
    void expanded;
    void resolvedDisabled;
    void semantics;
    void resolvedSuffix;
    const own = ownComponentProps(rootSlot);
    const attrs: Record<string, unknown> = {};
    const generated = { ...componentDOMAttributes(),
      ...(rootTitle !== undefined ? { title: rootTitle } : {}),
      onfocusin: componentFocus, onfocusout: componentBlur, onkeydown: componentRootKeyboard,
      onkeyup: handleKeyUp,
      onclick: componentRootClick
    };
    return {
      attributes: mergeSelectComponentAttributes(attrs, generated, own, 'root'),
      register: registerRoot
    };
  }
  function restoreComponentInput(input: HTMLInputElement) {
    const registration = customInput;
    void tick().then(() => {
      if (!input.isConnected || customInput !== registration) {
        return;
      }
      const value = committedInputAttributes.value;
      if (value != null && input.value !== String(value)) input.value = String(value);
    });
  }
  function componentInputRawStyle() {
    void componentInputWidth;
    const own = ownComponentProps(inputSlot);
    const rawStyle = own && Object.hasOwn(own, 'style')
      ? Reflect.get(own, 'style') as SelectStyle | undefined
      : mergeSelectStyle(semantics.styles.input,
        { '--select-input-width': componentInputStyle.width(componentInputLifetime()) });
    return rawStyle;
  }
  function componentInputStyleFrame() {
    return resolveSelectStyleFrame(componentInputRawStyle());
  }
  function componentInputStyleText() {
    const raw = componentInputRawStyle();
    return raw === null || typeof raw === 'string' ? raw : resolveSelectStyleFrame(raw).text;
  }
  function componentInputContext() {
    void internalSearch;
    void focused;
    void expanded;
    void semantics;
    void resolvedSuffix;
    const aria = Object.fromEntries(Object.entries(attributes).filter(([key]) => key.startsWith('aria-')));
    const styleText = componentInputStyleText();
    const generated = { id: controlId, type: 'text',
      ...(multiple ? { disabled: resolvedDisabled, readonly: !canSearch } : {}),
      ...aria, ...(!multiple ? { readonly: !canSearch } : {}),
      tabindex: editorTabIndex, ...(!multiple ? { maxlength: undefined } : {}),
      style: styleText, autofocus: attributes.autofocus, ...selectEditorAutofocusAttributes(editorAutoFocus),
      autocomplete: attributes.autocomplete || 'new-password',
      class: [`${prefix}-input`, semantics.classes.input].filter(Boolean).join(' '), disabled: resolvedDisabled,
      value: componentInputValue,
      oninput: (event: Event) => {
        handleInput(event as Event & { currentTarget: HTMLInputElement });
        restoreComponentInput(event.currentTarget as HTMLInputElement);
      },
      onkeydown: (event: KeyboardEvent) => handleKeydown(event as KeyboardEvent & { currentTarget: HTMLInputElement }),
      onblur: resetEditorKeyState,
      onpaste: (event: ClipboardEvent) => handlePaste(event as ClipboardEvent & { currentTarget: HTMLInputElement }),
      oncompositionstart: (event: CompositionEvent) => handleCompositionStart(event as CompositionEvent & { currentTarget: HTMLInputElement }),
      oncompositionend: (event: CompositionEvent) => handleCompositionEnd(event as CompositionEvent & { currentTarget: HTMLInputElement }),
      role: 'combobox', 'aria-expanded': expanded, 'aria-haspopup': 'listbox',
      'aria-owns': expanded ? `${controlId}_list` : undefined, 'aria-autocomplete': 'list',
      'aria-controls': expanded ? `${controlId}_list` : undefined,
      'aria-activedescendant': expanded ? `${controlId}_list_${componentAccessibilityIndex}` : undefined
    };
    const own = ownComponentProps(inputSlot);
    const merged = mergeSelectComponentAttributes<Record<string, unknown>>({},
      typeof inputSlot === 'object' ? { placeholder: placeholderText, ...generated } : generated,
      own, 'input');
    // Keep merge/cloneElement key positions, but never pass a CSS object to a DOM spread.
    merged.style = styleText;
    return { attributes: merged, register: registerInput };
  }

  /** Publishes the binding before the callback and rechecks the portal if the owner declines. */
  function publishOpen(next: boolean, requested: boolean, notify: typeof onOpenChange) {
    function apply() {
      internalOpen = next;
      open = next;
      if (requested) notify?.(next);
    }

    if (requested && !componentDestroyed) portal.notifyVisibilityOwner(next, apply);
    else apply();
  }

  function finishSingleSearchOnClose(
    componentInput: boolean,
    notify: typeof searchCallback,
    checkOwner = true
  ) {
    // A close request alone does not discard the draft. A later owner close has its own effect.
    if (checkOwner && !componentDestroyed && providedOpen === true) {
      return;
    }
    if (componentInput) {
      clearComponentSearchAfterClose();
    }
    else {
      internalSearch = '';
    }
    notify?.('');
  }

  function setOpen(next: boolean, fromBlur = false, previousOpen?: boolean) {
    cancelComponentClose();
    if (next) {
      componentSearchTask++;
    }
    else {
      closeRequestRevision++;
    }
    if (fromBlur) {
      const state = committedBlurState;
      if (next && state.disabled) {
        return;
      }
      const requested = state.expanded !== next;
      publishOpen(next, requested, committedOpenChange);
      if (!next && !state.multiple) {
        const notify = requested && !clearingSelection ? state.clearSearch : undefined;
        // Native blur can run during teardown, when the parent's spread props are already inert.
        finishSingleSearchOnClose(state.componentInput, notify, state.hasOpenOwner);
      }
      return;
    }
    if (next && resolvedDisabled) {
      return;
    }

    const notify = (previousOpen ?? expanded) !== next;
    const clearContextSearch = notify && !next && !clearingSelection && !multiple && Boolean(search)
      && (controlledSearch === undefined || showSearch == null && typeof config.select?.showSearch === 'object')
      ? searchCallback : undefined;
    const closingSingle = !next && !multiple;
    const notifyOpen = notify ? onOpenChange : undefined;
    publishOpen(next, notify, notifyOpen);
    if (componentDestroyed) {
      clearContextSearch?.('');
      return;
    }

    // An accepted binding or callback retains the active item chosen by the current keyboard event.
    if (providedOpen === next) previousOwnerOpen = next;

    if (closingSingle) {
      finishSingleSearchOnClose(Boolean(inputSlot), clearContextSearch);
    }
  }

  export function focus(options?: FocusOptions) {
    if (customRoot) {
      if (arguments.length) {
        focusSelectComponent(customRoot.registration, options);
      }
      else {
        focusSelectComponent(customRoot.registration);
      }
    }
    else if (customInput) {
      focusSelectComponent(customInput.registration, options);
    }
    else {
      defaultControl?.focus(options);
    }
  }
  export function blur() {
    if (customRoot) {
      blurSelectComponent(customRoot.registration);
    }
    else if (customInput) {
      blurSelectComponent(customInput.registration);
    }
    else {
      defaultControl?.blur();
    }
  }
  export function scrollTo(config?: SelectScrollConfig | null) {
    if (customPopup && !menuElement) {
      return;
    }
    optionList.scrollTo(config);
  }

  function keepOpeningKeyboardActivation(index: number) {
    const request = { index };
    openingKeyboardActivation = request;
    // Native typeahead and ArrowUp set the target before the first OptionList effect.
    void tick().then(() => {
      if (openingKeyboardActivation === request) openingKeyboardActivation = undefined;
    });
  }

  function openList(direction: 'first' | 'last' = 'first', previousOpen?: boolean) {
    if (!isOpen) {
      if (!listVisited) activeIndex = enabledIndex(-1, direction);
      if (direction === 'last') keepOpeningKeyboardActivation(enabledIndex(-1, 'last'));
    }

    setOpen(true, false, previousOpen);
  }

  /** Saves selection data before binding or value callbacks can replace options. */
  function rememberSelection(items: readonly SelectValueItem<RawValue>[], options = dataMaps.valueOptions) {
    if (items.length) {
      cachedData = rememberSelectOptions(cachedData, items, options);
    }
    // The snapshot also supports enabling the label API after an ordinary selection.
    internalLabels = items;
    uncontrolledLabels = providedValue === undefined ? items : undefined;
  }

  function readMultipleChangeState() {
    return {
      selectedValues, displayValues, selectionData, dataMaps, fields, optionLabelProp, labelInValue,
      onChange: onChange as ((value: unknown, options: OptionSnapshot[]) => void) | undefined,
      onValueChange: onValueChange as ((value: unknown) => void) | undefined
    };
  }

  function changeMultiple(
    next: RawValue[],
    origin: 'select' | 'display' | 'raw' = 'select',
    started?: ReturnType<typeof readMultipleChangeState>
  ) {
    if (!started && !multiple) {
      return;
    }

    const state = started ?? readMultipleChangeState();
    const changed = next.length !== state.selectedValues.length
      || next.some((item, index) => item !== state.selectedValues[index]);
    const previous = origin === 'display' ? state.displayValues : state.selectionData.values;
    const drafts = next.map(raw => origin === 'raw' ? raw : previous.find(item => item.value === raw) ?? raw);
    const labeled = convertSelectValues(drafts, state.dataMaps, state.fields, state.optionLabelProp);
    const output = selectValueOutput(labeled, true, Boolean(state.labelInValue));
    const notifyChange = state.onChange;
    const rawOptions = notifyChange && changed ? next.map(raw => {
      const data = state.dataMaps.valueOptions.get(raw) ?? state.selectionData.options.get(raw);
      return copySelectData(data);
    }) : undefined;

    if (!componentDestroyed) {
      useDefault = false;
      rememberSelection(labeled, state.dataMaps.valueOptions);
    }
    // TypeScript cannot narrow the generic Mode or LabelInValue through a runtime check.
    value = output as typeof value;
    const notifyValue = started ? started.onValueChange : onValueChange as ((value: unknown) => void) | undefined;
    notifyValue?.(output);
    if (rawOptions) notifyChange?.(output, rawOptions);
  }

  function optionData(value: RawValue) {
    return dataMaps.valueOptions.get(value) ?? selectionData.options.get(value);
  }

  /** An owner can replace its callbacks and fields while accepting a selection. */
  function selectionNotifier(selected: boolean) {
    const callback = (selected ? onSelect : onDeselect) as
      ((value: unknown, option: OptionSnapshot) => void) | undefined;
    if (!callback) {
      return;
    }

    const optionFields = fields;
    const labeled = Boolean(labelInValue);
    return function notify(value: RawValue, data: OptionType | undefined) {
      const selectedValue = selectValueEvent(value, data, optionFields, labeled);
      const selectedOption = copySelectData(data);
      callback(selectedValue, selectedOption);
    };
  }

  function submitTag(text: string) {
    const next = text.trim();
    if (!next || !tagMode || resolvedDisabled) {
      return;
    }
    const data = optionData(next);
    if (!countReached && !Reflect.get(data ?? {}, 'disabled')) {
      const notify = selectionNotifier(true);
      if (!selectedKeys.has(next)) changeMultiple([...selectedValues, next], 'raw');
      notify?.(next, data);
    }
    if (!componentDestroyed) {
      internalSearch = '';
    }
  }

  function requestOpenAfterTagSubmit() {
    if (componentDestroyed) {
      committedOpenChange?.(true);
    }
    else {
      openList();
    }
  }

  function submitClosedEditorTag(event: KeyboardEvent, query: string) {
    const notifyInput = onInputKeyDown;
    const previousQuery = submittingTagQuery;
    submittingTagQuery = query;
    try {
      submitTag(query);
      notifyInput?.(event);
      if (!componentDestroyed && resolvedDisabled) {
        return;
      }

      event.preventDefault();
      // The input and root can both ask to open after a controlled closed submission.
      requestOpenAfterTagSubmit();
      if (!event.cancelBubble) requestOpenAfterTagSubmit();
    }
    finally {
      // A connected blur during submission must not submit the same draft again.
      submittingTagQuery = previousQuery;
    }
  }

  function handleClearSelection() {
    if (resolvedDisabled) {
      return;
    }

    const wasMultiple = multiple;
    const hadSelection = wasMultiple ? selectedValues.length > 0 : selectedRaw !== undefined;
    const preserveSearch = !wasMultiple && controlledSearch !== undefined && Boolean(selected);
    const clearQuery = !countReached && !preserveSearch;
    // Clear, value change and search use the snapshot from the start of the action.
    const cleared: [] | undefined = wasMultiple ? [] : undefined;
    const notifyValue = onValueChange as ((value: typeof cleared) => void) | undefined;
    const notifyChange = onChange as
      ((value: typeof cleared, options: typeof cleared) => void) | undefined;
    const notifySearch = clearQuery && search ? searchCallback : undefined;
    const separators = tokenSeparators;
    const notifyTokenizer = wasMultiple && clearQuery && typeof separators === 'function'
      ? separators : undefined;
    const previousCloseRevision = closeRequestRevision;

    // An owner can remove the focused editor. Blur can close it without submitting its draft.
    const previousClear = clearingSelection;
    clearingSelection = true;
    try {
      onClear?.();
      focusAfterClear();

      if (!wasMultiple || hadSelection) {
        if (!componentDestroyed) {
          useDefault = false;
          rememberSelection([]);
        }
        // The binding still receives the result of this action after a synchronous removal.
        value = cleared as typeof value;
      }
      if (hadSelection) {
        notifyValue?.(cleared);
        notifyChange?.(cleared, wasMultiple ? [] : undefined);
      }

      if (clearQuery) {
        // The separator can observe the empty query. Clear discards its returned tokens.
        notifyTokenizer?.('');
        if (!componentDestroyed) internalSearch = '';
        notifySearch?.('');
      }
      if (!wasMultiple) finishSelectionClose(previousCloseRevision);
    }
    finally {
      clearingSelection = previousClear;
    }
  }

  function focusAfterClear() {
    if (componentDestroyed) {
      return;
    }
    if (rootSlot || inputSlot) {
      focus();
    }
    else {
      control?.focus({ preventScroll: true });
    }
  }

  function finishSelectionClose(previousCloseRevision: number) {
    if (!componentDestroyed) {
      setOpen(false);
      return;
    }

    // The native editor may have published its close from blur during removal.
    if (closeRequestRevision === previousCloseRevision) {
      open = false;
      if (committedBlurState.expanded) committedOpenChange?.(false);
    }
  }

  const clearPresses = new WeakSet<MouseEvent>();
  function handleClearMouseDown(event: MouseEvent) {
    event.preventDefault();
    if (inputSlot || onMouseDown) clearPresses.add(event);
  }

  function handleClearKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
  }

  function suffixMouseDown(event: MouseEvent) {
    if (resolvedDisabled) {
      return;
    }
    event.preventDefault();
    if (inputSlot) {
      return;
    }
    const openBeforeFocus = openOnFocus ? expanded : undefined;
    control?.focus({ preventScroll: true });
    const wasOpen = openBeforeFocus ?? expanded;
    if (!(wasOpen && !multiple && canSearch)) requestSelectorPressOpen(!wasOpen, openBeforeFocus);
  }

  /** Preserve the editor for menu surfaces, including the empty state. */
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
    if (componentDestroyed || !expanded) {
      return;
    }
    cancelComponentClose();
    onMouseDown?.(event);
  }

  function isMenuIconEvent(event: Event) {
    return event.composedPath().some(node => node instanceof Element
      && node.classList.contains(`${prefix}-item-option-state`));
  }
  function menuMouseDown(event: MouseEvent) {
    event.preventDefault();
  }

  type SelectionChoice = {
    hasOption: boolean;
    chosenValue: RawValue | undefined;
    data: OptionType | undefined;
    usesCustomComponent: boolean;
    restoreEditorFocus: boolean;
    fromTab: boolean;
  };

  function chooseFromRow(option: Row, row: HTMLButtonElement) {
    // An option press preserves the current focus. A focused native row may disappear on selection.
    const focused = getPopupActiveElement(row);
    choose(option, { restoreFocus: row.contains(focused) });
  }

  function choose(option: Row | undefined, { restoreFocus = true, fromTab = false } = {}) {
    if (resolvedDisabled || option && (option.group || option.value === undefined
      || isSelectOptionDisabled(option.data.disabled, selectedKeys.has(option.value), countReached))) {
      return;
    }
    const usesCustomComponent = Boolean(rootSlot || inputSlot);
    const chosenValue = option?.value;
    const data = chosenValue === undefined ? undefined : optionData(chosenValue);
    const choice = {
      hasOption: Boolean(option),
      chosenValue,
      data,
      usesCustomComponent,
      fromTab,
      restoreEditorFocus: restoreFocus && !fromTab && !usesCustomComponent
    };

    if (multiple) {
      chooseMultiple(choice);
      return;
    }

    chooseSingle(choice);
  }

  function chooseMultiple({ hasOption, chosenValue, data, restoreEditorFocus }: SelectionChoice) {
    const next = new Set(selectedValues);
    const clearQuery = tagMode && !hasOption && Boolean(search);
    const onClearSearch = clearQuery ? searchCallback : undefined;
    const removing = chosenValue !== undefined && next.has(chosenValue);
    const notify = chosenValue === undefined ? undefined : selectionNotifier(!removing);

    if (chosenValue !== undefined) {
      if (removing) {
        next.delete(chosenValue);
      }
      else {
        next.add(chosenValue);
      }
    }
    else {
      if (!next.size && !clearQuery) {
        return;
      }
      onClear?.();
      next.clear();
    }

    if (hasOption || selectedValues.length) {
      changeMultiple([...next]);
    }
    if (chosenValue !== undefined) {
      notify?.(chosenValue, data);
    }
    if (componentDestroyed) {
      return;
    }

    if (!hasOption || autoClearSearch) {
      internalSearch = '';
    }
    onClearSearch?.('');
    if (restoreEditorFocus) {
      control?.focus();
    }
  }

  function chooseSingle({
    hasOption,
    chosenValue,
    data,
    usesCustomComponent,
    fromTab,
    restoreEditorFocus
  }: SelectionChoice) {
    const changed = chosenValue !== selectedRaw || valueDrafts.length > 1;
    const callback = onChange as
      ((value: unknown, option: OptionSnapshot | undefined) => void) | undefined;
    const rawOption = chosenValue === undefined ? undefined : copySelectData(data);
    const notify = chosenValue === undefined ? undefined : selectionNotifier(true);
    const closeOnRemoval = chosenValue !== undefined && !usesCustomComponent && expanded;
    const notifyCloseOnRemoval = closeOnRemoval ? onOpenChange : undefined;
    const previousCloseRevision = closeRequestRevision;
    const clearsLocalQuery = hasOption && Boolean(search) && controlledSearch === undefined;
    if (!hasOption && selected) {
      onClear?.();
    }

    useDefault = false;
    const labeled = convertSelectValues(
      chosenValue === undefined ? [] : [chosenValue],
      dataMaps,
      fields,
      optionLabelProp
    );
    const output = selectValueOutput(labeled, false, Boolean(labelInValue));
    const currentValue = effectiveValue;
    const keepSupplied = !changed && keepSelectSuppliedValue(currentValue, providedValue, chosenValue);
    if (!keepSupplied) {
      rememberSelection(labeled);
      value = output as typeof value;
    }
    (onValueChange as ((value: unknown) => void) | undefined)?.(keepSupplied ? currentValue : output);
    if (changed) {
      callback?.(output, rawOption);
    }
    if (chosenValue !== undefined) {
      notify?.(chosenValue, data);
    }
    if (componentDestroyed) {
      // A connected blur can close the list while an owner removes the field.
      if (closeOnRemoval && closeRequestRevision === previousCloseRevision) {
        open = false;
        notifyCloseOnRemoval?.(false);
      }
      return;
    }

    internalSearch = '';
    // Keep the public producer's search-clear pass before the popup closes.
    if (usesCustomComponent) {
      void semantics;
    }
    void resolvedSuffix;
    // The root key hook observes the selection and prevented Tab before the close request.
    if (clearsLocalQuery || fromTab) {
      scheduleComponentClose('selection', true);
    }
    else if (usesCustomComponent) {
      scheduleComponentClose();
    }
    else {
      setOpen(false);
    }
    if (restoreEditorFocus) {
      control?.focus();
    }
  }

  function remove(item: RawValue, focusEditor = true) {
    if (resolvedDisabled) {
      return;
    }

    const selectedItem = selectionOptions.get(item);
    if (selectedItem?.disabled) {
      return;
    }

    const next = new Set(selectedValues);
    const data = optionData(item);

    if (next.delete(item)) {
      const notify = selectionNotifier(false);
      changeMultiple([...next], 'display');
      notify?.(item, data);
    }
    if (focusEditor && !componentDestroyed) {
      if (rootSlot || inputSlot) {
        focus();
      }
      else {
        control?.focus();
      }
    }
  }

  /** Prepares removal of the tag the editor displayed when Backspace began. */
  function readKeyboardRemoval() {
    const last = tags.findLast(tag => !tag.disabled);
    if (!last) {
      return;
    }

    const item = last.value;
    const state = readMultipleChangeState();
    const data = optionData(item);
    const notify = selectionNotifier(false);
    const next = new Set(state.selectedValues);
    next.delete(item);
    return () => {
      changeMultiple([...next], 'display', state);
      notify?.(item, data);
      if (!componentDestroyed && !rootSlot && !inputSlot) control?.focus();
    };
  }

  function componentTagClose(item: { value: RawValue }) {
    const onClose = (event?: Event) => {
      if (event) event.stopPropagation();
      const data = optionData(item.value);
      const notify = selectionNotifier(false);
      // Upstream captures the display record but reads current records when called.
      const remaining = displayValues.filter(current => current !== item);
      if (remaining.length !== displayValues.length) {
        changeMultiple(remaining.map(current => current.value), 'display');
      }
      // A stale or non-closable callback still emits deselect with the current option.
      notify?.(item.value, data);
    };
    return onClose;
  }

  function handleCustomTagMouseDown(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    // Upstream useOpen defers false. The legacy default tag path is retained.
    if (inputSlot && expanded) {
      scheduleComponentClose('dismiss', true);
    }
    else {
      setOpen(!expanded);
    }
  }

  function connectTagElement(node: HTMLElement, value: RawValue) {
    tagElements.set(value, node);
    return () => {
      if (tagElements.get(value) === node) tagElements.delete(value);
    };
  }

  function handleReset(event: Event) {
    const input = control;

    if (!multiple || !input || event.target !== input.form) {
      return;
    }

    queueMicrotask(() => {
      if (event.defaultPrevented || !input.isConnected || input !== control || !multiple) {
        return;
      }

      const initialArray = Array.isArray(initialDefault) ? initialDefault : undefined;
      const resetValues = initialMultiple ? initialArray ?? [] : selectValueDrafts(initialDefault, false);
      useDefault = false;
      value = [...resetValues] as typeof value;
      internalLabels = undefined;
      uncontrolledLabels = undefined;
      internalSearch = '';
      internalOpen = false;
      open = false;
      composing = false;
      editorPaste = undefined;
    });
  }

  function handleKeydown(
    event: KeyboardEvent & { currentTarget: EventTarget & HTMLInputElement; }
  ) {
    if (componentDestroyed) {
      return;
    }

    const alreadyPrevented = inputSlot ? treeSelectNativeKeyCancelled(event, onkeydown)
      : (onkeydown?.(event), event.defaultPrevented);
    if (componentDestroyed) {
      return;
    }

    // The options may change during the hook. The key keeps its original root action.
    const started: EditorKeydown = {
      expanded, multiple, search, onKeyDown,
      preventEnterDefault: event.key === 'Enter' && !event.isComposing && !composing
    };
    if (!alreadyPrevented && !resolvedDisabled && !event.isComposing && !composing
      && started.multiple && !started.search && event.key === 'Backspace') {
      started.removeLast = readKeyboardRemoval();
    }
    editorKeydowns.set(event, started);

    if (!alreadyPrevented && started.preventEnterDefault && !resolvedDisabled && tagMode
      && providedOpen !== undefined && !started.expanded && started.search) {
      submitClosedEditorTag(event, started.search);
      return;
    }

    const rawTextarea = inputSlot && customInput?.registration instanceof HTMLTextAreaElement;
    const preventArrow = !rawTextarea && started.expanded && (event.key === 'ArrowDown' || event.key === 'ArrowUp');
    if (preventArrow) event.preventDefault();
    tabKeyDown = event.key === 'Tab' && started.expanded;
    onInputKeyDown?.(event);

    if (componentDestroyed || alreadyPrevented || resolvedDisabled || event.isComposing || composing) {
      return;
    }
    const searchLocked = !event.cancelBubble && searchKeyLock.observe(Boolean(started.search));

    if ((inputSlot || !started.multiple) && !started.expanded && !expanded && canSearch
      && event.key === ' '
      && !event.ctrlKey && !event.altKey && !event.metaKey) {
      started.repeatOpenAtRoot = true;
      setOpen(true, false, false);
      return;
    }

    if (inputSlot && rawTextarea && !started.expanded
      && ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      return;
    }
    if (opensFromInputKey(event)) {
      // A valid key can cancel a pending close and opens an editable field before input arrives.
      if (inputSlot && componentCloseChannel && expanded) cancelComponentClose();
      if (started.expanded && !expanded) {
        setOpen(true);
        if (componentDestroyed || resolvedDisabled) return;
      }
      else if (!expanded && canSearch && !started.multiple && event.key === 'Enter') {
        started.repeatOpenAtRoot = true;
      }
      else if (!expanded && canSearch && event.key !== 'Enter' && event.key !== 'ArrowDown') {
        setOpen(true);
        return;
      }
    }
    if ((started.expanded || expanded) && event.cancelBubble) {
      return;
    }
    if (event.key === 'Escape') {
      if (started.expanded && expanded && (!customPopup || menuElement)) {
        // The root hook observes dismissal even though the event stops there.
        editorEscapes.add(event);
      }
      return;
    }
    handleKeyboardNavigation(event, searchLocked, started);
  }

  function handleKeyUp(event: KeyboardEvent) {
    if (event.key === 'Enter') enterLocked = false;
    if (event.key === 'Tab') tabKeyDown = false;
    onKeyUp?.(event);
  }

  function resetEditorKeyState() {
    enterLocked = false;
    tabKeyDown = false;
    composing = false;
    editorPaste = undefined;
  }

  function opensFromInputKey(event: KeyboardEvent) {
    const keyCode = event.which;
    return Boolean(keyCode) && !event.ctrlKey && !event.altKey && !event.metaKey
      && ![27, 16, 8, 9, 224, 18, 91, 92, 17, 186, 187, 20, 93, 38, 37, 39].includes(keyCode)
      && !(keyCode >= 112 && keyCode <= 123);
  }

  function handleKeyboardNavigation(event: KeyboardEvent, searchLocked: boolean, started?: EditorKeydown) {
    const wasExpanded = started?.expanded ?? expanded;
    const isEnter = event.key === 'Enter';
    if (isEnter && wasExpanded) {
      if (enterLocked) {
        event.preventDefault();
        return;
      }
      enterLocked = true;
    }

    const platformOffset = wasExpanded ? selectPlatformKeyOffset(event) : 0;
    if (platformOffset) {
      if (!customPopup || menuElement) {
        moveActiveOption(platformOffset === 1 ? 'next' : 'previous');
      }
      return;
    }

    if (wasExpanded && customPopup && !menuElement && (['ArrowDown', 'ArrowUp', 'Home', 'End',
      'Enter', 'Escape', 'Tab'].includes(event.key) || event.key === ' ' && !canSearch)) {
      // BaseSelect preserves input-level prevention. Without an OptionList, Escape neither selects
      // a value nor closes the popup. Tab uses ordinary blur.
      if (['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key) || event.key === ' ' && !canSearch) {
        event.preventDefault();
      }
      return;
    }

    const commandModifier = event.ctrlKey || event.altKey || event.metaKey;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!wasExpanded && (expanded || commandModifier)) {
        return;
      }

      if (!(event.target instanceof HTMLTextAreaElement)) event.preventDefault();

      if (!wasExpanded) {
        openList(event.key === 'ArrowUp' ? 'last' : 'first');
      }
      else {
        moveActiveOption(event.key === 'ArrowUp' ? 'previous' : 'next');
      }
    }
    else if ((event.key === 'Home' || event.key === 'End') && wasExpanded) {
      // Only plain Home and End navigate options. Text selection belongs to the editor.
      if (event.shiftKey || commandModifier) {
        return;
      }

      event.preventDefault();
      activate(enabledIndex(-1, event.key === 'Home'
        ? 'first'
        : 'last'), true);
    }
    else if (isEnter || (event.key === ' ' && !canSearch)) {
      event.preventDefault();

      if (!wasExpanded) {
        if (expanded) return;
        openList();
        if (tagMode && isEnter && !enterLocked && activeIndex >= 0) {
          enterLocked = true;
          choose(filtered[activeIndex]);
        }
      }
      else if (isEnter) {
        confirmActiveOption(event);
      }
      else if (activeIndex >= 0) {
        choose(filtered[activeIndex]);
      }
    }
    else if (event.key === 'Escape' && wasExpanded) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
    else if (event.key === 'Tab' && wasExpanded) {
      // Multiple lists stay open on selection. Consuming Tab there would trap keyboard focus.
      if (!(started?.multiple ?? multiple)) {
        confirmActiveOption(event);
      }
    }
    else if ((started?.multiple ?? multiple)
      && event.key === 'Backspace'
      && !(started?.search ?? search)
      && !searchLocked) {
      // Modified Backspace removes the same tag while preserving the browser's default action.
      if (!rootSlot && !inputSlot && !commandModifier) event.preventDefault();
      if (started) started.removeLast?.();
      else {
        const last = tags.findLast(tag => !tag.disabled);
        if (last) remove(last.value, !rootSlot && !inputSlot);
      }
    }
    else if (!multiple
      && mergedAllowClear
      && !canSearch
      && (event.key === 'Backspace'
        || event.key === 'Delete')) {
      event.preventDefault();
      choose(undefined);
    }
    else if (!canSearch && event.key.length === 1 && !commandModifier) {
      typeahead = (event.timeStamp - lastTyped > 700 ? '' : typeahead) + event.key;
      lastTyped = event.timeStamp;
      const matches = flattenSelectData<RawValue, OptionType>(options, fields)
        .filter(row => !row.group && !row.data.disabled
          && matchesSelectDataLabel(typeahead, row.data, fields));

      const opening = !expanded;
      openList();
      const match = matches[0];
      const index = match ? filtered.findIndex(option => option.value === match.value) : -1;
      if (opening) keepOpeningKeyboardActivation(index);
      activate(index, true);
    }
  }

  function handleBeforeInput(
    event: InputEvent & { currentTarget: EventTarget & HTMLInputElement; }
  ) {
    onbeforeinput?.(event);
    if (event.defaultPrevented || componentDestroyed) {
      return;
    }

    if (multiple) {
      if (!canSearch) event.preventDefault();
      return;
    }

    // The closed native editor displays the selection. An insertion starts a separate query.
    if (!showSingleQuery && canSearch && event.inputType?.startsWith('insert')) {
      const input = event.currentTarget;
      const label = selectedText;
      if (label && input.value === label) input.setSelectionRange(0, label.length);
    }
  }

  function restoreEditorValue(input: HTMLInputElement, wasControlled = false) {
    if (inputSlot) {
      restoreComponentInput(input);
      return;
    }
    // A rejected opening leaves the displayed value empty even after the DOM received text.
    // A controlled edit can also release its query during the current callback.
    if (!wasControlled && controlledSearch === undefined && !hideMultipleQuery) {
      return;
    }

    void tick().then(() => {
      if (componentDestroyed || input !== control || !input.isConnected || !canSearch) {
        return;
      }
      if (multiple || showSingleQuery) {
        if (input.value !== nativeEditorQuery) input.value = nativeEditorQuery;
      }
    });
  }

  function updateSearch(next: string, input: HTMLInputElement, compositionEnd = false) {
    if (countReached) {
      input.value = nativeEditorQuery;
      restoreEditorValue(input);
      return;
    }

    const previousSearch = search;
    const wasControlled = controlledSearch !== undefined;
    const notifySearch = searchCallback;
    const separators = tokenSeparators;
    if (multiple && separators !== undefined && !composing) {
      const previousSubmission = submittingTagQuery;
      // Removing a focused editor during this input must not submit its preceding draft.
      if (tagMode) submittingTagQuery = previousSearch;
      try {
        const notifyReset = previousSearch !== '' ? notifySearch : undefined;
        if (commitSearchTokens(next, separators, input, notifyReset)) {
          return;
        }
      }
      finally {
        submittingTagQuery = previousSubmission;
      }
    }
    if (compositionEnd && next === previousSearch) {
      return;
    }

    if (!componentDestroyed) internalSearch = next;
    if (next !== previousSearch) notifySearch?.(next);

    if (componentDestroyed) {
      // The source can finish the open request after onSearch removes the field.
      if (next && !committedBlurState.expanded) committedOpenChange?.(true);
      return;
    }

    restoreEditorValue(input, wasControlled);
    // Filtering can already have hidden or restored the list. Compare with the last committed
    // visibility, including any synchronous owner update from onSearch.
    if (next) setOpen(true, false, committedBlurState.expanded);
  }

  /** Keeps the original options and listeners if a functional separator updates its owner. */
  function commitSearchTokens(
    text: string,
    separators: NonNullable<typeof tokenSeparators>,
    input: HTMLInputElement,
    notifySearch?: typeof searchCallback
  ) {
    const selection = readMultipleChangeState();
    const notifySelection = selectionNotifier(true);
    const tags = tagMode;
    const previousCloseRevision = closeRequestRevision;
    const cap = maxCount !== undefined && !Number.isNaN(maxCount)
      ? maxCount - selection.selectedValues.length : undefined;
    const words = splitSelectTokens(text, separators, cap);
    if (words === null) {
      return false;
    }

    const { selectedValues, dataMaps, fields, selectionData } = selection;
    const values = new Set(selectedValues);
    for (const option of resolveSelectTokenOptions(dataMaps, words, tags, fields)) {
      values.add(option.value);
    }
    if (values.size !== selectedValues.length) changeMultiple([...values], 'raw', selection);
    if (notifySelection) {
      for (const value of values) {
        const option = dataMaps.valueOptions.get(value) ?? selectionData.options.get(value);
        notifySelection(value, option);
      }
    }

    if (!componentDestroyed) {
      internalSearch = '';
      activeIndex = -1;
    }
    notifySearch?.('');
    finishSelectionClose(previousCloseRevision);

    if (!componentDestroyed && input.isConnected) {
      input.value = controlledSearch ?? '';
      restoreEditorValue(input);
    }
    return true;
  }

  function handleInput(event: Event & { currentTarget: EventTarget & HTMLInputElement; }) {
    const input = event.currentTarget;
    if (multiple && (!canSearch || resolvedDisabled)) {
      input.value = nativeEditorQuery;
      editorPaste = undefined;
      return;
    }

    const next = readSelectEditorText(input, event, editorPaste, tokenSeparators);
    editorPaste = undefined;
    updateSearch(next, input);
  }

  function handlePaste(event: ClipboardEvent & { currentTarget: EventTarget & HTMLInputElement; }) {
    onpaste?.call(event.currentTarget, event);
    const tokenWithEnter = selectUsesNewlineTokens(tokenSeparators);
    const acceptsPaste = !event.defaultPrevented && multiple && tokenWithEnter;
    editorPaste = acceptsPaste ? captureSelectEditorPaste(event, event.currentTarget) : undefined;
  }

  function handleCompositionStart(
    event: CompositionEvent & { currentTarget: EventTarget & HTMLInputElement; }
  ) {
    oncompositionstart?.call(event.currentTarget, event);
    composing = true;
  }

  function handleCompositionEnd(
    event: CompositionEvent & { currentTarget: EventTarget & HTMLInputElement; }
  ) {
    const input = event.currentTarget;
    const wasComposing = composing;
    composing = false;
    oncompositionend?.call(input, event);
    if (!wasComposing || event.defaultPrevented || componentDestroyed
      || !input.isConnected || !canSearch || resolvedDisabled) {
      return;
    }

    const next = input.value;
    // Canceling a composition can leave the displayed label in the closed single editor.
    if (!multiple && !showSingleQuery && event.data === '' && next !== '' && next === selectedText) {
      return;
    }

    updateSearch(next, input, true);
  }

  function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLInputElement; }) {
    // Deliver the physical selector click once, even when background activation forwards to the input.
    if (forwardedSelectorClick && !forwardedSelectorClick.event) {
      forwardedSelectorClick.event = event;
    }

    const activated = mouseActivated && event.detail !== 0;
    mouseActivated = false;
    onclick?.(event);

    if (!event.defaultPrevented && !activated) {
      const openBeforeFocus = forwardedSelectorClick?.openBeforeFocus;
      const wasOpen = openBeforeFocus ?? expanded;
      if (wasOpen && !canSearch) {
        setOpen(false, false, openBeforeFocus);
      }
      else {
        openList('first', openBeforeFocus);
      }
    }
  }

  function handleMouseDown(event: MouseEvent & { currentTarget: EventTarget & HTMLInputElement; }) {
    mouseActivated = false;
    onmousedown?.call(event.currentTarget, event);
    if (event.defaultPrevented || resolvedDisabled) {
      return;
    }
    mouseActivated = true;
    const openBeforeFocus = openOnFocus ? expanded : undefined;
    if (rootSlot || inputSlot) {
      focus();
    }
    else {
      control?.focus();
    }
    const wasOpen = openBeforeFocus ?? expanded;
    if (!wasOpen) {
      openList('first', openBeforeFocus);
    }
    else if (!multiple && !canSearch) requestSelectorPressOpen(false, openBeforeFocus);
  }

  function handleBlur(event: FocusEvent & { currentTarget: EventTarget & HTMLInputElement; }) {
    const origin = tabKeyDown ? 'tab' : 'editor';
    focused = false;
    resetEditorKeyState();
    const disabled = editorBlurDisabled;
    const next = event.relatedTarget;
    const state = committedBlurState;
    const enteredPopup = next instanceof Node && list?.contains(next);

    if (!state.pendingMultiple || disabled) finishEditorBlurQuery(state);
    if (!enteredPopup) {
      closeFromNativeBlur(state, origin);
    }
    if (!disabled) field?.onBlur();
    committedBlur?.(event);
  }

  function handleListFocusOut(event: FocusEvent) {
    const next = event.relatedTarget;

    if (next instanceof Node && ((rootSlot ? reference : container)?.contains(next) || list?.contains(next))) {
      return;
    }

    focused = false;
    if (popupPress?.pressRegion(list) === 'content') {
      return;
    }
    const state = committedBlurState;
    finishEditorBlurQuery(state);
    closeFromNativeBlur(state, 'popup');
  }

  function finishEditorBlurQuery(state: typeof committedBlurState) {
    if (state.tagMode) {
      if (!clearingSelection && state.search !== submittingTagQuery) submitTag(state.search);
    }
    else if (state.multiple) internalSearch = '';
  }

  function closeFromNativeBlur(
    state: typeof committedBlurState,
    origin: 'editor' | 'popup' | 'tab'
  ) {
    if (portal.hasPendingVisibilityClose()) return;
    // A declined opening or an empty result leaves no visible list for blur to close.
    if (!state.expanded) {
      return;
    }

    if (!componentDestroyed) {
      const press = popupPress?.pressRegion(list);
      if (press === 'content') {
        return;
      }
      // A controlled owner can restore focus in onBlur before the close request runs.
      const waitForOwner = state.deferQueryClose && !clearingSelection && !editorBlurDisabled;
      if (press === 'padding' || origin !== 'editor' || waitForOwner) {
        scheduleComponentClose(origin === 'tab' ? 'tab' : 'blur', true);
        return;
      }
    }
    setOpen(false, true);
  }

  function handleFocus(event: FocusEvent & { currentTarget: EventTarget & HTMLInputElement; }) {
    focused = true;
    // A direct Svelte handler receives the native input as this. The wrapper keeps the receiver.
    onfocus?.call(event.currentTarget, event);
  }

  function handleSelectorBackground(event: MouseEvent & { currentTarget: HTMLDivElement; }) {
    if (isPopupEvent(event)) {
      return;
    }

    const target = event.target;
    if (renderTag && target instanceof Element && target.closest('[data-select-custom-tag]')) {
      return;
    }
    if (event.composedPath().some(node => node instanceof Element
      && node.classList.contains(`${prefix}-suffix`) && node.parentElement === event.currentTarget)) {
      return;
    }
    // A pointer gesture can request both focus opening and a later click with the prior state.
    const openBeforeFocus = openOnFocus ? expanded : undefined;

    if (multiple
      && target instanceof Element
      && !target.closest('button, input')
      && !resolvedDisabled) {
      event.preventDefault();
      if (rootSlot || inputSlot) {
        focus();
      }
      else {
        control?.focus();
      }
      openList('first', openBeforeFocus);
    }
    else if ((target === event.currentTarget || leading && event.composedPath().some(node =>
      node instanceof Element && node.classList.contains(`${prefix}-prefix`)
        && node.parentElement === event.currentTarget)) && !resolvedDisabled) {
      event.preventDefault();
      if (rootSlot || inputSlot) {
        focus();
      }
      else {
        control?.focus();
      }
      const previousClick = forwardedSelectorClick;
      forwardedSelectorClick = { openBeforeFocus };
      try {
        control?.click();
      }
      finally {
        forwardedSelectorClick = previousClick;
      }
    }
  }
</script>

<style>
  .container {
    position: relative;
    min-width: 0;
    width: 100%;
  }
  /* The upstream inline-flex root uses the parent's text strut independently of the token font wrapper. */
  .container:has(> [data-ant-select-multiple] > [data-ant-select-content] > div[class*="-content-item-suffix"]) {
    font-family: inherit;
    font-size: inherit;
  }
  .container[data-ant-select-value-layer] { display: inline-flex; }
  [data-ant-select-control] {
    display: flex;
    align-items: center;
    min-width: 0;
    width: 100%;
  }
  [data-ant-select-control]:focus-within {
    outline: 2px solid var(--ant-color-primary);
    outline-offset: 2px;
  }
  [data-ant-select-control][data-ant-select-source-theme] { align-items: flex-start; }
  [data-ant-select-control][data-ant-select-source-theme]:focus-within {
    outline: 0;
    outline-offset: 0;
  }
  [data-ant-select-control][data-ant-select-single] [data-ant-select-input], [data-ant-select-control][data-ant-select-multiple] [data-ant-select-input] {
    position: relative;
    inset: auto;
    width: 100%;
    min-width: 0;
    padding: 0;
    border: 0;
    outline: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    line-height: inherit;
    cursor: inherit;
  }
  [data-ant-select-input]::placeholder { color: var(--ant-color-text-placeholder); }
  [data-ant-select-control] [data-ant-select-input][data-ant-select-semantic-color] { color: var(--ant-native-select-color, var(--ant-color-text)); }
  [data-ant-select-content]:has(> [data-ant-select-placeholder]) [data-ant-select-input]::placeholder { color: transparent; }
  [data-ant-select-placeholder] {
    position: absolute;
    inset-inline-start: 0;
  }
  [data-ant-select-control][data-ant-select-single] [data-ant-select-content][data-select-value-layer] [data-ant-select-input] {
    position: absolute;
    inset: 0;
  }
  [data-ant-select-content][data-select-value-layer]:not([data-select-value-search]) [data-ant-select-input] { -webkit-text-fill-color: transparent; }
  [data-ant-select-content][data-select-value-search] [data-ant-select-input] {
    color: var(--ant-native-select-color, var(--ant-color-text));
    -webkit-text-fill-color: currentColor;
  }
  [data-ant-select-content][data-select-value-layer] { display: block; }
  [data-ant-select-content][data-select-value-layer][data-select-value-has-content]::before { display: none; }
  [data-ant-select-content][data-select-value-search] > [data-ant-select-value] { opacity: 0; }
  .intrinsic-width { width: auto; }
  .intrinsic-width [data-ant-select-content] { position: relative; }
  .intrinsic-width [data-ant-select-control][data-ant-select-single] [data-ant-select-input] {
    position: absolute;
    inset: 0;
  }
  .intrinsic-label {
    visibility: hidden;
    white-space: pre;
  }
  .suffix {
    display: block;
    flex: none;
    color: var(--ant-color-text-quaternary);
  }
  .clear {
    display: flex;
    padding: 0;
    margin-inline-end: 4px;
    border: 0;
    background: none;
    color: var(--ant-color-text-tertiary);
    cursor: pointer;
  }
  .clear:focus-visible {
    outline: 2px solid var(--ant-color-primary);
    outline-offset: 2px;
  }
  .popup[data-ant-select-dropdown] {
    top: calc(100% + 4px);
    inset-inline: 0;
    max-height: none;
    overflow: visible;
  }
  /* The upstream virtual list places options in a flex column without shrinking rows. */
  .popup[data-ant-select-source-popup] {
    display: flex;
    flex-direction: column;
  }
  .popup[data-ant-select-custom-popup]:not([hidden]) { display: block; }
  .popup[data-ant-select-dropdown][popover] {
    position: fixed;
    inset: auto;
    margin: 0;
    border: 0;
  }
  .popup[data-ant-select-dropdown][hidden] { display: none; }
  [data-ant-select-source-popup] > [data-ant-select-item] { flex: none; }
  [data-ant-select-source-theme] .clear {
    display: inline-block;
    margin-inline-end: 0;
    color: var(--ant-color-text-quaternary);
  }
  [data-ant-select-source-theme] .clear:hover { color: var(--ant-color-icon); }
  [data-ant-select-source-theme] .clear:focus-visible { opacity: 1; }
  [data-ant-select-source-theme]:has(.clear):hover .suffix, [data-ant-select-source-theme]:has(.clear:focus-visible) .suffix { opacity: 0; }
  [data-ant-select-item] {
    width: 100%;
    border: 0;
    background: none;
    font-family: inherit;
    text-align: start;
  }
  [data-ant-select-control][data-ant-select-multiple] {
    height: auto;
    min-height: var(--ant-native-select-height);
  }
  [data-ant-select-control][data-ant-select-multiple] [data-ant-select-content] { gap: 0; }
  /* The upstream suffix wrapper adds its own spacing before the empty input. */
  [data-ant-select-content][data-select-source-empty-input]::before {
    flex: none;
    width: var(--ant-native-select-empty-input-gap);
  }
  [data-ant-select-content][data-select-source-empty-input] > [data-ant-select-placeholder] { inset-inline-start: var(--ant-native-select-empty-input-gap); }
  [data-ant-select-control][data-ant-select-multiple] [data-ant-select-input] {
    flex: 1 1 60px;
    width: 60px;
    min-width: 40px;
    max-width: 100%;
  }
  [data-ant-select-control][data-ant-select-source-theme][data-ant-select-multiple] [data-ant-select-input] {
    flex: none;
    width: 4px;
    min-width: 4px;
  }
  [data-ant-select-control][data-ant-select-responsive-tags] [data-ant-select-input] {
    flex: none;
    width: 4px;
    min-width: 4px;
  }
  [data-ant-select-control][data-ant-select-multiple] [data-ant-select-input][data-ant-select-semantic-color] {
    flex: none;
    width: calc(var(--select-input-width, 0) * 1px);
    min-width: 4px;
  }
  .measure-tag {
    position: absolute;
    inset-block-start: 0;
    inset-inline-start: 0;
    visibility: hidden;
    pointer-events: none;
  }
  .custom-tag {
    display: inline-flex;
    flex: none;
    min-width: 0;
    max-width: 100%;
  }
  [data-ant-select-control][data-ant-select-source-theme][data-ant-select-multiple] [data-ant-select-input] { line-height: calc(var(--ant-select-internal_fixed_item_margin) * 2 + var(--ant-native-select-multi-item-height)); }
  [data-ant-select-control][data-ant-select-multiple] [data-ant-select-selection-item] {
    flex: none;
    box-sizing: border-box;
    max-width: calc(100% - var(--ant-select-internal_fixed_item_margin) * 2);
    min-width: 0;
  }
  [data-ant-select-control][data-ant-select-source-theme][data-ant-select-multiple] [data-ant-select-selection-item] { max-width: calc(100% - 4px - var(--ant-select-internal_fixed_item_margin) * 2); }
  [data-ant-select-selection-item-remove] {
    padding: 0;
    border: 0;
    background: transparent;
    font-family: inherit;
  }
  [data-ant-select-selection-item-remove]:focus-visible {
    outline: 2px solid var(--ant-color-primary);
    outline-offset: 1px;
  }
  [data-ant-select-selection-item-disabled] { color: var(--ant-select-multiple-item-color-disabled); }
  [data-ant-select-source-theme] [data-ant-select-selection-item-disabled] { color: inherit; }
  [data-ant-select-component-popup][hidden] { pointer-events: none; }
  [data-ant-select-component-popup][hidden] [data-ant-select-item] { width: auto; }

  [data-ant-select-control][data-ant-select-multiple]:has(> [data-ant-select-content] > div[class*="-content-item-suffix"]) {
    display: inline-flex;
    min-height: initial;
  }
  /* Only the new Overflow wrapper structure opts out of legacy flat tag CSS.
     Source: select/style/index.ts and select-input-multiple.ts:53-90. */
  [data-ant-select-control][data-ant-select-multiple] [data-ant-select-content]:has(> div[class*="-content-item-suffix"]) { gap: normal; }
  [data-ant-select-control][data-ant-select-multiple] [data-ant-select-content] > div[class*="-content-item"] > [data-ant-select-selection-item] {
    flex: 1;
    max-width: none;
  }
  [data-ant-select-control][data-ant-select-multiple] [data-ant-select-content] > div[class*="-content-item-prefix"] > [data-ant-select-placeholder] { inset-inline-start: var(--ant-native-select-empty-input-gap); }
  [data-ant-select-control][data-ant-select-multiple] [class*="-prefix"] + [data-ant-select-content] > div[class*="-content-item-prefix"] > [data-ant-select-placeholder] { inset-inline-start: 0; }
  .container[data-ant-select-compact-item] > [data-ant-select-control] { border-radius: inherit; }
  @media (hover: none) {
    [data-ant-select-source-theme]:has(.clear) .suffix { opacity: 0; }
  }
</style>

  {#snippet originMenu()}
      {#snippet optionRow(option: Row, info: SelectOptionListRenderInfo)}
        {@const index = info.index}
        {@const data = option.data}
        {@const rowDisabled = info.attributes['aria-disabled'] === true}
        {@const rowSelected = option.value !== undefined
          && (multiple ? selectedKeys.has(option.value) : option.value === selectedRaw)}
        {@const content = selectDataContent(option)}
        {@const presentation = selectDataAttributes(option, fields)}
        {#if option.group}
          <div data-ant-select-item-group class={[`${prefix}-item ${prefix}-item-group`,
            typeof data.className === 'string' && data.className]}
            title={nativeTitle(selectDataTitle(option))} {@attach info.attach}>
            <RenderContent value={content as RenderEmptyContent} />
          </div>
        {:else}
        {@const initialRowStyle = untrack(() => serializeSelectStyle(mergeSelectStyle(semantics.styles.popup.listItem, data.style)))}
        {@const menuIcon = resolveSelectMenuIcon(menuItemSelectedIcon, config.select?.menuItemSelectedIcon,
          multiple ? checkIcon : null,
          { value: option.value as (Mode extends 'tags' ? Value | string : Value) | undefined,
            disabled: rowDisabled, isSelected: rowSelected })}
        <button
          {...presentation.physical}
          type="button"
          data-ant-select-item
          tabindex={(presentation.physical.tabindex ?? -1) as number}
          disabled={rowDisabled}
          {...info.virtual ? {
            'aria-selected': undefined,
            'aria-disabled': info.attributes['aria-disabled']
          } : info.attributes}
          {@attach info.attach}
          class={[
              `${prefix}-item ${prefix}-item-option`,
              typeof data.className === 'string' && data.className,
              typeof data.class === 'string' && data.class,
              semantics.classes.popup.listItem,
              option.groupOption && `${prefix}-item-option-grouped`,
              index === activeIndex && !rowDisabled && `${prefix}-item-option-active`,
              rowDisabled && `${prefix}-item-option-disabled`,
              rowSelected && `${prefix}-item-option-selected`
            ]}
          title={nativeTitle(selectDataTitle(option))}
          style={initialRowStyle}
          {...selectStyleAttributes(mergeSelectStyle(semantics.styles.popup.listItem, data.style))} {@attach selectStyle(() => mergeSelectStyle(semantics.styles.popup.listItem, data.style))}
          onpointerdown={event => {
              const handler = presentation.physical.onpointerdown;
              if (typeof handler === 'function') handler(event);
            }}
          onmousedown={event => {
              const handler = presentation.physical.onmousedown;
              if (typeof handler === 'function') handler(event);
              event.preventDefault();
            }}
          onmousemove={() => {
              if (!rowDisabled && index !== activeIndex) activate(index);
            }}
          onpointermove={event => {
              const handler = presentation.physical.onpointermove;
              if (typeof handler === 'function') handler(event);
              if (!rowDisabled && index !== activeIndex) activate(index);
            }}
          onclick={event => chooseFromRow(option, event.currentTarget)}
        >
          <span class={`${prefix}-item-option-content`}>{#if typeof optionRender === 'function'}{@render optionRender(
              getRenderOption(option), { index }
            )}{:else if optionRender}<RenderContent value={optionRender.render(getRenderOption(option), { index })} />
            {:else}<RenderContent value={content as RenderEmptyContent} />{/if}</span>{#if menuIcon.visible}<span {...{ class: `${prefix}-item-option-state`, unselectable: 'on', 'aria-hidden': 'true', style: 'user-select: none;', onmousedown: menuMouseDown }}>{#if menuIcon.fallback}<span class={`${prefix}-item-option-state-icon`}><RenderContent value={menuIcon.content} /></span>{:else}<RenderContent value={menuIcon.content} />{/if}</span>{/if}
        </button>
        {/if}
      {/snippet}
      {#if optionList.items.length}
        <SelectOptionList model={optionList} renderItem={optionRow}
          bind:listElement={menuElement}
          class={semantics.classes.popup.list} style={semantics.styles.popup.list}
          id={`${controlId}_list`}
          prefixCls={prefix} {direction} {showScrollBar} {activeIndex}
          ariaLabel={listLabel} {multiple} busy={loading}
          onScroll={onPopupScroll} />
      {:else}
        <div bind:this={menuElement} class={`${prefix}-item-empty`} id={`${controlId}_list`} role="listbox"
          aria-label={listLabel} aria-multiselectable={multiple || undefined} aria-busy={loading || undefined}>{#snippet nativeEmpty()}{loading
              ? (config.locale.spin ?? ruRU.spin!).loadingText
              : config.locale.emptyText}{/snippet}<RenderEmpty componentName="Select"
              local={notFoundContent} fallback={nativeEmpty} /></div>
      {/if}
  {/snippet}

<svelte:document onreset={handleReset} />

{#snippet downIcon()}<SelectIcon name="down" />{/snippet}
{#snippet searchIcon()}<SelectIcon name="search" />{/snippet}
{#snippet spinnerIcon()}<SelectIcon name="loading" />{/snippet}
{#snippet checkIcon()}<SelectIcon name="check" />{/snippet}
{#snippet removeGlyph()}<SelectIcon name="close" />{/snippet}
{#snippet clearGlyph()}<SelectIcon name="close-circle" />{/snippet}

{#snippet restLabel()}
  {#if typeof tagPlaceholder === 'function'}{@render tagPlaceholder(tagOverflow.omitted)}
  {:else if tagPlaceholder == null}+ {tagOverflow.omitted.length} ...
  {:else if typeof tagPlaceholder === 'string' || typeof tagPlaceholder === 'number'}{tagPlaceholder}
  {:else if typeof tagPlaceholder !== 'boolean'}<RenderContent value={tagView.label} />{/if}
{/snippet}
{#snippet customTag(info: Extract<SelectTagInfo<RawValue>, { isMaxTag: false }>, rawLabel: unknown)}
  {#if typeof renderTag === 'function'}{@render renderTag(info)}
  {:else if renderTag}
    {@const label = getSelectTagText(rawLabel, maxTagTextLength) as RenderEmptyContent}
    <RenderContent value={renderTag.render({ ...info, label })} />
  {/if}
{/snippet}
{#snippet customTagSummary()}
  {#if typeof renderTag === 'function'}{@render renderTag({
    label: restLabel, value: undefined, index: undefined, disabled: false,
    closable: false, onClose: undefined, isMaxTag: true
  })}{:else}<RenderContent value={tagView.summary} />{/if}
{/snippet}
<!-- The whitespace node before Select takes up width in an inline-block line. -->
{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`select-prefix:${prefix}:${rootPrefix}`} />{/if}{#if motionCss}<ThemeScopeStyle css={motionCss} scope={`select-popup-motion:${prefix}:${rootPrefix}`} />{/if}{#if rootSlot && rootContext}
  <SelectComponent component={rootSlot} context={rootContext} root />
  {@render componentPopup()}
{:else}<div data-ant-select-prefix={prefix} data-ant-select-root-prefix={rootPrefix}
  dir={localDirection}
  data-ant-select-value-layer={selectedLayer || undefined}
  data-ant-select-compact-item={Boolean(compact) || undefined} class={[
    'container ant-select-css-var',
    intrinsicWidth && 'intrinsic-width',
    componentTheme.className,
    compactItemClasses,
    compact && resolvedSize === 'large' && `${prefix}-lg`,
    compact && resolvedSize === 'small' && `${prefix}-sm`,
    compact && expanded && `${prefix}-focused`,
    compact && resolvedDisabled && `${prefix}-disabled`,
    className
  ]} bind:this={container} style={[componentTheme.style, typeof style === 'string' ? style : undefined].filter(Boolean).join(';') || undefined}>
  <div
    {...(inputSlot ? componentDOMAttributes(false) : {})}
    {...selectComponentHydrationAttributes(Boolean(inputSlot))}
    onfocusin={inputSlot || onFocus || openOnFocus ? componentFocus : undefined}
    onfocusout={inputSlot ? componentBlur : componentPublicBlur}
    onkeydown={handleEditorRootKeyDown}
    onkeyup={handleKeyUp}
    bind:this={defaultReference}
    data-ant-select-control data-ant-select-prefix={prefix} data-ant-select-root-prefix={rootPrefix}
    data-ant-select-icon-prefix={customIconPrefix}
    data-ant-select-source-theme={Boolean(componentTheme.className) || undefined}
    data-ant-select-single={!multiple || undefined} data-ant-select-multiple={multiple || undefined}
    data-ant-select-responsive-tags={responsiveTags || undefined}
    {...{ loadingIcon: selectIconAttribute(loadingIcon) }}
    title={rootTitle}
    role="presentation"
    onmousedown={inputSlot || onMouseDown ? selectorMouseDown : handleSelectorBackground}
    onclick={onClick ? selectorClick : undefined}
    class={[
        `${prefix} ant-select-css-var`,
        `${prefix}-${appearance}`,
        resolvedSuffix.hasSuffix && `${prefix}-show-arrow`,
        feedback.hasFeedback && `${prefix}-has-feedback`,
        feedback.isFormItemInput && `${prefix}-in-form-item`,
        componentTheme.className && `${prefix}-source-theme`,
        componentTheme.className && canSearch && `${prefix}-show-search`,
        componentTheme.className && showClear && `${prefix}-allow-clear`,
        componentTheme.className && direction === 'rtl' && `${prefix}-rtl`,
        loading && `${prefix}-loading`,
        multiple ? `${prefix}-multiple` : `${prefix}-single`,
        responsiveTags && `${prefix}-responsive-tags`,
        expanded && `${prefix}-open`,
        (customPopup || semantics.sourceControlColors ? focused : expanded || componentTheme.className && focused) && `${prefix}-focused`,
        resolvedDisabled && `${prefix}-disabled`,
        resolvedSize === 'large' && `${prefix}-lg`,
        resolvedSize === 'small' && `${prefix}-sm`,
        resolvedStatus && `${prefix}-status-${resolvedStatus}`,
        config.select?.class, semantics.classes.root, rootClassName
      ]}
    style={initialRootStyle} {...selectStyleAttributes(semantics.styles.root)} {@attach rootStyle.attach}
  >
    {#if leading}{@const initialPrefixStyle = untrack(() => serializeSelectStyle(semantics.styles.prefix))}<div class={[`${prefix}-prefix`, semantics.classes.prefix]} style={initialPrefixStyle} {...selectStyleAttributes(semantics.styles.prefix)} {@attach selectStyle(() => semantics.styles.prefix)}><RenderContent value={leading} /></div>{/if}{#if inputSlot && inputContext && !multiple}
      <div class={[`${prefix}-content`, selected && selectedHasValue && `${prefix}-content-has-value`, componentInputValue && `${prefix}-content-has-search-value`, hasSelectedStyle && `${prefix}-content-has-option-style`, semantics.classes.content]}
        style={initialContentStyle} {...selectStyleAttributes(semantics.styles.content)} {@attach selectStyle(() => semantics.styles.content)} title={hasSelectedStyle ? undefined : selectedTitle}>
        {#if selected}{#if hasSelectedStyle}<div class={[`${prefix}-content-value`, selectedClass]}
          style={serializeSelectStyle(mergeSelectStyle(
            componentInputValue ? { visibility: 'hidden' } : undefined, selectedStyle
          ))}
          title={selectedTitle}><RenderContent value={selected.label as RenderEmptyContent} /></div>
          {:else}<RenderContent value={selected.label as RenderEmptyContent} />{/if}
        {:else}<div class={`${prefix}-placeholder`} style={componentInputValue ? 'visibility:hidden' : undefined}><RenderContent value={placeholder} /></div>{/if}<SelectComponent component={inputSlot} context={inputContext} />
      </div>
    {:else if inputSlot && inputContext && multiple}{@const multipleInputValue = componentInputValue}<div data-ant-select-content class={[`${prefix}-content`, semantics.classes.content]}
        style={initialContentStyle} {...selectStyleAttributes(semantics.styles.content)}
        {@attach selectStyle(() => semantics.styles.content)} bind:this={contentElement}>{#if !selectedValues.length && !multipleInputValue}{@const initialPlaceholderStyle = untrack(() => serializeSelectStyle(semantics.styles.placeholder))}<div class={[`${prefix}-content-item`, `${prefix}-content-item-prefix`]}
            style:opacity={1} style:order={responsiveTags ? -1 : undefined}><div data-ant-select-placeholder class={[`${prefix}-placeholder`, semantics.classes.placeholder]}
              style={initialPlaceholderStyle} {...selectStyleAttributes(semantics.styles.placeholder)}
              {@attach selectStyle(() => semantics.styles.placeholder)} aria-hidden={placeholderAriaHidden}><RenderContent value={placeholder} /></div></div>{/if}{#each tagView.tags as tag, index (tag.value)}{@const hidden = responsiveTags && !visibleTagKeys.has(tag.value)}{@const initialTagStyle = untrack(() => !renderTag ? serializeSelectStyle(semantics.styles.item) : undefined)}<div class={`${prefix}-content-item`}
            style:opacity={hidden ? 0 : 1} style:height={hidden ? 0 : undefined}
            style:overflow-y={hidden ? 'hidden' : undefined} style:order={responsiveTags ? index : undefined}
            style:pointer-events={hidden ? 'none' : undefined} style:position={hidden ? 'absolute' : undefined}
            data-select-tag={responsiveTags || undefined} aria-hidden={hidden || undefined} inert={hidden}>{#snippet componentTagLabel()}<RenderContent value={getSelectTagText(tag.label, maxTagTextLength) as RenderEmptyContent} />{/snippet}<span data-ant-select-selection-item={!renderTag || undefined}
              data-ant-select-selection-item-disabled={!renderTag && (resolvedDisabled || tag.disabled) || undefined}
              class={!renderTag ? [`${prefix}-selection-item`, semantics.classes.item,
                (resolvedDisabled || tag.disabled) && `${prefix}-selection-item-disabled`] : undefined}
              style={initialTagStyle} {...selectStyleAttributes(!renderTag ? semantics.styles.item : undefined)}
              {@attach selectStyle(() => !renderTag ? semantics.styles.item : undefined)}
              title={renderTag ? undefined : selectValueTitle(tag)}
              data-select-custom-tag={renderTag ? '' : undefined}
              role="presentation" onmousedown={renderTag ? handleCustomTagMouseDown : undefined}
              {@attach node => connectTagElement(node, tag.value)}>{#if renderTag}{@render customTag({
                  label: componentTagLabel, value: tag.value, index, disabled: tag.disabled,
                  closable: !resolvedDisabled && !tag.disabled,
                  onClose: componentTagClose(tag), isMaxTag: false
                }, tag.label)}{:else}{@const initialItemContentStyle = untrack(() => serializeSelectStyle(semantics.styles.itemContent))}<span class={[`${prefix}-selection-item-content`, semantics.classes.itemContent]}
                  style={initialItemContentStyle} {...selectStyleAttributes(semantics.styles.itemContent)}
                  {@attach selectStyle(() => semantics.styles.itemContent)}>{@render componentTagLabel()}</span>{#if !resolvedDisabled && !tag.disabled}{@const initialRemoveStyle = untrack(() => serializeSelectStyle(semantics.styles.itemRemove))}{@const tagIcon = resolveSelectRemoveIcon(removeIcon, config.select?.removeIcon, removeGlyph)}<button type="button" data-ant-select-selection-item-remove
                    class={[`${prefix}-selection-item-remove`, semantics.classes.itemRemove]}
                    style={initialRemoveStyle} {...selectStyleAttributes(semantics.styles.itemRemove)}
                    {@attach selectStyle(() => semantics.styles.itemRemove)}
                    aria-label={`${config.locale.removeText ?? ruRU.removeText} ${selectValueText(tag.label) || tag.value}`}
                    onmousedown={event => {
                      event.preventDefault();
                      event.stopPropagation();
                    }}
                    onclick={event => {
                      event.stopPropagation();
                      remove(tag.value, false);
                    }}>{#if tagIcon.fallback}<span class={selectRemoveFallbackClass(prefix, semantics.classes.itemRemove)}><RenderContent value={tagIcon.content} /></span>{:else}<RenderContent value={tagIcon.content} />{/if}</button>{/if}{/if}</span></div>{/each}{#if tagOverflow.omitted.length || responsiveTags && tags.length}{@const hidden = componentResponsive
            ? !componentOverflow?.restReady || !tagOverflow.omitted.length : responsiveTags && !tagOverflow.omitted.length}{@const initialRestStyle = untrack(() => !renderTag ? serializeSelectStyle(semantics.styles.item) : undefined)}<div class={[`${prefix}-content-item`, `${prefix}-content-item-rest`]}
            style:opacity={hidden ? 0 : 1} style:height={hidden ? 0 : undefined}
            style:overflow-y={hidden ? 'hidden' : undefined}
            style:order={responsiveTags ? hidden ? Number.MAX_SAFE_INTEGER
              : (componentOverflow?.omittedStart ?? tagOverflow.visible.length) - 1 : undefined}
            style:pointer-events={hidden ? 'none' : undefined} style:position={hidden ? 'absolute' : undefined}
            data-select-rest={responsiveTags || undefined} aria-hidden={hidden || undefined} inert={hidden}><span data-ant-select-selection-item={!renderTag || undefined}
              title={renderTag ? undefined : tagPlaceholderTitle}
              class={!renderTag ? [`${prefix}-selection-item`, semantics.classes.item] : undefined}
              style={initialRestStyle} {...selectStyleAttributes(!renderTag ? semantics.styles.item : undefined)}
              {@attach selectStyle(() => !renderTag ? semantics.styles.item : undefined)}
              data-select-custom-tag={renderTag ? '' : undefined}
              role="presentation" onmousedown={renderTag ? handleCustomTagMouseDown : undefined}>{#if renderTag}{@render customTagSummary()}{:else}{@const initialRestContentStyle = untrack(() => serializeSelectStyle(semantics.styles.itemContent))}<span class={[`${prefix}-selection-item-content`, semantics.classes.itemContent]}
                  style={initialRestContentStyle} {...selectStyleAttributes(semantics.styles.itemContent)}
                  {@attach selectStyle(() => semantics.styles.itemContent)}>{@render restLabel()}</span>{/if}</span></div>{/if}<div class={[`${prefix}-content-item`, `${prefix}-content-item-suffix`]}
          bind:this={componentInputSuffix} style:opacity={1}
          style:order={responsiveTags ? (componentOverflow?.omittedStart ?? 1) - 1 : undefined}><SelectComponent component={inputSlot} context={inputContext} /></div></div>{:else}<div data-ant-select-content
      data-select-source-empty-input={multiple && !selectedValues.length && !leading && semantics.sourceControlColors || undefined}
      data-select-value-layer={selectedLayer || undefined}
      data-select-value-has-content={selectedHasValue || undefined}
      data-select-value-search={hasSingleQuery || undefined}
      class={[`${prefix}-content`, selectedLayer && selectedHasValue && `${prefix}-content-has-value`,
        selectedLayer && hasSelectedStyle && `${prefix}-content-has-option-style`,
        hasSingleQuery && `${prefix}-content-has-search-value`, semantics.classes.content]}
      style={initialContentStyle} {...selectStyleAttributes(semantics.styles.content)} {@attach selectStyle(() => semantics.styles.content)}
      title={hasSelectedStyle ? undefined : selectedTitle}
      bind:this={contentElement}>{#if intrinsicWidth && !selectedLayer}<span class="intrinsic-label" aria-hidden="true">{#if selected}<RenderContent value={selected.label as RenderEmptyContent} />{:else}{selectValueText(placeholder)}{/if}</span>{/if}{#if !selected && !selectedValues.length && (!multiple || !nativeEditorQuery)}{@const initialPlaceholderStyle = untrack(() => serializeSelectStyle(mergeSelectStyle(nativeEditorQuery ? { visibility: 'hidden' } : undefined, semantics.styles.placeholder)))}<div data-ant-select-placeholder class={[`${prefix}-placeholder`, semantics.classes.placeholder]} style={initialPlaceholderStyle} {...selectStyleAttributes(mergeSelectStyle(nativeEditorQuery ? { visibility: 'hidden' } : undefined, semantics.styles.placeholder))} {@attach selectStyle(() => mergeSelectStyle(nativeEditorQuery ? { visibility: 'hidden' } : undefined, semantics.styles.placeholder))} aria-hidden={placeholderAriaHidden}><RenderContent value={placeholder} /></div>{/if}{#if selectedLayer && selected}
        {@const initialSelectedStyle = untrack(() => serializeSelectStyle(mergeSelectStyle(
          hasSelectedStyle && hasSingleQuery ? { visibility: 'hidden' } : undefined, selectedStyle)))}
        <div data-ant-select-value class={[hasSelectedStyle && `${prefix}-content-value`, selectedClass]}
          style={initialSelectedStyle}
          {...selectStyleAttributes(mergeSelectStyle(
            hasSelectedStyle && hasSingleQuery ? { visibility: 'hidden' } : undefined, selectedStyle))} {@attach selectStyle(() => mergeSelectStyle(
            hasSelectedStyle && hasSingleQuery ? { visibility: 'hidden' } : undefined, selectedStyle))} title={hasSelectedStyle ? selectedTitle : undefined}>
          <RenderContent value={selected.label as RenderEmptyContent} />
        </div>{/if}{#if multiple}
        {#each tagView.tags as tag, index (tag.value)}
          {@const hidden = responsiveTags && !visibleTagKeys.has(tag.value)}
          {@const initialTagStyle = untrack(() => !renderTag ? serializeSelectStyle(semantics.styles.item) : undefined)}
          {#snippet tagLabel()}<RenderContent value={getSelectTagText(tag.label, maxTagTextLength) as RenderEmptyContent} />{/snippet}
          <span data-ant-select-selection-item={!renderTag || undefined}
            data-ant-select-selection-item-disabled={!renderTag && (resolvedDisabled || tag.disabled) || undefined}
            class={[
              renderTag ? 'custom-tag' : `${prefix}-selection-item`,
              hidden && 'measure-tag',
              !renderTag && semantics.classes.item,
              !renderTag && (resolvedDisabled || tag.disabled) && `${prefix}-selection-item-disabled`
            ]} style={initialTagStyle}
            {...selectStyleAttributes(!renderTag ? semantics.styles.item : undefined)} {@attach selectStyle(() => !renderTag ? semantics.styles.item : undefined)}
            title={renderTag ? undefined : selectValueTitle(tag)} data-select-tag={responsiveTags || undefined}
            data-select-custom-tag={renderTag ? '' : undefined}
            role="presentation" onmousedown={renderTag ? handleCustomTagMouseDown : undefined}
            aria-hidden={hidden || undefined} inert={hidden}
            {@attach node => connectTagElement(node, tag.value)}>
            {#if renderTag}
              {@render customTag({
                label: tagLabel, value: tag.value, index, disabled: tag.disabled,
                closable: !resolvedDisabled && !tag.disabled,
                onClose: event => {
                  event?.stopPropagation();
                  remove(tag.value, false);
                }, isMaxTag: false
              }, tag.label)}
            {:else}
              {@const initialItemContentStyle = untrack(() => serializeSelectStyle(semantics.styles.itemContent))}
              <span class={[`${prefix}-selection-item-content`, semantics.classes.itemContent]} style={initialItemContentStyle} {...selectStyleAttributes(semantics.styles.itemContent)} {@attach selectStyle(() => semantics.styles.itemContent)}>{@render tagLabel()}</span>{#if !resolvedDisabled && !tag.disabled}{@const initialRemoveStyle = untrack(() => serializeSelectStyle(semantics.styles.itemRemove))}{@const tagIcon = resolveSelectRemoveIcon(removeIcon, config.select?.removeIcon, removeGlyph)}<button type="button" data-ant-select-selection-item-remove class={[`${prefix}-selection-item-remove`, semantics.classes.itemRemove]} style={initialRemoveStyle} {...selectStyleAttributes(semantics.styles.itemRemove)} {@attach selectStyle(() => semantics.styles.itemRemove)} aria-label={`${config.locale.removeText
                ?? ruRU.removeText} ${selectValueText(tag.label) || tag.value}`} onmousedown={(event) => event.preventDefault()} onclick={() => remove(tag.value)}>{#if tagIcon.fallback}<span class={selectRemoveFallbackClass(prefix, semantics.classes.itemRemove)}><RenderContent value={tagIcon.content} /></span>{:else}<RenderContent value={tagIcon.content} />{/if}</button>{/if}
            {/if}
          </span>{/each}{#if tagOverflow.omitted.length || responsiveTags && tags.length}
          {@const initialRestStyle = untrack(() => !renderTag ? serializeSelectStyle(semantics.styles.item) : undefined)}
          <span data-ant-select-selection-item={!renderTag || undefined}
            class={[`${prefix}-selection-overflow-item-rest`,
              renderTag ? 'custom-tag' : `${prefix}-selection-item`,
              !renderTag && semantics.classes.item,
              !tagOverflow.omitted.length && 'measure-tag']}
            style={initialRestStyle}
            {...selectStyleAttributes(!renderTag ? semantics.styles.item : undefined)} {@attach selectStyle(() => !renderTag ? semantics.styles.item : undefined)}
            title={renderTag ? undefined : tagPlaceholderTitle}
            data-select-rest={responsiveTags || undefined}
            data-select-custom-tag={renderTag ? '' : undefined}
            role="presentation" onmousedown={renderTag ? handleCustomTagMouseDown : undefined}
            aria-hidden={!tagOverflow.omitted.length || undefined} inert={!tagOverflow.omitted.length}>
            {#if renderTag}{@render customTagSummary()}{:else}{@const initialRestContentStyle = untrack(() => serializeSelectStyle(semantics.styles.itemContent))}<span class={[`${prefix}-selection-item-content`, semantics.classes.itemContent]} style={initialRestContentStyle} {...selectStyleAttributes(semantics.styles.itemContent)} {@attach selectStyle(() => semantics.styles.itemContent)}>{@render restLabel()}</span>{/if}
          </span>{/if}{/if}{#if inputSlot && inputContext}<SelectComponent component={inputSlot} context={inputContext} />{:else}<input
        {...nativeAttributes}
        {...selectEditorAutofocusAttributes(editorAutoFocus)}
        {...tabIndex !== undefined ? { tabindex: editorTabIndex } : {}}
        bind:this={defaultControl}
        id={controlId}
        data-ant-select-input class={[`${prefix}-input`, semantics.classes.input]}
        data-ant-select-semantic-color={semantics.sourceControlColors || undefined}
        style={initialInputStyle} {...selectStyleAttributes(semantics.styles.input)} {@attach attachInputStyle}
        type="text"
        role="combobox"
        aria-expanded={expanded}
        aria-busy={loading || undefined}
        aria-controls={expanded && (!customPopup || menuElement) ? `${controlId}_list` : undefined}
        aria-activedescendant={expanded && (!customPopup || menuElement) && activeIndex >= 0
            ? `${controlId}_list_${activeIndex}`
            : undefined}
        aria-autocomplete={canSearch ? 'list' : 'none'}
        aria-invalid={field?.invalid || resolvedStatus === 'error'
            || attributes['aria-invalid']
            || undefined}
        aria-required={attributes.required || field?.required || undefined}
        aria-describedby={[attributes['aria-describedby'], field?.describedBy].filter(
            Boolean
          ).join(
            ' '
          )
            || undefined}
        autocomplete="off"
        readonly={isReadOnly}
        inputmode={attributes.inputmode
            ?? (multiple && !canSearch
              ? 'none'
              : undefined)}
        required={multiple || selectedRaw !== undefined && selectedLabelScope && selectedText === ''
          ? false : attributes.required}
        disabled={resolvedDisabled}
        value={multiple || showSingleQuery ? nativeEditorQuery : selectedText}
        placeholder={editorPlaceholder}
        onkeydown={handleKeydown}
        onbeforeinput={handleBeforeInput}
        oninput={handleInput}
        onpaste={handlePaste}
        oncompositionstart={handleCompositionStart}
        oncompositionend={handleCompositionEnd}
        onmousedown={handleMouseDown}
        onclick={handleClick}
        onblur={handleBlur}
        onfocus={handleFocus}
      />{/if}
    </div>{/if}{#if resolvedSuffix.visible}<span class={['suffix', `${prefix}-suffix`, loading && `${prefix}-suffix-loading`, semantics.classes.suffix]} style={initialSuffixStyle} {...selectStyleAttributes(semantics.styles.suffix)} {@attach selectStyle(() => semantics.styles.suffix)} {...{ onmousedown: suffixMouseDown }}><RenderContent value={resolvedSuffix.content} />{#if resolvedSuffix.appendFeedback && feedback.icon}<FormFeedbackIcon descriptor={feedback.icon} />{/if}</span>{/if}{#if showClear}{@const initialClearStyle = untrack(() => serializeSelectStyle(semantics.styles.clear))}<button type="button" class={['clear', componentTheme.className && `${prefix}-clear`, semantics.classes.clear]} style={initialClearStyle} {...selectStyleAttributes(semantics.styles.clear)} {@attach selectStyle(() => semantics.styles.clear)} aria-label={clearIcon.label} onmousedown={handleClearMouseDown} onkeydown={handleClearKeyDown} onclick={handleClearSelection}><RenderContent value={clearIcon.content} /></button>{/if}
  </div>
  {#if !inputSlot && (name ?? field?.name)}
    {#if multiple}
      {#each selectedValues as item (item)}<input type="hidden" name={name ?? field?.name} value={item} disabled={resolvedDisabled} form={attributes.form} />{/each}
    {:else}
      <input type="hidden" name={name ?? field?.name} value={selectedRaw ?? ''} disabled={resolvedDisabled} form={attributes.form} />
    {/if}
  {/if}
  {@render componentPopup()}
</div>{/if}

{#snippet componentPopup()}
  {#if popupView.present}
    {@const initialPopupStyle = untrack(() => popupStyle.initialStyle())}
    <div
      bind:this={list}
      {...popupPortalAttributes}
      data-ant-select-dropdown data-ant-select-prefix={prefix} data-ant-select-root-prefix={rootPrefix}
      data-ant-select-popup-motion
      data-ant-select-component-popup={rootSlot || inputSlot ? '' : undefined}
      data-ant-select-source-popup={Boolean(componentTheme.className) && filtered.length > 0 || undefined}
      data-ant-select-custom-popup={customPopup || undefined}
      popover="manual" onclick={handlePopupClick}
      hidden={!popupVisible || !shown}
      dir={direction}
      class={[`popup ${prefix}-dropdown`, componentTheme.className && 'ant-select-css-var',
        componentTheme.className && filtered.length > 0 && `${prefix}-source-popup`,
        componentTheme.className && direction === 'rtl' && `${prefix}-dropdown-rtl`,
        popupPlacement && `${prefix}-dropdown-placement-${popupPlacement}`,
        popupMotionState.className, !popupVisible && `${prefix}-dropdown-hidden`,
        componentTheme.className, semantics.classes.popup.root, rootClassName]} style={initialPopupStyle}
      {...selectStyleAttributes(popupRootStyle)} {@attach popupStyle.attach}
      {@attach popupMotion.attach}
      {@attach portal}
      aria-busy={loading || undefined}
      onfocusout={handleListFocusOut}
      aria-label={listLabel}
    >
      <SelectPopupContent value={popupView.content} origin={originMenu} active={expanded} isolate={Boolean(popupRender)} />
    </div>
  {/if}
{/snippet}
