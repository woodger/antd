<script lang="ts" generics="DateType extends object">
  import '../style/base.css';
  import './date-picker.css';
  // Coordinates both editors, the draft range, and the calendar panels. Committing a range is
  // separate from navigation.
  import { onDestroy, onMount, tick, untrack } from 'svelte';
  import type { PickerDateOperations } from './picker-date-operations.engine';
  import type {
    RangePickerInfo, RangePickerMode, RangePickerPreset, RangePickerProps, RangePickerValue
  } from './range-picker.types';
  import type {
    DatePickerCalendarMode, DatePickerFocusEvent, DatePickerMode, DatePickerTimeConfig
  } from './date-picker.types';
  import {
    createRangeInteraction,
    type RangeInteractionSource,
    type RangeInteractionSubmit
  } from './range-picker-interaction.engine';
  import { createRangePickerEngine, rangePair, rangeFlags, rangeFrom } from './range-picker.engine';
  import { createDatePickerEngine, pickerFormats, nextPickerPanelMode } from './date-picker.engine';
  import { normalizePickerFieldFormat } from './picker-mask.engine';
  import { createPickerMaskInput, type PickerMaskSharedKey } from './picker-mask-input.model.svelte.js';
  import {
    createPickerEditor, isPickerInput, isPickerInputEvent, pickerEditorMaskEvents,
    pickerEditorServerAutofocus, pickerEditorSize, pickerInputNeedsHelp, usePickerEditorAutofocus,
    type PickerEditorEvent
  } from './picker-editor.model.svelte.js';
  import type { DatePickerEditorAttributes, DatePickerPanelContext } from './picker-components.types';
  import { createPickerPanelEngine, pickerPanelClock, pickerPanelSlot } from './picker-panel.engine';
  import { createPickerPanelUpdates, type PickerPanelUpdateSource } from './picker-panel-updates';
  import { datePickerEnUS } from './date-picker.locale';
  import { getRangePickerPlaceholder, mergeTimePickerLocale } from './picker-locale.engine';
  import { useConfig } from '../config-provider/config-context';
  import { getPickerPrefixCss } from './picker-prefix.engine';
  import { useRuntimeStyles, useToken } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { useVariant } from '../config-provider/variant.svelte';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useZIndex } from '../popup/z-index-context.svelte';
  import { useForm, useFormField } from '../form/form-context';
  import { useFormItemStatusContext } from '../form/form-item-status';
  import { useFormFeedback } from '../form/form-feedback-context';
  import FormFeedbackIcon from '../form/FormFeedbackIcon.svelte';
  import { useCompact } from '../space/space-compact-context';
  import { compactClasses } from '../space/space-compact.engine';
  import { getPopupActiveElement } from '../popup/popup.dom';
  import { handlePopupClick } from '../popup/popup-ownership.dom';
  import { createPopupOpenState } from '../popup/popup-open.model.svelte';
  import {
    createPickerPanelRender, createPickerPopup, focusPickerPanel, keepPickerEditorFocus, pickerBlurredAuthoredControl,
    pickerPopupMotionName, pickerSelectorEventPath, preservePickerPanelFocus,
    restoreDisabledPickerPanelFocus, retainPickerPanelView, retainPickerRenderValue,
    retainPickerReplacementFocus
  } from './picker-popup.model.svelte.js';
  import { isPickerFocusWithin } from './picker-popup.dom';
  import NoCompactStyle from '../space/NoCompactStyle.svelte';
  import RenderContent from '../RenderContent.svelte';
  import PickerConfirmButton from './PickerConfirmButton.svelte';
  import PickerEditor from './PickerEditor.svelte';
  import PickerPanelReplacement from './PickerPanelReplacement.svelte';
  import DatePickerCalendar from './DatePickerCalendar.svelte';
  import DatePickerTimePanel from './DatePickerTimePanel.svelte';
  import { createPickerTimeScrollMemory } from './picker-time-scroll.model.svelte';
  import FeedbackIcon from '../icon/FeedbackIcon.svelte';
  import OutlinedIcon from '../icon/OutlinedIcon.svelte';
  import PickerTimePanel from './PickerTimePanel.svelte';
  import {
    createTimePickerEngine, datePickerClock, timePickerFormats, timePickerLang
  } from './time-picker.engine';
  import {
    createTimeRangePickerEngine, timeRangeClock, type TimeRangeInputParser
  } from './time-range-picker.engine';
  import { timeRangeSemantic } from './time-range-picker-semantic.engine';
  import { datePickerSemantic } from './date-picker-semantic.engine';
  import { pickerRootStyle } from './picker-style.engine';
  import type { TimeRangePickerRuntimeProps } from './time-range-picker.types';
  import { connectRangePickerPopup } from './range-picker-popup.dom';

  type DateRangeRestrictions = Pick<
    RangePickerProps<DateType>, 'minDate' | 'maxDate' | 'disabledDate' | 'disabledTime'
  > & { showTime: boolean; locale: string; };
  type RangeTextSettings = { locale: string; formats: typeof formats; };
  type RangePanelSnapshot = {
    index: number;
    previous: [DateType, DateType];
    modes: RangePickerMode;
  };
  type RangePanelSelection = {
    offset?: number;
    nextMode?: DatePickerMode;
    authored?: boolean;
  };

  let {
    dateOperations,
    pickerCallbackOwner,
    parseTimeInput,
    time,
    dateProps,
    rootTimeProps,
    clockFormat,
    value,
    defaultValue,
    disabled,
    allowEmpty = false,
    order = true,
    id,
    name,
    placeholder,
    showTime: providedShowTime = false,
    picker = 'date',
    mode: providedMode,
    showWeek,
    format,
    disabledDate,
    disabledTime,
    minDate,
    maxDate,
    defaultPickerValue,
    pickerValue,
    open,
    defaultOpen = false,
    needConfirm,
    showNow,
    allowClear,
    autoFocus,
    tabIndex,
    autoComplete,
    inputReadOnly,
    preserveInvalidOnBlur = false,
    onChange,
    onCalendarChange,
    onOk,
    onClear,
    onPickerValueChange,
    onOpenChange,
    onPanelChange,
    onFocus,
    onBlur,
    onKeyDown,
    onClick,
    onMouseDown,
    onMouseEnter,
    onMouseLeave,
    onclick,
    onfocus,
    onblur,
    onkeydown,
    renderExtraFooter,
    cellRender,
    components,
    prevIcon,
    nextIcon,
    superPrevIcon,
    superNextIcon,
    panelRender,
    separator,
    presets,
    previewValue = 'hover',
    placement,
    popupAlign,
    builtinPlacements,
    size,
    status,
    prefix: prefixContent,
    suffixIcon,
    variant,
    locale,
    class: className = '',
    rootClassName = '',
    prefixCls,
    classNames,
    styles,
    getPopupContainer,
    style,
    nativeElement = $bindable(),
    startInput = $bindable(),
    endInput = $bindable(),
    ...rawAttributes
  }: RangePickerProps<DateType> & {
    dateOperations: PickerDateOperations<DateType>;
    pickerCallbackOwner: () => object;
    parseTimeInput?: TimeRangeInputParser<DateType>;
    time?: TimeRangePickerRuntimeProps<DateType>;
    dateProps?: RangePickerProps<DateType>;
    rootTimeProps?: TimeRangePickerRuntimeProps<DateType>;
    clockFormat?: string;
  } = $props();
  const callbackOwner = untrack(() => pickerCallbackOwner());
  const dates = untrack(() => dateOperations);
  const { generateConfig: adapter, fields } = dates;
  const dateEngine = createDatePickerEngine(dates);
  const {
    pickerCalendarValue, pickerDateWithCalendar, samePickerPanelValue, offsetPickerPanel,
    samePickerPanel, formatPicker, parsePicker,
    pickerDateDisabled, pickerTimeDisabled, validPickerTime
  } = dateEngine;
  const { sameRange, orderedRange, validRange } = createRangePickerEngine(dates, dateEngine);
  const {
    pickerPanelHoverRange, pickerPanelOutsideBounds, pickerPanelSelectionDate, samePickerPanelPeriod
  } = createPickerPanelEngine(dates, dateEngine);
  const timeEngine = createTimePickerEngine(dates, dateEngine);
  const { timePickerSameValue, timePickerDateDisabled } = timeEngine;
  const { parseAdapterTimeRangeInput, sameTimeRange, timeRangeInvalid, validTimeRange } =
    createTimeRangePickerEngine(dates, dateEngine, timeEngine);

  const config = useConfig();
  const tokens = useToken();
  const { transitionName: _transitionName, ...attributes } = $derived(rawAttributes);
  let prefix = $derived(config.getPrefixCls('picker', prefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getPickerPrefixCss(prefix, rootPrefix));
  const variantContext = useVariant('rangePicker', () => ({
    variant
  }));
  const componentTheme = useComponentTheme('DatePicker');
  const layer = useZIndex('popup');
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
  const generatedId = $props.id();
  const popupId = `ant-range-picker-${generatedId}`;
  const initial = untrack(() => rangePair(defaultValue));
  let internalValue = $state.raw<RangePickerValue<DateType>>(initial);
  let committed = $derived(value === undefined ? internalValue : rangePair(value));
  let semanticDisabled = $derived(
    disabled ?? field?.disabled ?? form?.disabled ?? config.componentDisabled
  );
  let blocked = $derived(rangeFlags(semanticDisabled));
  let empty = $derived(rangeFlags(allowEmpty));
  let showTime = $derived(time || picker === 'date' ? providedShowTime : false);
  let confirm = $derived(needConfirm ?? Boolean(showTime));
  const openState = createPopupOpenState(() => open ?? undefined, untrack(() => defaultOpen));
  let destroyed = false;
  let publishingOwnerAction = false;
  let closeRevision = 0;
  onDestroy(() => { destroyed = true; });
  const panelUpdates = createPickerPanelUpdates(() => !destroyed);
  let visible = $derived(openState.value && !blocked.every(Boolean));
  let committedOpenRequest = untrack(captureOpenRequest);
  $effect(() => { committedOpenRequest = captureOpenRequest(); });

  let lang = $derived(
    { ...datePickerEnUS.lang, ...config.locale.datePicker?.lang, ...locale?.lang }
  );
  let clockSettings = $derived.by(() => {
    const config = typeof showTime === 'object' ? showTime : {};
    const { defaultOpenValue, disabledTime, ...options } = config;
    return { options, templates: defaultOpenValue };
  });
  let formats = $derived(time ? timePickerFormats(time, lang)
    : pickerFormats({ format, picker, showTime: showTime && clockSettings.options }, lang));
  let committedBlur = untrack(captureEditorBlur);
  $effect(() => { committedBlur = captureEditorBlur(); });
  let maskFormat = $derived(normalizePickerFieldFormat<DateType>(time ? time.format : format, '').mask);
  let firstFormat = $derived(formats[0]);
  let readOnly = $derived(typeof firstFormat === 'function'
    || (inputReadOnly ?? (attributes.readonly || formats.length === 0)));
  let calendar = $state.raw<RangePickerValue<DateType>>(
    untrack(() => value === undefined ? [...initial] : rangePair(value))
  );
  let submit = $state.raw<RangePickerValue<DateType>>(untrack(() => [...calendar]));
  let texts = $state<[string, string]>(untrack(() => dateTexts(calendar)));
  // An editor can keep its parsed input after the calendar draft is reset.
  // Undefined denotes formatted calendar text, and null denotes an unsuccessful parse.
  let parsedInputs = $state.raw<[
    DateType | null | undefined, DateType | null | undefined
  ]>([undefined, undefined]);
  let revision = $state(0);
  const interaction = createRangeInteraction<DateType>({
    fieldCount: () => blocked.filter(item => !item).length,
    needConfirm: () => confirm,
    allowEmpty: () => empty,
    getCalendarValue: () => calendar,
    triggerCalendarChange: (index, next, source) => {
      const copy: RangePickerValue<DateType> = [...calendar];
      copy[index] = next;
      changeCalendar(copy, source);
    },
    isMounted: () => !destroyed,
    flushSubmit: submitField,
    resetValue: index => {
      if (index === undefined) {
        restoreCommittedRange(editorKeySnapshot?.kind === 'escape' ? 'esc' : undefined);
      }
      else {
        const copy: RangePickerValue<DateType> = [...calendar];
        copy[index] = committed[index];
        changeCalendar(copy);
        const next: RangePickerValue<DateType> = [...submit];
        next[index] = committed[index];
        submit = next;
      }
    }
  });
  let active = $derived.by(() => {
    void revision;
    return interaction.activeIndex;
  });
  // Focusing the requested editor revises the range without repeating the focus request.
  let requestedClockFocus = $derived.by(() => {
    void revision;
    return time && interaction.forceFocus ? interaction.currentIndex : null;
  });
  let clock = $derived.by((): DatePickerTimeConfig<DateType> => {
    if (time) {
      const options = clockFormat === undefined ? time : { ...time, format: clockFormat };
      return timeRangeClock(options, lang, active);
    }

    const { options, templates } = clockSettings;
    return datePickerClock({
      format,
      showTime: { ...options, defaultOpenValue: templates?.[active] }
    }, lang);
  });
  let timeFormat = $derived(
    clock.format ?? (typeof formats[0] === 'string' ? formats[0] : 'HH:mm:ss')
  );
  let panelLocale = $derived(timePickerLang(typeof showTime === 'object' ? showTime : {}, lang));
  let secondPanelLocale = $derived({ ...panelLocale });
  let timeLocale = $derived(time ? timePickerLang(time, lang) : undefined);
  let cellRange = $derived<'start' | 'end'>(active === 1 ? 'end' : 'start');
  let focused = $state(false);
  let shown = $state(false);
  let rootElement = $state<HTMLDivElement>();
  let nativeStart = $state<HTMLInputElement>();
  let nativeEnd = $state<HTMLInputElement>();
  const customInputs = [0, 1].map(index => createPickerEditor(
    node => maskInputs[index].attach(node, true)
  ));
  let startElement = $derived(components?.input ? customInputs[0].element : nativeStart);
  let endElement = $derived(components?.input ? customInputs[1].element : nativeEnd);
  let firstEnabledEditor = $derived(blocked.findIndex(item => !item));
  usePickerEditorAutofocus(() => startElement, () => editorAutofocus(0));
  usePickerEditorAutofocus(() => endElement, () => editorAutofocus(1));
  let popup = $state<HTMLDivElement>();
  let popupWrapper = $state<HTMLDivElement>();
  let panelContainer = $state<HTMLDivElement>();
  let rangeArrow = $state<HTMLDivElement>();
  let startField = $state<HTMLDivElement>();
  let endField = $state<HTMLDivElement>();
  let rangePosition = $state({ arrow: 0, offset: 0 });
  let now = $state.raw(untrack(() => adapter.getNow()));
  let panels = $state.raw<[DateType, DateType]>(untrack(() => {
    const base = initialPanel(0);
    return [base, initialPanel(1)];
  }));
  let view = $derived(panelValues()[active]);
  let datePanelValue = $derived(pickerCalendarValue(view, clock.defaultOpenValue));
  let terminalMode = $derived(time ? 'time' as const : picker);
  let localModes = $state.raw<RangePickerMode>(untrack(() => [terminalMode, terminalMode]));
  let authoredModes = $state.raw<RangePickerMode>();
  let mode = $derived(providedMode?.[active] ?? authoredModes?.[active] ?? localModes[active]);
  let replacementMode = $derived(pickerPanelSlot(mode, Boolean(showTime)));
  let panelReplacement = $derived(components?.[replacementMode]);
  let navigationIcons = $derived({ prevIcon, nextIcon, superPrevIcon, superNextIcon });
  const panelReference = $derived.by(() => {
    // Triggered fields can change without switching the active endpoint.
    void revision;
    return from();
  });
  const calendarRestrictions = $derived({
    minDate, maxDate, disabledDate: time ? replacementDisabled : capturePanelDisabled()
  });
  let multiplePanels = $derived(!showTime && mode === picker);
  const panelFocus = preservePickerPanelFocus(() => ({
    popup, mode, date: dates.formatKey(view, 'YYYY-MM-DD', lang.locale),
    enabled: !time || providedMode !== undefined,
    editor: active === 1 ? endElement : startElement
  }));
  retainPickerReplacementFocus(() => ({
    popup, panel: panelReplacement, count: multiplePanels ? 2 : 1, prefix
  }));
  let periodPlaceholder = $derived(getRangePickerPlaceholder(lang, picker));
  let showCurrent = $derived(Boolean(showNow && (mode === 'date' || time && mode === 'time')));
  let hover = $state.raw<DateType | null>(null);
  let presetHover = $state.raw<RangePickerValue<DateType> | null>(null);
  let displayRange = $derived.by((): RangePickerValue<DateType> => {
    const pair: RangePickerValue<DateType> = [...(presetHover ?? calendar)];
    if (!presetHover && hover && previewValue)
      pair[active] = hover;
    return pair[0] && pair[1] && dates.isAfter(pair[0], pair[1]) ? [pair[1], pair[0]] : pair;
  });
  let periodWeakHover = $derived(picker !== 'date' && !!hover
    && !calendar[active ^ 1] && !dates.sameValue(calendar[active], committed[active]));
  let calendarRange = $derived(picker === 'date' ? displayRange : periodWeakHover ? undefined
    : [displayRange[0] ?? displayRange[1], displayRange[1] ?? displayRange[0]] as RangePickerValue<DateType>);
  const readPanelView = retainPickerPanelView(() => visible, () => {
    const clockEditor = Boolean(time);
    const withTime = Boolean(showTime);
    const dateTime = !clockEditor && (mode === 'time' || withTime && mode === 'date');
    const selected = pickerPanelSelectionDate(calendar[active]) ?? null;

    return {
      picker,
      mode,
      controlledMode: providedMode !== undefined,
      direction: config.direction,
      now,
      date: view,
      selected,
      range: calendarRange,
      hovered: periodWeakHover ? hover : undefined,
      cellRange,
      clockEditor,
      clockValue: clockEditor ? selected ?? clock.defaultOpenValue ?? null : null,
      timeTemplate: clock.defaultOpenValue,
      dateTimeValue: dateTime ? selected ?? datePanelValue : view,
      dateTime,
      withTime,
      multiplePanels,
      calendarRestrictions,
      showWeek,
      navigationIcons,
      panelLocale,
      secondPanelLocale,
      timeLocale,
      clock,
      timeFormat,
      presets,
      confirm,
      showCurrent,
      cellRender,
      timeCellRender: time?.cellRender,
      renderExtraFooter: time ? time.renderExtraFooter : renderExtraFooter,
      panelRender: time ? time.panelRender : panelRender,
      panelReplacement,
      replacementMode
    };
  });
  let renderedPanel = $derived(readPanelView());
  const authoredPanel = createPickerPanelRender(
    () => renderedPanel, () => renderedPanel.clockEditor ? timePanelLayout : datePanelLayout
  );
  const panelTimeRestriction = $derived.by(capturePanelTimeRestriction);
  const readPanelTimeRestriction = retainPickerRenderValue(() => visible, () => panelTimeRestriction);
  const readFirstReplacementContext = retainPickerRenderValue(
    () => visible, () => replacementContext(0)
  );
  const readSecondReplacementContext = retainPickerRenderValue(
    () => visible, () => replacementContext(1)
  );
  const readConfirmDisabled = retainPickerRenderValue(() => visible, () => {
    if (!time) {
      return !canConfirmDate();
    }

    const selected = calendar[active] ?? clock.defaultOpenValue;
    return !selected || invalid(selected, active);
  });
  const readPanelContainer = retainPickerRenderValue(() => visible, () => ({
    className: semantic?.classes.popup.container,
    style: semantic?.styles.popup.container
  }));
  let editorKeySnapshot = $state.raw<{
    kind: 'confirm' | 'escape';
    texts: [string, string];
    invalid: (boolean | undefined)[];
  }>();
  let displayedTexts = $derived.by(() => {
    if (editorKeySnapshot) {
      return editorKeySnapshot.texts;
    }

    if (presetHover) {
      return dateTexts(presetHover);
    }

    const pair: [string, string] = [...texts];
    if (hover && previewValue)
      pair[active] = formatPicker(hover, lang.locale, formats);
    return pair;
  });
  const maskInputs = [0, 1].map(index => createPickerMaskInput(() => ({
    text: displayedTexts[index], mask: maskFormat, active: active === index,
    helped: Boolean(presetHover || previewValue && hover && active === index),
    readOnly, preserveInvalidOnBlur,
    validateText: next => !!parseFieldInput(next, calendar[index]),
    acceptInput: next => inputChange(index, next, true),
    onHelp: completeEditorOpen
  })));
  const maskEvents = maskInputs.map(mask => pickerEditorMaskEvents(mask, () => attributes));
  $effect(() => { for (const input of maskInputs) input.sync(); });
  let bar = $state({ left: 0, width: 0 });
  let actualPlacement = $derived(
    placement ?? (config.direction === 'rtl' ? 'bottomRight' : 'bottomLeft')
  );
  let alignedPlacement = $state<string>();
  let popupPlacement = $derived(shown ? alignedPlacement
    : `bottom${actualPlacement.endsWith('Right') ? 'Right' : 'Left'}`);
  let resolvedSize = $derived(size ?? compact?.size ?? config.componentSize);
  let resolvedStatus = $derived((time ? time.status : status)
    || ('status' in itemStatus ? itemStatus.status : field?.status));
  let resolvedVariant = $derived(variantContext.variant);
  let resolvedSeparator = $derived(separator ?? config.rangePicker?.separator ?? undefined);
  let separatorAriaHidden = $derived(
    resolvedSeparator === undefined || (!time && typeof resolvedSeparator === 'string')
  );
  let dateSemantic = $derived.by(() => {
    const settings = config.datePicker;
    const providerStyle = config.rangePicker?.style;
    if (!dateProps || !(settings?.classNames || settings?.styles
      || classNames || styles || providerStyle)) {
      return undefined;
    }

    // Semantic slots receive the original props without changing core callback calls.
    const props = { ...dateProps, size: resolvedSize, disabled: semanticDisabled, status, variant };
    return datePickerSemantic(props, settings, classNames, styles, providerStyle, style);
  });
  let semantic = $derived(time
    ? timeRangeSemantic(rootTimeProps ?? time, config.timePicker, config.rangePicker, {
      size: resolvedSize,
      disabled: semanticDisabled
    })
    : dateSemantic);
  let rootStyle = $derived(
    pickerRootStyle(componentTheme.style, semantic?.styles.root, style, Boolean(time))
  );
  let timePlaceholder = $derived.by(() => {
    if (!time) {
      return undefined;
    }
    if (time.placeholder !== undefined) {
      return Array.isArray(time.placeholder)
        ? time.placeholder : [time.placeholder, time.placeholder];
    }

    const clock = mergeTimePickerLocale(
      config.locale.datePicker?.timePickerLocale, locale?.timePickerLocale
    );
    return getRangePickerPlaceholder(lang, 'time', clock.rangePlaceholder);
  });
  let localClearConfig = $derived(time ? time.allowClear : allowClear);
  let providerClearConfig = $derived(time ? config.timePicker?.allowClear : config.datePicker?.allowClear);
  let clearEnabled = $derived(localClearConfig ?? providerClearConfig ?? true);
  let clearContent = $derived.by(() => {
    const local = typeof localClearConfig === 'object' ? localClearConfig?.clearIcon : undefined;
    const context = typeof providerClearConfig === 'object'
      ? providerClearConfig?.clearIcon : undefined;
    return local !== undefined ? local : context;
  });
  let leadingContent = $derived(time ? time.prefix : prefixContent);
  let showLeadingContent = $derived(leadingContent != null && leadingContent !== ''
    && leadingContent !== false && (!time || leadingContent !== true));
  let suffixContent = $derived(time
    ? time.suffixIcon === undefined ? config.timePicker?.suffixIcon : time.suffixIcon
    : suffixIcon !== undefined ? suffixIcon : config.datePicker?.suffixIcon);
  let editorSize = $derived(pickerEditorSize(firstFormat, Boolean(time), () => adapter.getNow()));
  let previousVisible = untrack(() => visible);
  let closedWhileDisabled = false;
  let previousCommitted = untrack(() => committed);
  let previousDateValue = untrack(() => value);
  let previousOwnerValue = untrack(() => value);
  let dateStartText = $derived(time ? undefined
    : formatPicker(committed[0], lang.locale, formats));
  let dateEndText = $derived(time ? undefined
    : formatPicker(committed[1], lang.locale, formats));
  let previousDateStartText = untrack(() => dateStartText);
  let previousDateEndText = untrack(() => dateEndText);
  let previousDateSettings = untrack((): RangeTextSettings | undefined =>
    time ? undefined : { locale: lang.locale, formats });
  let timeStartText = $derived(time ? formatPicker(calendar[0], lang.locale, formats) : undefined);
  let timeEndText = $derived(time ? formatPicker(calendar[1], lang.locale, formats) : undefined);
  let timePanelWasOpen = false;
  let previousTimeActive = -1;
  let previousDatePanel = untrack(() => ({
    opened: false, index: active, calendar: calendar[active], focused
  }));
  let previousPanelMode = untrack(() => ({
    open: false, active, picker: terminalMode, controlled: false
  }));
  let dateFocusIndex: number | null = null;
  $effect.pre(() => {
    const current = {
      open: visible, active, picker: terminalMode, controlled: providedMode !== undefined
    };
    if (previousPanelMode.controlled && !current.controlled) {
      localModes = [current.picker, current.picker];
      authoredModes = undefined;
    }
    else if (current.open && (!previousPanelMode.open
      || current.picker !== previousPanelMode.picker
      || current.active !== previousPanelMode.active)) {
      // Reopening or entering an endpoint starts at the picker level for that endpoint.
      untrack(() => setMode(current.picker, current.active));
    }
    previousPanelMode = current;
  });
  const popupThemeStyle = $derived([
    componentTheme.style,
    layer.style,
    semantic?.styles.popup.root
  ].filter(Boolean).join(';') || undefined);
  const container = createPickerPopup(() => ({
    popupId,
    reference: rootElement,
    getPopupContainer: getPopupContainer || config.getPopupContainer,
    themeStyle: popupThemeStyle
  }), {
    get open() { return visible; },
    get shown() { return shown; },
    get name() { return pickerPopupMotionName(rawAttributes, rootPrefix); },
    get rootPrefix() { return rootPrefix; },
    get enabled() { return tokens.token.motion !== false; }
  }, () => renderedPanel);

  let timePanel = $state<{ captureScroll: () => void }>();
  const timeScroll = createPickerTimeScrollMemory(() => ({
    open: visible, target: container.target, mode, clock: Boolean(time),
    showTime: Boolean(showTime), replacement: Boolean(panelReplacement)
  }), () => timePanel?.captureScroll());

  $effect(() => {
    nativeElement = rootElement;
    return () => { nativeElement = undefined; };
  });
  $effect(() => {
    startInput = isPickerInput(startElement) ? startElement : undefined;
    return () => { startInput = undefined; };
  });
  $effect(() => {
    endInput = isPickerInput(endElement) ? endElement : undefined;
    return () => { endInput = undefined; };
  });
  $effect.pre(() => {
    const next = value;
    if (next === previousOwnerValue) {
      return;
    }

    previousOwnerValue = next;
    // The next draft starts from an empty range when the owner releases value.
    if (next === undefined || time) {
      internalValue = rangePair(next);
    }
  });
  $effect(() => {
    const start = dateStartText;
    const end = dateEndText;
    const previousSettings = previousDateSettings;
    const settings = time ? undefined : { locale: lang.locale, formats };
    previousDateSettings = settings;
    const modelChanged = !time && value !== undefined
      ? value !== previousDateValue : committed !== previousCommitted;
    if (!modelChanged) {
      if (settings && previousSettings) {
        const formatChanged = settings.locale !== previousSettings.locale
          || settings.formats[0] !== previousSettings.formats[0];
        if (formatChanged) {
          // Each endpoint retains raw text while the display of its own draft stays the same.
          untrack(() => syncFormattedEditors(
            dateTexts(calendar, previousSettings), dateTexts(calendar, settings)
          ));
        }
        else if (start !== previousDateStartText || end !== previousDateEndText) {
          setFormattedTexts(dateTexts(untrack(() => calendar), settings));
        }
      }
      previousDateStartText = start;
      previousDateEndText = end;
      return;
    }

    const editorTexts: [string, string] | undefined = time ? undefined : [start ?? '', end ?? ''];
    const previousControlledSettings = value == null ? undefined : previousSettings;
    untrack(() => syncCommittedRange(committed, editorTexts, previousControlledSettings));
    previousCommitted = committed;
    previousDateValue = value;
    previousDateStartText = start;
    previousDateEndText = end;
  });
  $effect(() => {
    if (timeStartText !== undefined) {
      const text = timeStartText;
      untrack(() => setFormattedEditorText(0, text));
    }
  });
  $effect(() => {
    if (timeEndText !== undefined) {
      const text = timeEndText;
      untrack(() => setFormattedEditorText(1, text));
    }
  });
  $effect(() => {
    if (container.processingOutsideClose) {
      return;
    }
    const next = visible;
    const closed = previousVisible && !next;
    previousVisible = next;
    if (closed) {
      closedWhileDisabled = untrack(() => blocked.every(Boolean));
      discardPreview();
      untrack(() => send(interaction.currentIndex ?? active, 'popupClose'));
      if (!destroyed && !time && !preserveInvalidOnBlur) {
        untrack(restoreDateEditorsAfterClose);
      }
    }
  });
  $effect(() => {
    if (!time) {
      return;
    }
    const opened = visible;
    const index = active;
    void calendar[index];
    if (opened) {
      const switched = previousTimeActive !== index;
      const resetDefault = !timePanelWasOpen || switched;
      const preserve = timePanelWasOpen && switched && untrack(() => focused);
      panelUpdates.reset(() => untrack(() => {
        if (time && visible) syncTimePanel(index, resetDefault, preserve);
      }));
    }
    timePanelWasOpen = opened;
    previousTimeActive = index;
  });
  $effect(() => {
    if (time) {
      return;
    }
    const opened = visible;
    const index = active;
    const current = calendar[index];
    const preserve = focused;
    const previous = previousDatePanel;
    const priorFocusIndex = dateFocusIndex;
    previousDatePanel = { opened, index, calendar: current, focused: preserve };
    dateFocusIndex = opened && preserve ? index : null;
    if (!opened) {
      return;
    }
    const opening = !previous.opened;
    const switched = previous.index !== index;
    panelUpdates.reset(() => untrack(() => {
      if (time || !visible) return;
      if (endpointPanelDate(defaultPickerValue, index)) {
        if (opening || switched) syncPanel(index, 'reset', false);
      }
      else if (opening || switched || current !== previous.calendar
        || preserve !== previous.focused) {
        syncPanel(index, 'reset', preserve && priorFocusIndex !== null
          && priorFocusIndex !== index);
      }
    }));
  });
  $effect(() => {
    const index = requestedClockFocus;
    const view = rootElement?.ownerDocument.defaultView;
    if (index === null || !view) {
      return;
    }

    // React useFocusLock forces the focus transition after native focus from an outside click.
    const frame = view.requestAnimationFrame(() => {
      if (interaction.currentIndex !== index || !interaction.forceFocus) {
        return;
      }
      requestOpen(true);
      if (!destroyed) inputs()[index]?.focus();
    });
    return () => view.cancelAnimationFrame(frame);
  });
  $effect(() => {
    if (blocked.every(Boolean)) {
      // The actual close settles the calendar and respects the editor's text preservation option.
      openState.setLocal(false);
      return;
    }
    if (!closedWhileDisabled) return;

    closedWhileDisabled = false;
    untrack(() => {
      if (!visible) restoreCommittedRange();
    });
  });
  $effect(() => {
    // An active edit settles on actual close, even if its endpoint becomes disabled.
    if (visible && blocked[active] && interaction.currentIndex === null) {
      untrack(() => send(blocked.findIndex(item => !item), 'field-switch'));
    }
  });
  $effect(() => {
    const surface = popup;
    const anchor = rootElement;
    if (!container.present || !surface || !anchor) {
      return;
    }
    return untrack(() => container.connect(surface, anchor, () => ({
      placement: actualPlacement, popupAlign, builtinPlacements
    }), {
      preserveFocus: event => keepPickerEditorFocus(event.composedPath(), surface,
        !time && Boolean(cellRender || panelRender || renderExtraFooter)),
      onOwnedFocus: recordPickerFocus,
      onOwnedBlur: handleBlurWithin,
      onPlacement: next => {
        alignedPlacement = next;
      },
      onVisibilityChange: next => {
        shown = next;
      },
      onDismiss: reason => {
        if (reason === 'outside') {
          container.scheduleClose(anchor, () => requestOpen(false));
          return;
        }

        send(active, 'esc');
        if (!destroyed) {
          inputs()[active]?.focus();
          requestOpen(false);
        }
      }
    }));
  });
  $effect(() => {
    if (!visible || !rootElement || !popupWrapper || !panelContainer || !rangeArrow) {
      return;
    }
    return connectRangePickerPopup(rootElement, popupWrapper, panelContainer, rangeArrow,
      () => active === 0 ? startField : endField, () => config.direction === 'rtl', (arrow, offset) => {
        rangePosition = { arrow, offset };
      });
  });
  $effect(() => {
    const root = rootElement;
    const input = inputs()[active];
    if (!root || !input) {
      return;
    }
    function measure() {
      const rect = input!.getBoundingClientRect();
      const parent = root!.getBoundingClientRect();
      bar = { left: rect.left - parent.left, width: rect.width };
    }
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(input);
    measure();
    return () => observer.disconnect();
  });
  function inputs() {
    return [startElement, endElement];
  }
  function dateTexts(
    pair: RangePickerValue<DateType>, settings?: RangeTextSettings
  ): [string, string] {
    return [
      formatPicker(pair[0], settings?.locale ?? lang.locale, settings?.formats ?? formats),
      formatPicker(pair[1], settings?.locale ?? lang.locale, settings?.formats ?? formats)
    ];
  }
  /** A scalar panel option belongs to the start endpoint. */
  function endpointPanelDate(
    option: RangePickerProps<DateType>['pickerValue'], index: number
  ): DateType | undefined {
    if (Array.isArray(option)) {
      return option[index] ?? undefined;
    }
    return index === 0 ? option ?? undefined : undefined;
  }

  function initialPanel(index: number): DateType {
    const defaultView = endpointPanelDate(defaultPickerValue, index);
    if (defaultView) {
      return defaultView;
    }

    const selection = value === undefined ? initial : value;
    return pickerPanelSelectionDate(selection?.[index])
      ?? (!time ? pickerPanelSelectionDate(selection?.[index ^ 1]) : undefined)
      ?? (time ? dates.startOf(adapter.getNow(), 'day') : adapter.getNow());
  }
  function panelValues(): [DateType, DateType] {
    return [
      endpointPanelDate(pickerValue, 0) ?? panels[0],
      endpointPanelDate(pickerValue, 1) ?? panels[1]
    ];
  }

  /** Saves an uncontrolled endpoint without copying the owner's other panel date into it. */
  function storePanelDate(index: number, date: DateType) {
    if (endpointPanelDate(pickerValue, index) !== undefined) {
      return;
    }

    const next: [DateType, DateType] = [...panels];
    next[index] = date;
    panels = next;
  }
  function from() {
    return rangeFrom(calendar, interaction.triggeredFields, active);
  }
  function timeRestriction(date: DateType) {
    if (time) {
      return time.disabledTime?.(date, active === 1 ? 'end' : 'start', {
        from: from()
      }) ?? {};
    }
    return disabledTime?.(date, active === 1 ? 'end' : 'start', { from: from() }) ?? {};
  }

  /** Gives the rendered clock the rules and endpoint from the same visible panel. */
  function capturePanelTimeRestriction() {
    const configuration = time;
    const rule = configuration ? configuration.disabledTime : disabledTime;
    const part = active === 1 ? 'end' : 'start';
    const fromDate = rule ? from() : undefined;

    // TimePicker exposed the configuration as the callback receiver before the panel was retained.
    return (date: DateType) => rule
      ? Reflect.apply(rule, configuration, [date, part, { from: fromDate }]) ?? {} : {};
  }

  // The locked endpoint still allows dates within its calendar period.
  function crossesLockedBoundary(
    date: DateType,
    index: number,
    type: DatePickerCalendarMode,
    other = calendar[index ^ 1],
    locked = blocked[index ^ 1],
    locale?: string
  ) {
    const samePeriod = other && samePickerPanelPeriod(
      other, date, type, type === 'week' ? locale ?? lang.locale : undefined
    );
    if (!locked || !other || samePeriod) {
      return false;
    }

    return index === 1 ? dates.isAfter(other, date) : dates.isAfter(date, other);
  }

  function invalid(
    date: DateType,
    index: number,
    reference?: DateType,
    type: DatePickerCalendarMode = picker,
    typeOnlyInfo = false
  ) {
    if (time) {
      return timeRangeInvalid(date, time, clock, index,
        reference === undefined ? undefined : { from: reference });
    }
    if (!fields.isValidate(date) || crossesLockedBoundary(date, index, type)) {
      return true;
    }

    return invalidCalendarDate(date, index, reference, type, typeOnlyInfo, liveDateRestrictions);
  }

  // Validation reads current props in the same order as the date and time checks.
  const liveDateRestrictions: DateRangeRestrictions = {
    get minDate() { return minDate; },
    get maxDate() { return maxDate; },
    get locale() { return lang.locale; },
    get showTime() { return Boolean(showTime); },
    disabledDate: (date, info) => Boolean(disabledDate?.(date, info)),
    disabledTime: (date, part, info) => disabledTime?.(date, part, info) ?? {}
  };
  let committedInputDraft = untrack(captureInputDraft);
  $effect(() => { committedInputDraft = captureInputDraft(); });

  function invalidCalendarDate(
    date: DateType,
    index: number,
    reference: DateType | undefined,
    type: DatePickerCalendarMode,
    typeOnlyInfo: boolean,
    rules: DateRangeRestrictions
  ) {
    const omitReference = typeOnlyInfo
      || (reference === undefined && (type === 'quarter' || type === 'week'));
    if (pickerDateDisabled(
      date,
      {
        minDate: rules.minDate,
        maxDate: rules.maxDate,
        disabledDate: next => Boolean(rules.disabledDate?.(
          next, omitReference ? { type } : { type, from: reference }
        ))
      },
      type,
      rules.locale
    )) {
      return true;
    }
    return pickerTimeDisabled(
      date,
      {
        showTime: rules.showTime,
        disabledTime: next => rules.disabledTime?.(
          next,
          index === 1 ? 'end' : 'start',
          { from: reference }
        )
          ?? {}
      }
    );
  }

  /** Keep the rule and its range together while the previous calendar is closing or hidden. */
  function capturePanelDisabled() {
    const index = active;
    const other = calendar[index ^ 1];
    const locked = blocked[index ^ 1];
    const locale = lang.locale;
    const rule = disabledDate?.bind(callbackOwner);
    const reference = rule ? panelReference : undefined;

    return (date: DateType, info: { type: DatePickerCalendarMode; }) => {
      if (crossesLockedBoundary(date, index, info.type, other, locked, locale)) {
        return true;
      }

      return Boolean(rule?.(date, { ...info, from: reference }));
    };
  }

  function changeCalendar(next: RangePickerValue<DateType>, source?: RangeInteractionSource) {
    const sameDate = time ? timePickerSameValue : dates.sameValue;
    const changed = time ? !sameTimeRange(calendar, next) : !sameRange(calendar, next);
    const part = sameDate(calendar[0], next[0]) ? 'end' : 'start';
    if (changed) {
      const nextTexts: [string, string] = [...texts];
      const nextParsedInputs: typeof parsedInputs = [...parsedInputs];
      for (const index of [0, 1]) {
        const previous = calendar[index];
        if (sameDate(previous, next[index])) {
          continue;
        }

        const formatted = formatPicker(next[index], lang.locale, formats);
        // Preserve the edit across changes to fields that the display format hides.
        const keepInvalid = source === 'esc' && !time && !readOnly && parsedInputs[index] === null;
        if ((source === 'input' || keepInvalid)
          && formatted === formatPicker(previous, lang.locale, formats)) {
          continue;
        }
        nextTexts[index] = formatted;
        nextParsedInputs[index] = undefined;
      }
      calendar = [...next];
      texts = nextTexts;
      parsedInputs = nextParsedInputs;
    }
    if (changed) {
      const notify = () => publishRangeAction(
        () => onCalendarChange?.([...next], dateTexts(next), { range: part })
      );
      if (source === 'panel-final' || source === 'panel-intermediate') {
        panelUpdates.deferResets(notify);
      }
      else {
        notify();
      }
    }
  }
  /** Returns the panel and the staged submission to the owner's accepted range. */
  function restoreCommittedRange(source?: 'esc') {
    changeCalendar(committed, source);
    if (!destroyed) submit = [...committed];
  }

  /** Emits the range once every available field has been confirmed. */
  function submitField(
    index: number, all: boolean, accepted?: RangePickerValue<DateType>, opened?: boolean
  ) {
    const copy: RangePickerValue<DateType> = [...submit];
    copy[index] = calendar[index];
    submit = copy;
    if (all) {
      const close = captureClose(opened);
      commit(copy, accepted);
      completeClose(close);
    }
  }
  /** Captures the endpoint and ordering options that shape the submission. */
  function rangeSelectionOptions() {
    return {
      disabledFields: blocked, allowsEmpty: empty, ordering: order, selectionPicker: picker,
      locale: lang.locale
    };
  }
  /** Checks the range structure, then reads the live restrictions for each endpoint. */
  function validLiveRange(
    pair: RangePickerValue<DateType>, settings: ReturnType<typeof rangeSelectionOptions>
  ) {
    const { allowsEmpty, ordering, disabledFields, selectionPicker, locale } = settings;

    return time
      ? validTimeRange(pair, allowsEmpty, ordering, disabledFields,
        (date, index, info) => timeRangeInvalid(date, time, clock, index, info))
      : validRange(pair, allowsEmpty, ordering, disabledFields,
        (date, index, reference) => invalid(date, index, reference, selectionPicker,
          selectionPicker === 'date' && index === 0), selectionPicker, locale);
  }
  function commit(next: RangePickerValue<DateType> | null, accepted?: RangePickerValue<DateType>) {
    const pair: RangePickerValue<DateType> = next === null
      ? [blocked[0] ? submit[0] : null, blocked[1] ? submit[1] : null]
      : orderedRange(next, order, blocked);
    changeCalendar(pair);
    const passed = next === null || validLiveRange(pair, rangeSelectionOptions());
    if (passed) {
      const previous = accepted ?? committed;
      const changed = time ? !sameTimeRange(pair, previous) : !sameRange(pair, previous);
      if (time || value === undefined)
        internalValue = [...pair];
      if (changed) {
        publishRangeAction(() => onChange?.(
          next === null && pair.every(item => !item) ? null : [...pair],
          pair.every(item => !item) ? null : dateTexts(pair)
        ));
      }
    }
    return passed;
  }

  /** Discards both kinds of preview when the range panel closes. */
  function discardPreview() {
    hover = null;
    presetHover = null;
  }

  function requestOpen(next: boolean, opened?: boolean) {
    container.cancelClose();
    if (next && blocked.every(Boolean) || next === (opened ?? visible)) {
      return;
    }
    if (next) {
      now = adapter.getNow();
    }
    if (open === undefined) {
      if (!next) {
        discardPreview();
      }
      openState.setLocal(next);
    }
    if (!next) closeRevision++;
    publishRangeAction(() => onOpenChange?.(next));
    if (!destroyed) container.refreshAfterInteraction(next ? 'open' : 'close');
  }

  /** Retains the committed visibility and handler if an action removes its endpoints. */
  function captureOpenRequest() {
    return {
      allowed: !blocked.every(Boolean), wasOpen: visible, notify: onOpenChange?.bind(callbackOwner)
    };
  }

  /** Completes an opening requested by a click or edit, including after native removal. */
  function completeEditorOpen() {
    if (!destroyed) {
      requestOpen(true);
      return;
    }

    const { allowed, wasOpen, notify } = committedOpenRequest;
    if (allowed && !wasOpen) notify?.(true);
  }

  /** Records the applicable close request before an owner callback can remove the field. */
  function captureClose(opened?: boolean) {
    const notify = onOpenChange?.bind(callbackOwner);
    return { opened, wasOpen: opened ?? visible, notify, revision: closeRevision };
  }

  function completeClose(close: ReturnType<typeof captureClose>) {
    if (!destroyed) {
      requestOpen(false, close.opened);
    }
    else if (close.wasOpen && close.revision === closeRevision) {
      closeRevision++;
      close.notify?.(false);
    }
  }
  function syncPanel(
    index: number,
    source: PickerPanelUpdateSource,
    preserve: boolean,
    target?: DateType
  ) {
    if (time) {
      if (target) setTimePanel(index, target, source);
      return;
    }
    const defaultPanel = endpointPanelDate(defaultPickerValue, index);
    // An explicit opening view is independent of the selection-based reset bounds.
    if (!target && defaultPanel) {
      setDatePanel(index, defaultPanel, source);
      return;
    }
    const selectedPanel = target ?? defaultPanel;
    if (picker !== 'date' && selectedPanel) {
      setDatePanel(index, selectedPanel, source);
      return;
    }

    const draft = !selectedPanel && !preserve ? calendar[index] : null;
    const selected = pickerPanelSelectionDate(draft);
    // Keep the current calendar available when the editor displays an invalid draft.
    if (draft && !selected) {
      return;
    }

    let next = selectedPanel
      ?? (preserve
        ? panelValues()[index ^ 1]
        : selected ?? pickerPanelSelectionDate(calendar[index ^ 1]) ?? now);
    const dual = multiplePanels;
    const deriveEndView = source === 'reset' && index === 1 && !preserve && !defaultPanel;
    if (dual && deriveEndView) {
      const start = pickerPanelSelectionDate(calendar[0]);
      const end = pickerPanelSelectionDate(calendar[1]);
      if (start && end) {
        const secondView = offsetPickerPanel(start, picker, 1);
        const fits = samePickerPanel(start, end, picker) || samePickerPanel(secondView, end, picker);
        next = fits ? start : offsetPickerPanel(end, picker, -1);
      }
    }
    if (minDate && dates.isBefore(next, minDate))
      next = minDate;
    if (maxDate && dates.isAfter(dual ? offsetPickerPanel(next, picker, 1) : next, maxDate))
      next = dual ? offsetPickerPanel(maxDate, picker, -1) : maxDate;
    setDatePanel(index, next, source);
  }
  function panelModes(): RangePickerMode {
    if (providedMode) {
      return [...providedMode];
    }
    return authoredModes ?? localModes;
  }
  function setMode(next: DatePickerMode, index = active, viewDate?: DateType) {
    if (providedMode) {
      if (viewDate) publishPanelChange(index, next, viewDate);
      return;
    }
    const current = authoredModes ?? localModes;
    if (current[index] !== next) {
      const modes: RangePickerMode = [...current];
      modes[index] = next;
      if (authoredModes) {
        authoredModes = modes;
      }
      else {
        localModes = modes;
      }
    }

    if (viewDate) {
      const values: RangePickerValue<DateType> = [...calendar];
      values[index] = viewDate;
      onPanelChange?.(values, panelModes());
    }
  }
  function panelChangeValues(index: number, next: DatePickerMode, date?: DateType) {
    const modes: RangePickerMode = [...panelModes()];
    modes[index] = next;
    const values: RangePickerValue<DateType> = [...calendar];
    if (date) {
      values[index] = date;
    }
    return { values, modes };
  }
  function publishPanelChange(index: number, next: DatePickerMode, date?: DateType) {
    const { values, modes } = panelChangeValues(index, next, date);
    if (!time && !providedMode && !authoredModes) {
      onPanelChange?.(values, modes);
    }
    else {
      (time?.onPanelChange ?? onPanelChange)?.(values, modes);
    }
  }
  function navigatePanel(date: DateType, offset: number, fromHeader: boolean) {
    if (authoredModes || time) {
      navigateReplacement(date, offset);
      return;
    }
    const index = active;
    const currentMode = mode;
    const reportMode = providedMode !== undefined || fromHeader;
    const retainedMode = reportMode ? capturePanelModeChange(index, currentMode, date) : undefined;
    const next = offset ? offsetPickerPanel(date, picker, -offset) : date;
    if (providedMode || fromHeader) {
      setDatePanel(index, next, 'panel');
    }
    else {
      syncPanel(index, 'panel', false, next);
    }

    if (!reportMode) return;
    if (destroyed) {
      retainedMode?.();
    }
    else {
      publishPanelChange(index, currentMode, date);
    }
  }
  function changePanelMode(next: DatePickerCalendarMode, date?: DateType, offset = 0) {
    if (authoredModes || time) {
      changeReplacementMode(next, date, offset);
      return;
    }
    const index = active;
    const shownDate = date ?? replacementValue(offset);
    if (date && (mode === 'date' || mode === 'week')) {
      const retainedMode = capturePanelModeChange(index, next, shownDate);
      const first = offset ? offsetPickerPanel(date, picker, -offset) : date;
      setDatePanel(index, first, 'panel');
      if (destroyed) {
        retainedMode?.();
        return;
      }
    }
    setMode(next, index, shownDate);
  }
  function setDatePanel(
    index: number,
    next: DateType,
    source: PickerPanelUpdateSource,
    event?: { previous: [DateType, DateType]; modes: RangePickerMode }
  ) {
    const previous = event?.previous ?? panelValues();
    const pair: [DateType, DateType] = [...previous];
    pair[index] = next;
    storePanelDate(index, next);
    if (pair.some((date, part) =>
      !samePickerPanelValue(previous[part], date, Boolean(showTime), picker, lang.locale))) {
      publishRangeAction(() => onPickerValueChange?.(pair, {
        source, range: index === 1 ? 'end' : 'start', mode: event?.modes ?? panelModes()
      }));
    }
  }
  function send(
    index: number,
    source: RangeInteractionSource,
    next?: DateType | null,
    flush?: RangeInteractionSubmit
  ) {
    const outcome = applyRangeAction(index, source, next, flush);
    focusNextRangeField();
    return outcome;
  }
  /** Updates the range before a consumer or a focus transition can observe it. */
  function applyRangeAction(
    index: number,
    source: RangeInteractionSource,
    next?: DateType | null,
    flush?: RangeInteractionSubmit
  ) {
    const previous = interaction.activeIndex;
    const outcome = interaction.trigger(index, source, next, flush);
    if (destroyed) {
      return outcome;
    }
    revision++;
    if (interaction.activeIndex !== previous) {
      hover = null;
      setMode(terminalMode, interaction.activeIndex);
      if (time) syncPanel(interaction.activeIndex, 'reset', true);
    }
  }
  /** A confirmed endpoint can request focus even after the key's default action is cancelled. */
  function focusNextRangeField(focusWhileClosed = false) {
    if (destroyed || time) {
      return;
    }
    const target = interaction.takeFocusRequest();
    if (target === null) {
      return;
    }

    requestOpen(true);
    if (destroyed) {
      return;
    }
    void tick().then(() => {
      const root = rootElement;
      if (!root?.isConnected || interaction.currentIndex !== target) {
        return;
      }

      const canFocus = visible || focusWhileClosed && open === false
        && root.contains(getPopupActiveElement(root));
      const editor = inputs()[target];
      if (canFocus && editor?.isConnected) {
        editor.focus();
      }
    });
  }
  function focusField(index: number) {
    focused = true;
    applyRangeAction(index, 'field-switch');
    if (destroyed) {
      return;
    }

    // Receiving focus at the requested field must not request that focus again.
    if (interaction.currentIndex !== index) {
      focusNextRangeField();
    }
    const accepted = interaction.currentIndex;
    if (!destroyed && accepted !== null && accepted !== index) {
      void tick().then(() => {
        if (rootElement?.isConnected && visible
          && inputs()[index]?.ownerDocument.activeElement === inputs()[index]) {
          inputs()[accepted]?.focus();
        }
      });
    }
  }
  function blurInput(
    index: number,
    event: PickerEditorEvent<FocusEvent>
  ) {
    if (editorBecameInactive(index, event.relatedTarget)) restoreInvalidEditorText(index);

    if (time) {
      (time.onblur ?? time.onBlur)?.(event, { range: index === 1 ? 'end' : 'start' });
    }
    else {
      if (isPickerInputEvent(event)) {
        onblur?.(event);
      }
      onBlur?.(event, { range: index === 1 ? 'end' : 'start' });
    }
    handleBlurWithin(event);
  }

  /** Internal blur can leave the same endpoint active when moving to the panel or a locked peer. */
  function editorBecameInactive(index: number, target: EventTarget | null) {
    return interaction.activeIndex !== index && isPickerFocusWithin(rootElement, popup, target);
  }

  /** Restores a pending edit once that field has lost its focus. */
  function restoreInvalidEditorText(index: number) {
    if (preserveInvalidOnBlur) {
      return;
    }

    const erased = texts[index] === '' && calendar[index] !== null;
    if (erased || (time ? parsedInputs[index] === null : inputInvalid(index))) {
      restoreEditorText(index);
    }
  }

  function restoreEditorText(index: number, settings?: RangeTextSettings) {
    const locale = settings?.locale ?? lang.locale;
    const editorFormats = settings?.formats ?? formats;
    const text = formatPicker(calendar[index], locale, editorFormats);
    setFormattedEditorText(index, text);
  }

  /** Keeps incomplete text in focus and restores rejected calendar dates on close. */
  function restoreDateEditorsAfterClose() {
    const root = rootElement;
    const focusedEditor = root ? getPopupActiveElement(root) : null;
    for (const [index, editor] of inputs().entries()) {
      if (editor && editor === focusedEditor && !readOnly && hasUnparsedEditorText(index)) {
        continue;
      }
      restoreEditorText(index);
    }
  }

  /** Separates unfinished typing from a parsed date rejected by the selection rules. */
  function hasUnparsedEditorText(index: number) {
    return texts[index] === '' || parsedInputs[index] === null;
  }

  function handleBlurWithin(event: FocusEvent) {
    if (destroyed || isPickerFocusWithin(rootElement, popup, event.relatedTarget)) {
      return;
    }
    const authoredControl = pickerBlurredAuthoredControl(event, popup);
    const blurredEditor = event.target;
    container.scheduleClose(rootElement, () => {
      // Blur on field removal can finish after the derived refs have been disposed.
      if (destroyed) return;
      const root = rootElement;
      if (!root?.isConnected) {
        return;
      }
      const editor = startElement;
      if (!editor?.isConnected) {
        return;
      }
      const current = popup ? getPopupActiveElement(popup) : editor.ownerDocument.activeElement;
      const lostFocus = !current || current === editor.ownerDocument.body;
      const removedControl = visible && authoredControl?.isConnected === false;
      if (lostFocus && (panelFocus.moving || removedControl)
        || isPickerFocusWithin(root, popup, current)) {
        return;
      }
      focused = false;
      const blurredIndex = inputs().findIndex(editor => editor === blurredEditor);
      if (blurredIndex >= 0) restoreInvalidEditorText(blurredIndex);

      const validateBeforeClose = field && visible && blurredIndex >= 0
        && blocked[blurredIndex] && !blocked[blurredIndex ^ 1];
      field?.onBlur();
      if (destroyed) return;

      if (validateBeforeClose) {
        // Keep blur validation ahead of the value submission caused by closing this range.
        container.scheduleClose(root, () => {
          if (!destroyed && !isPickerFocusWithin(root, popup, getPopupActiveElement(root))) {
            requestOpen(false);
          }
        });
      }
      else {
        requestOpen(false);
      }
    });
  }
  /** Retains the last mounted mode handler if a preceding callback removes the range. */
  function capturePanelModeChange(
    index: number, next: DatePickerMode, date: DateType, authored = false
  ) {
    let notify = onPanelChange;
    if (authored) {
      notify = time?.onPanelChange ?? notify;
    }
    else if (!providedMode) {
      notify = notify?.bind(callbackOwner);
    }
    if (!notify) return undefined;

    const { values, modes } = panelChangeValues(index, next, date);
    return () => notify(values, modes);
  }

  /** Completes both built-in and authored selections with the initiating panel callback. */
  function selectPanelValue(
    date: DateType,
    event: RangePanelSnapshot,
    source: 'panel-intermediate' | 'panel-final',
    { offset = 0, nextMode, authored = false }: RangePanelSelection = {}
  ) {
    const { index } = event;
    const selectionMode = picker;
    const publishPanel = capturePanelChoice(event);
    let retainedMode = nextMode
      ? capturePanelModeChange(index, nextMode, date, authored) : undefined;
    const finishRemoved = source === 'panel-final' && !confirm && onCalendarChange
      ? retainRangeConfirmation(index, undefined, visible, date) : undefined;

    function updatePanel() {
      if (nextMode && !destroyed) {
        retainedMode = capturePanelModeChange(index, nextMode, date, authored);
      }
      const panelDate = offset ? offsetPickerPanel(date, selectionMode, -offset) : date;
      publishPanel(panelDate);
    }

    const outcome = send(index, source, date);
    if (outcome === 'removed-before-submit') finishRemoved?.();

    updatePanel();
    if (!nextMode) return;

    // Advancing the mode makes a second date request through the initiating panel handler.
    updatePanel();
    if (destroyed) {
      retainedMode?.();
    }
    else if (authored) {
      publishReplacementMode(nextMode, date, index);
    }
    else {
      setMode(nextMode, index, date);
    }
  }

  function selectIntermediateDate(date: DateType, event: RangePanelSnapshot) {
    const nextMode = nextPickerPanelMode(picker, event.modes[event.index]);
    selectPanelValue(date, event, 'panel-intermediate', { nextMode });
  }

  function selectDate(date: DateType, panelOffset = 0) {
    if (time || authoredModes && mode !== picker) {
      selectReplacement(date, panelOffset);
      return;
    }
    const event = panelSnapshot();
    if (mode !== picker) {
      selectIntermediateDate(date, event);
      return;
    }
    const base = pickerPanelSelectionDate(calendar[event.index]) ?? datePanelValue;
    const next = showTime
      ? validPickerTime(
        pickerDateWithCalendar(base, date),
        clock,
        timeRestriction
      )
      : date;
    const source = showTime ? 'panel-intermediate' : 'panel-final';
    selectPanelValue(next, event, source, { offset: panelOffset });
  }
  function handleDateHover(date: DateType | null) {
    // A retained preset keeps its range markers while preview updates are disabled.
    if (presetHover && previewValue !== 'hover') {
      return;
    }

    if (date && showTime) {
      const base = pickerPanelSelectionDate(calendar[active]) ?? datePanelValue;
      date = pickerDateWithCalendar(base, date);
    }
    if (date) {
      presetHover = null;
    }
    hover = date;
  }
  function selectTime(date: DateType) {
    if (time && mode !== terminalMode) {
      selectReplacement(date, 0);
      return;
    }
    const next = time ? date : validPickerTime(date, clock, timeRestriction);
    if (!time && mode === 'time') {
      selectIntermediateDate(next, panelSnapshot());
      return;
    }
    selectPanelValue(next, panelSnapshot(), 'panel-intermediate');
  }

  /** The second panel passes its own date while the owner holds the shared view date. */
  function replacementValue(offset: number) {
    const date = time ? view : datePanelValue;
    return offset ? offsetPickerPanel(date, picker, offset) : date;
  }

  /** The original endpoint snapshot is needed even if the selection immediately moves focus. */
  function panelSnapshot(): RangePanelSnapshot {
    return { index: active, previous: panelValues(), modes: panelModes() };
  }

  /** Retains the pair, modes, and callback from the start of the cell or column selection. */
  function capturePanelChoice({ index, previous, modes }: RangePanelSnapshot) {
    const timeProps = time;
    const withTime = Boolean(showTime);
    const selectionMode = picker;
    const locale = lang.locale;
    const notify = timeProps ? timeProps.onPickerValueChange?.bind(timeProps)
      : onPickerValueChange?.bind(callbackOwner);
    return (next: DateType) => {
      const pair: [DateType, DateType] = [...previous];
      pair[index] = next;
      const timeChanged = timeProps && !dates.sameTime(previous[index], next);
      if (!destroyed) storePanelDate(index, next);
      const changed = timeProps ? timeChanged
        : pair.some((date, part) =>
          !samePickerPanelValue(previous[part], date, withTime, selectionMode, locale));
      if (changed) {
        publishRangeAction(() => notify?.(pair, {
          source: 'panel', range: index === 1 ? 'end' : 'start', mode: modes
        }));
      }
    };
  }

  function setReplacementValue(
    date: DateType,
    offset: number,
    event: ReturnType<typeof panelSnapshot>
  ) {
    const first = offset ? offsetPickerPanel(date, picker, -offset) : date;
    if (time) {
      setTimePanel(event.index, first, 'panel', event);
    }
    else {
      setDatePanel(event.index, first, 'panel', event);
    }
  }

  function navigateReplacement(date: DateType, offset: number) {
    const event = panelSnapshot();
    const { index, modes } = event;
    const currentMode = modes[index];
    const authored = Boolean(time || providedMode || authoredModes);
    const notifyMode = capturePanelModeChange(index, currentMode, date, authored);
    setReplacementValue(date, offset, event);

    if (destroyed) {
      notifyMode?.();
    }
    else {
      publishPanelChange(index, currentMode, date);
    }
  }

  function changeReplacementMode(next: DatePickerMode, date: DateType | undefined, offset: number) {
    const event = panelSnapshot();
    const shown = date ?? replacementValue(offset);
    if (date) {
      const notifyMode = capturePanelModeChange(event.index, next, shown, true);
      setReplacementValue(date, offset, event);
      if (destroyed) {
        notifyMode?.();
        return;
      }
    }
    publishReplacementMode(next, shown, event.index);
  }

  function publishReplacementMode(next: DatePickerMode, date: DateType, index: number) {
    if (!providedMode) {
      const modes: RangePickerMode = [...panelModes()];
      modes[index] = next;
      authoredModes = modes;
    }
    publishPanelChange(index, next, date);
  }

  function selectReplacement(date: DateType, offset: number) {
    const event = panelSnapshot();
    const currentMode = event.modes[event.index];
    const nextMode = nextPickerPanelMode(terminalMode, currentMode);
    const source = !showTime && currentMode === terminalMode ? 'panel-final' : 'panel-intermediate';
    selectPanelValue(date, event, source, { offset, nextMode, authored: true });
  }

  function replacementDisabled(date: DateType, { type }: { type: DatePickerMode; }) {
    const other = calendar[active ^ 1];
    if (blocked[active ^ 1] && other
      && (active === 1 ? dates.isAfter(other, date) : dates.isAfter(date, other))
      && !samePickerPanelPeriod(other, date, type, lang.locale)) {
      return true;
    }
    const fromDate = from();
    const localDisabled = time
      ? time.disabledDate?.(date, { type: 'time', from: fromDate })
      : disabledDate?.(date, { type: type === 'time' ? 'date' : type, from: fromDate });
    return Boolean(localDisabled) || pickerPanelOutsideBounds(date, { minDate, maxDate },
      type, lang.locale);
  }

  function replacementHover() {
    const pair: RangePickerValue<DateType> = [...(presetHover ?? calendar)];
    if (!presetHover && hover && previewValue === 'hover') {
      const weak = !calendar[active ^ 1]
        && !dates.sameValue(calendar[active], committed[active]);
      if (weak) {
        return { hoverValue: [hover], hoverRangeValue: null };
      }
      pair[active] = hover;
    }
    return { hoverValue: null, hoverRangeValue: pickerPanelHoverRange(...pair) };
  }

  function replacementContext(
    offset: number
  ): Omit<DatePickerPanelContext<DateType>, 'cellRender' | 'prefixCls'> {
    const selected = calendar[active] ?? (time ? clock.defaultOpenValue : undefined);
    return {
      mode: replacementMode,
      range: cellRange,
      locale: timeLocale ?? (offset ? secondPanelLocale : panelLocale),
      generateConfig: adapter,
      pickerValue: replacementValue(offset),
      value: selected,
      values: selected ? [selected] : [],
      ...replacementHover(),
      showTime: showTime ? pickerPanelClock(clock, {
        defaultOpenValue: time ? time.defaultOpenValue : clockSettings.templates,
        disabledTime: (time ? time.disabledTime : disabledTime) ? readPanelTimeRestriction() : undefined,
        changeOnScroll: clock.changeOnScroll, showNow: clock.showNow
      }) : null,
      showWeek,
      minDate,
      maxDate,
      ...navigationIcons,
      disabledDate: replacementDisabled,
      onPickerValueChange: date => navigateReplacement(date, offset),
      onModeChange: (next, date) => changeReplacementMode(next, date, offset),
      onSelect: date => selectReplacement(date, offset),
      onHover: date => {
        if (previewValue === 'hover') {
          hover = date;
          presetHover = null;
        }
      }
    };
  }
  /** Retains the format that belongs to the editor event before an open callback updates it. */
  function inputParser() {
    const parse = time ? parseTimeInput ?? parseAdapterTimeRangeInput : parsePicker;
    return { parse, locale: lang.locale, formats };
  }

  // Typing, masking, and confirmation use the date of the same edited endpoint.
  function parseFieldInput(
    text: string, boundary: DateType | null, input = inputParser()
  ): DateType | null {
    const { parse, locale, formats } = input;
    return parse(text, locale, formats, boundary);
  }

  /** Retains the active endpoint and publication from the last rendered range. */
  function captureInputDraft() {
    void revision;
    const clock = Boolean(time);
    return {
      values: calendar,
      endpoint: interaction.currentIndex,
      compare: clock ? timePickerSameValue : dates.sameValue,
      locale: lang.locale,
      formats,
      notify: onCalendarChange?.bind(callbackOwner)
    };
  }

  /** An input that started opening can still report its draft after the owner removes it. */
  function completeRemovedInputDraft(index: number, next: DateType | null) {
    const state = committedInputDraft;
    if (!next
      || state.endpoint !== null && state.endpoint !== index
      || state.compare(state.values[index], next)) {
      return;
    }
    const pair: RangePickerValue<DateType> = [...state.values];
    pair[index] = next;
    state.notify?.(pair, dateTexts(pair, state), { range: index === 0 ? 'start' : 'end' });
  }

  function inputChange(index: number, text: string, masked = false) {
    if (destroyed) {
      return;
    }

    const input = inputParser();
    const needsPanel = !masked && !visible && text !== '' && pickerInputNeedsHelp(
      text, formatPicker(calendar[index], input.locale, input.formats)
    );
    focusField(index);
    if (needsPanel) completeEditorOpen();
    if (!destroyed) {
      const copy: [string, string] = [...texts];
      copy[index] = text;
      texts = copy;
    }

    const current = (destroyed ? committedInputDraft.values : calendar)[index];
    const parsed = text ? parseFieldInput(text, current, input) : null;
    if (destroyed) {
      completeRemovedInputDraft(index, parsed);
      return;
    }

    const next = !time && picker === 'date' && parsed && current
      && timePickerSameValue(parsed, current) ? current : parsed;
    setParsedInput(index, time && text === '' ? undefined : next);
    // Endpoint restrictions decide submission, while the draft follows the parsed text.
    send(index, 'input', next ?? undefined);
    if (!destroyed && !time && next && picker === 'date') {
      const defaultPanel = endpointPanelDate(defaultPickerValue, index);
      if (!defaultPanel) syncPanel(index, 'reset', false, next);
    }
  }
  /** An owner can replace one date while the adjacent editor still has a draft. */
  function syncCommittedRange(
    next: RangePickerValue<DateType>,
    editorTexts: [string, string] | undefined,
    previousSettings: RangeTextSettings | undefined
  ) {
    const previousTexts = editorTexts && previousSettings && dateTexts(calendar, previousSettings);
    calendar = [...next];
    submit = [...next];
    if (!editorTexts) {
      // Clock editors already track their formatted calendar values individually.
      return;
    }
    if (!previousTexts) {
      setFormattedTexts(editorTexts);
      return;
    }

    syncFormattedEditors(previousTexts, editorTexts);
  }

  /** Replaces only the editors whose formatted calendar text changed. */
  function syncFormattedEditors(previous: [string, string], current: [string, string]) {
    for (const [index, text] of current.entries()) {
      if (text !== previous[index]) {
        setFormattedEditorText(index, text);
      }
    }
  }

  /** Synchronizes both editors to calendar text and drops their previous parses. */
  function setFormattedTexts(next: [string, string]) {
    texts = next;
    parsedInputs = [undefined, undefined];
  }

  /** Replaces one editor's raw text and returns its validation to the calendar value. */
  function setFormattedEditorText(index: number, text: string) {
    const next: [string, string] = [...texts];
    next[index] = text;
    texts = next;
    setParsedInput(index, undefined);
  }

  /** Changes validation for the edited endpoint without altering the other field. */
  function setParsedInput(index: number, next: DateType | null | undefined) {
    const inputs: typeof parsedInputs = [...parsedInputs];
    inputs[index] = next;
    parsedInputs = inputs;
  }

  function inputInvalid(index: number) {
    if (time) {
      const value = calendar[index];
      return parsedInputs[index] === null || !!value && timeRangeInvalid(value, time, clock, index);
    }
    if (readOnly || !texts[index]) {
      return false;
    }
    const typed = parsedInputs[index];
    const candidate = typed === undefined ? calendar[index] : typed;
    if (!candidate) {
      return true;
    }

    const typeOnly = picker === 'date' || picker === 'quarter' || picker === 'week';
    const reference = typeOnly ? undefined : from();
    return invalid(candidate, index, reference, picker, typeOnly);
  }

  /** Reports restrictions on the selected endpoint without parsing a read-only label. */
  function readOnlyDateInvalid(index: number) {
    const date = calendar[index];
    if (!date) {
      return false;
    }

    return !fields.isValidate(date)
      || invalidCalendarDate(date, index, undefined, picker, true, liveDateRestrictions);
  }

  function editorInput(index: number, event: PickerEditorEvent<Event>) {
    if (!maskInputs[index].nativeInput(event)) {
      inputChange(index, event.currentTarget.value);
    }
  }
  /** Keeps the native input callback on the editor, before the click reaches the selector. */
  function editorClick(event: PickerEditorEvent<MouseEvent>) {
    if (isPickerInputEvent(event)) {
      onclick?.call(event.currentTarget, event);
    }
  }
  function editorFocus(index: number, event: PickerEditorEvent<FocusEvent>) {
    container.cancelClose();
    maskInputs[index].focus();
    const previous = interaction.activeIndex;
    focusField(index);
    if (destroyed) {
      return;
    }
    if (previous !== index && interaction.currentIndex === index) {
      restoreInvalidEditorText(previous);
    }

    const info: RangePickerInfo = { range: index === 0 ? 'start' : 'end' };
    publishRangeAction(() => {
      if (time) {
        (time.onfocus ?? time.onFocus)?.(event, info);
        return;
      }

      const retainedFocus = onFocus?.bind(callbackOwner);
      if (isPickerInputEvent(event)) {
        onfocus?.(event);
      }
      if (destroyed) {
        retainedFocus?.(event, info);
      }
      else {
        onFocus?.(event, info);
      }
    });
    if (!destroyed) container.refreshAfterInteraction('focus');
  }
  function editorBlur(
    index: number,
    event: PickerEditorEvent<FocusEvent>,
    renderedInvalid: boolean
  ) {
    maskInputs[index].blur();
    if (publishingOwnerAction || destroyed) {
      completeConnectedBlur(index, event, renderedInvalid);
      return;
    }
    blurInput(index, event);
  }

  /** Native blur during an owner update can precede Svelte's destruction callback. */
  function publishRangeAction(publish: () => void) {
    const previous = publishingOwnerAction;
    publishingOwnerAction = true;
    try {
      publish();
    }
    finally {
      publishingOwnerAction = previous;
    }
  }

  /** Retains the connected editor's callbacks for native blur during removal. */
  function captureEditorBlur() {
    const timeProps = time;
    return {
      clockMode: Boolean(timeProps),
      preserveText: preserveInvalidOnBlur,
      textSettings: { locale: lang.locale, formats },
      clock: timeProps && (timeProps.onblur ?? timeProps.onBlur)?.bind(timeProps),
      native: onblur?.bind(callbackOwner),
      calendar: onBlur?.bind(callbackOwner)
    };
  }

  function completeConnectedBlur(
    index: number, event: PickerEditorEvent<FocusEvent>, renderedInvalid: boolean
  ) {
    const context = committedBlur;
    const invalid = context.clockMode ? parsedInputs[index] === null : renderedInvalid;
    const erased = texts[index] === '' && calendar[index] !== null;
    if (!destroyed && editorBecameInactive(index, event.relatedTarget) && !context.preserveText
      && (invalid || erased)) {
      restoreEditorText(index, context.textSettings);
    }

    const info: RangePickerInfo = { range: index === 1 ? 'end' : 'start' };
    if (context.clockMode) {
      context.clock?.(event, info);
    }
    else {
      if (isPickerInputEvent(event)) context.native?.(event);
      context.calendar?.(event, info);
    }
    if (!destroyed) handleBlurWithin(event);
  }

  /** Only the first enabled endpoint receives the component autofocus request. */
  function editorAutofocus(index: 0 | 1) {
    if (attributes.autofocus != null) {
      return null;
    }
    return autoFocus && firstEnabledEditor === index;
  }

  /** Keeps a separate mask, accessibility state, and active-endpoint indicator. */
  function editorAttributes(index: 0 | 1): DatePickerEditorAttributes {
    const nativeAttributes: object = attributes;
    const describedBy = [attributes['aria-describedby'], field?.describedBy].filter(Boolean);
    const range = index === 0 ? 'start' : 'end';
    const fieldId = index === 0
      ? typeof id === 'string' ? id : id?.start ?? field?.id
      : typeof id === 'object' ? id.end : undefined;
    const inputError = inputInvalid(index);
    const editorInvalid = editorKeySnapshot?.invalid[index]
      ?? (!time && readOnly ? readOnlyDateInvalid(index) : inputError);
    return {
      ...nativeAttributes,
      ...pickerEditorServerAutofocus(editorAutofocus(index)),
      tabindex: attributes.tabindex ?? tabIndex,
      id: fieldId,
      name: name ?? field?.name,
      placeholder: time ? timePlaceholder?.[index]
        : placeholder?.[index] ?? periodPlaceholder?.[index],
      type: 'text',
      role: 'combobox',
      'aria-haspopup': 'dialog',
      'aria-expanded': visible && active === index,
      'aria-controls': popupId,
      'aria-invalid': editorInvalid || field?.invalid || resolvedStatus === 'error'
        || attributes['aria-invalid'] || undefined,
      'aria-describedby': describedBy.join(' ') || undefined,
      required: attributes.required ?? field?.required,
      disabled: blocked[index],
      readonly: readOnly,
      autocomplete: attributes.autocomplete ?? autoComplete ?? 'off',
      value: maskInputs[index].value,
      defaultValue: maskInputs[index].value,
      class: semantic?.classes.input,
      style: semantic?.styles.input,
      size: editorSize,
      'data-range': time || components?.input ? range : undefined,
      ...maskEvents[index],
      oninput: event => editorInput(index, event),
      onclick: editorClick,
      onfocus: event => editorFocus(index, event),
      onblur: event => editorBlur(index, event, inputError),
      onkeydown: event => keyboard(event, index)
    };
  }
  function keyboard(
    event: PickerEditorEvent<KeyboardEvent>,
    index: number
  ) {
    const shared = (_event: KeyboardEvent, maskKey?: PickerMaskSharedKey) => {
      return time ? clockEditorKey(time, event, index, maskKey)
        : calendarEditorKey(event, index, maskKey);
    };
    if (!maskInputs[index].keydown(event, shared)) shared(event);
  }

  /** Captures the calendar handler after the native gate and before any picker action. */
  function calendarEditorKey(
    event: PickerEditorEvent<KeyboardEvent>,
    index: number,
    maskKey?: PickerMaskSharedKey
  ) {
    const retained = onKeyDown;
    if (isPickerInputEvent(event)) {
      onkeydown?.(event);
    }

    const notify = (destroyed ? retained : onKeyDown)?.bind(callbackOwner);
    if (destroyed || event.defaultPrevented || event.isComposing || blocked[index]) {
      notify?.(event);
      return false;
    }

    void calendarEditorAction(event, index, notify, maskKey);
    return !destroyed;
  }

  /** Retains the clock editor's handler across confirmation, including owner removal. */
  function clockEditorKey(
    owner: TimeRangePickerRuntimeProps<DateType>,
    event: PickerEditorEvent<KeyboardEvent>,
    index: number,
    maskKey?: PickerMaskSharedKey
  ) {
    let notify = owner.onKeyDown;
    if (isPickerInputEvent(event)) {
      const nativeKey = owner.onkeydown;
      if (nativeKey) {
        nativeKey(event);
        notify = undefined;
      }
    }
    else {
      notify = notify?.bind(owner);
    }

    if (destroyed || event.defaultPrevented || event.isComposing || blocked[index]) {
      notify?.(event);
      return false;
    }
    if (event.key === 'Enter') {
      withRangeEditorKey('confirm', () => confirmClockOnEnter(event, index, notify, maskKey));
      return !destroyed;
    }
    if (event.key === 'Escape') {
      cancelRangeOnEscape(event, active, notify);
      return false;
    }
    if (event.key === 'Tab') {
      confirmRangeOnTab(event, notify);
      return !destroyed && !event.defaultPrevented;
    }

    notify?.(event);
    if (destroyed || event.defaultPrevented) {
      return false;
    }
    if (event.key === 'ArrowDown' && !maskKey) {
      event.preventDefault();
      void focusClockPanelFromEditor();
    }
    return true;
  }

  /** Confirms valid text first, then checks whether Enter may open a closed clock. */
  function confirmClockOnEnter(
    event: PickerEditorEvent<KeyboardEvent>,
    index: number,
    notify: TimeRangePickerRuntimeProps<DateType>['onKeyDown'],
    maskKey?: PickerMaskSharedKey
  ) {
    const opened = visible;
    if (maskKey ? maskKey.enterValid : parseFieldInput(texts[index], calendar[index])) {
      send(index, 'keyboard-submit');
    }

    completeRangeEnter(event, notify, opened);
  }

  /** Moves keyboard focus into the mounted clock or its authored replacement. */
  async function focusClockPanelFromEditor() {
    requestOpen(true);
    await tick();
    if (destroyed) {
      return;
    }
    if (panelReplacement || mode !== 'time') {
      const date = dates.formatKey(replacementValue(0), 'YYYY-MM-DD', lang.locale);
      focusPickerPanel(popup, mode, date);
      return;
    }

    const selected = popup?.querySelector<HTMLButtonElement>(
      '[data-picker-time-cell-selected] button:not(:disabled)'
    );
    const button = selected ?? popup?.querySelector<HTMLButtonElement>(
      'button[data-picker-time-control]:not(:disabled)'
    );
    button?.focus();
  }

  async function calendarEditorAction(
    event: PickerEditorEvent<KeyboardEvent>,
    index: number,
    notify: typeof onKeyDown,
    maskKey?: PickerMaskSharedKey
  ) {
    if (event.key === 'Escape') {
      cancelRangeOnEscape(event, index, notify);
      return;
    }
    if (event.key === 'Enter') {
      withRangeEditorKey('confirm', () => confirmRangeOnEnter(event, index, notify, maskKey));
      return;
    }
    if (event.key === 'Tab') {
      confirmRangeOnTab(event, notify);
      return;
    }

    notify?.(event);
    if (!destroyed && !event.defaultPrevented && event.key === 'ArrowDown' && !maskKey
      && (picker === 'date' || providedMode !== undefined)) {
      event.preventDefault();
      requestOpen(true);
      await tick();
      if (!destroyed) {
        const date = dates.formatKey(view, 'YYYY-MM-DD', lang.locale);
        focusPickerPanel(popup, mode, date);
      }
    }
  }
  /** Submits before reporting Enter. Forward focus is independent of the fallback open. */
  function confirmRangeOnEnter(
    event: PickerEditorEvent<KeyboardEvent>,
    index: number,
    notify: typeof onKeyDown,
    maskKey?: PickerMaskSharedKey
  ) {
    const opened = visible;
    const heldClosed = !opened && open === false;
    if (!opened) {
      focused = true;
      applyRangeAction(index, 'field-switch');
    }
    if (!destroyed) {
      const text = maskInputs[index].value;
      const canSubmit = maskKey ? maskKey.enterValid : parseFieldInput(text, calendar[index]) !== null;
      if (canSubmit && !destroyed) {
        applyRangeAction(active, 'keyboard-submit');
      }
    }

    completeRangeEnter(event, notify, opened);
    focusNextRangeField(heldClosed);
  }

  /** Tab confirms the last calendar draft before the browser moves focus. */
  function confirmRangeOnTab(event: PickerEditorEvent<KeyboardEvent>, notify: typeof onKeyDown) {
    withRangeEditorKey('confirm', () => {
      send(active, 'keyboard-submit-weak');
      notify?.(event);
    });
  }

  /** The Enter that began in a closed editor can still request opening after owner removal. */
  function completeRangeEnter(
    event: PickerEditorEvent<KeyboardEvent>, notify: typeof onKeyDown, opened: boolean
  ) {
    notify?.(event);
    const openPanel = !opened && !event.defaultPrevented;
    event.preventDefault();
    if (openPanel) {
      completeEditorOpen();
    }
  }

  /** Reports Escape after the rollback and before requesting close. */
  function cancelRangeOnEscape(
    event: PickerEditorEvent<KeyboardEvent>, index: number, notify: typeof onKeyDown
  ) {
    const close = captureClose();
    withRangeEditorKey('escape', () => {
      send(index, 'esc');
      notify?.(event);
    });

    event.preventDefault();
    event.stopPropagation();
    completeClose(close);
  }

  /** Keeps the initiating editor readable during synchronous owner replacement or rollback. */
  function withRangeEditorKey(kind: 'confirm' | 'escape', handle: () => void) {
    const previous = editorKeySnapshot;
    const texts = previous?.texts ?? displayedTexts;
    const invalid = previous?.invalid ?? inputs().map(editor =>
      editor && editor.getAttribute('aria-invalid') === 'true');
    editorKeySnapshot = { kind, texts, invalid };

    try {
      handle();
    }
    finally {
      editorKeySnapshot = previous;
    }
  }

  /** Clearing the selection cannot reopen the panel through the selector. */
  function handleClear(event: MouseEvent) {
    event.stopPropagation();
    const close = captureClose();
    const notifyClear = onClear?.bind(callbackOwner);
    interaction.reset();
    revision++;
    commit(null);
    completeClose(close);
    publishRangeAction(() => notifyClear?.());
  }

  /** Resolves a supplied pair or calls its factory without binding a receiver. */
  function readRangePreset(preset: RangePickerPreset<DateType>) {
    const value = preset.value;
    return typeof value === 'function' ? value() : value;
  }

  /** Evaluates each visit and retains an accepted preview while updates are disabled. */
  function previewPreset(preset: RangePickerPreset<DateType>) {
    const allowsPreview = previewValue === 'hover';
    const value = readRangePreset(preset);
    if (!allowsPreview || destroyed) {
      return;
    }

    const next = rangePair(value);
    hover = null;
    presetHover = next;
  }

  /** Leaves any cell preview intact if the pointer reached that cell before this leave. */
  function handleClearPresetPreview() {
    if (previewValue === 'hover') {
      presetHover = null;
    }
  }

  /** Reads the preset again for submission because the hover result is temporary. */
  function selectPreset(preset: RangePickerPreset<DateType>) {
    const value = readRangePreset(preset);
    const next = rangePair(value);
    interaction.reset();
    revision++;
    submitPresetRange(next);
  }

  /** Keeps the submitted pair and publication stable while the owner changes restrictions. */
  function submitPresetRange(next: RangePickerValue<DateType>) {
    const selection = rangeSelectionOptions();
    const pair = orderedRange(next, selection.ordering, selection.disabledFields);
    const previous = committed;
    const samePair = time ? sameTimeRange : sameRange;
    const notify = onChange?.bind(callbackOwner);
    const textSettings = { locale: selection.locale, formats };
    const retainedClose = captureClose();
    const restrictions = retainRangeRestrictions();

    changeCalendar(pair);
    const allowed = destroyed ? allowedRemovedRange(pair, selection, restrictions)
      : validLiveRange(pair, selection);
    if (!allowed) {
      return;
    }

    const close = destroyed ? retainedClose : captureClose();
    if (!destroyed && (time || value === undefined)) internalValue = [...pair];
    if (!samePair(pair, previous) && notify) {
      const text = pair.some(Boolean) ? dateTexts(pair, textSettings) : null;
      publishRangeAction(() => notify([...pair], text));
    }
    completeClose(close);
  }
  function setTimePanel(
    index: number,
    next: DateType,
    source: PickerPanelUpdateSource,
    event?: { previous: [DateType, DateType]; modes: RangePickerMode; }
  ) {
    const pair = event?.previous ?? panelValues();
    const changed = !dates.sameTime(pair[index], next);
    const copy: [DateType, DateType] = [...pair];
    copy[index] = next;
    storePanelDate(index, next);
    if (changed) {
      publishRangeAction(() => time?.onPickerValueChange?.(copy, {
        range: index === 1 ? 'end' : 'start', source, mode: event?.modes ?? panelModes()
      }));
    }
  }
  function syncTimePanel(index: number, resetDefault: boolean, preserve: boolean) {
    const defaultPanel = endpointPanelDate(defaultPickerValue, index);
    let next: DateType | null | undefined;
    if (defaultPanel) {
      if (!resetDefault) {
        return;
      }
      next = defaultPanel;
    }
    else if (preserve) {
      next = panelValues()[index ^ 1];
    }
    else {
      next = pickerPanelSelectionDate(calendar[index] ?? calendar[index ^ 1]);
    }
    if (!next) {
      return;
    }
    if (!defaultPanel) {
      if (minDate && dates.isBefore(next, minDate)) next = minDate;
      if (maxDate && dates.isAfter(next, maxDate)) next = maxDate;
    }
    setTimePanel(index, next, 'reset');
  }
  /** OK reports the draft range before switching fields or committing the value. */
  function confirmField() {
    const index = active;
    // The onOk handler can change value or open in the same operation.
    const accepted = onOk && committed;
    const opened = visible;
    if (time && !calendar[index] && clock.defaultOpenValue) {
      send(index, 'panel-intermediate', clock.defaultOpenValue);
    }
    if (destroyed) {
      return;
    }

    const finishRemoved = onOk && retainRangeConfirmation(index, accepted, opened);
    publishRangeAction(() => onOk?.([...calendar]));
    if (destroyed) {
      finishRemoved?.();
      return;
    }
    send(index, 'confirm', undefined, (field, all) => submitField(field, all, accepted, opened));
  }

  /** Keeps the data needed to finish a final confirmation after synchronous removal. */
  function retainRangeConfirmation(
    index: number,
    accepted: RangePickerValue<DateType> | undefined,
    opened: boolean,
    selectedDate?: DateType
  ) {
    const original: RangePickerValue<DateType> = selectedDate === undefined
      ? calendar : [...calendar];
    if (selectedDate !== undefined) original[index] = selectedDate;
    const selection = rangeSelectionOptions();
    const { disabledFields, allowsEmpty, ordering, locale } = selection;
    const touchedFields = interaction.triggeredFields;
    const submittedCount = touchedFields.length + Number(!touchedFields.includes(index));
    const enabledCount = disabledFields.filter(value => !value).length;
    if (submittedCount < enabledCount
      || original[index] === null && !allowsEmpty[index]) {
      return undefined;
    }

    const next: RangePickerValue<DateType> = [...submit];
    next[index] = original[index];
    const previous = accepted ?? committed;
    const textSettings = { locale, formats };
    const close = captureClose(opened);
    const publishCalendar = onCalendarChange?.bind(callbackOwner);
    const publishValue = onChange?.bind(callbackOwner);
    const settings = retainRangeRestrictions();

    return () => {
      const pair = orderedRange(next, ordering, disabledFields);
      const samePair = settings.time ? sameTimeRange : sameRange;
      if (!samePair(original, pair)) {
        const sameDate = settings.time ? timePickerSameValue : dates.sameValue;
        const range = sameDate(original[0], pair[0]) ? 'end' : 'start';
        publishCalendar?.([...pair], dateTexts(pair, textSettings), { range });
      }

      const allowed = allowedRemovedRange(pair, selection, settings);
      if (allowed && !samePair(previous, pair)) {
        publishValue?.([...pair], pair.some(Boolean) ? dateTexts(pair, textSettings) : null);
      }
      completeClose(close);
    };
  }

  function retainRangeRestrictions() {
    const timeProps = time;
    if (timeProps) {
      return {
        time: {
          minDate: timeProps.minDate,
          maxDate: timeProps.maxDate,
          disabledDate: timeProps.disabledDate?.bind(timeProps),
          disabledTime: timeProps.disabledTime?.bind(timeProps)
        },
        clock
      };
    }

    return {
      calendar: {
        ...liveDateRestrictions,
        disabledDate: disabledDate?.bind(callbackOwner),
        disabledTime: disabledTime?.bind(callbackOwner)
      }
    };
  }

  /** Validates a captured pair without reading from the removed endpoints. */
  function allowedRemovedRange(
    pair: RangePickerValue<DateType>,
    selection: ReturnType<typeof rangeSelectionOptions>,
    settings: ReturnType<typeof retainRangeRestrictions>
  ) {
    const { disabledFields, allowsEmpty, ordering, selectionPicker } = selection;
    if (settings.time) {
      const { time: rules, clock: clockRules } = settings;
      return validTimeRange(pair, allowsEmpty, ordering, disabledFields,
        (date, index, info) => timeRangeInvalid(date, rules, clockRules, index, info));
    }

    const { calendar: rules } = settings;
    return validRange(pair, allowsEmpty, ordering, disabledFields, (date, index, reference) => {
      const other = index ^ 1;
      return !fields.isValidate(date)
        || crossesLockedBoundary(date, index, selectionPicker, pair[other], disabledFields[other],
          rules.locale)
        || invalidCalendarDate(date, index, reference, selectionPicker,
          selectionPicker === 'date' && index === 0, rules);
    }, selectionPicker, rules.locale);
  }
  /** OK needs the active field's date. Range submission accounts for allowEmpty. */
  function canConfirmDate() {
    const selected = calendar[active];
    if (!selected) {
      return false;
    }

    const reference = picker === 'quarter' || picker === 'week' ? undefined : from();
    return !invalid(selected, active, reference);
  }

  /** Aligns Now to the active endpoint's clock rules before confirming it. */
  function handleConfirmCurrentEndpoint() {
    const index = active;
    const current = adapter.getNow();
    const restrictions = time || showTime ? timeRestriction : undefined;
    const next = validPickerTime(current, clock, restrictions);
    const finishRemoved = onCalendarChange
      && retainRangeConfirmation(index, undefined, visible, next);

    const outcome = send(index, 'confirm', next);
    if (outcome === 'removed-before-submit') finishRemoved?.();
  }

  function timeNowDisabled(date: DateType) {
    if (!time) {
      return false;
    }
    const other = calendar[active ^ 1];
    return !!(blocked[active ^ 1] && other && !dates.sameTime(other, date)
      && (active === 1 ? dates.isAfter(other, date) : dates.isAfter(date, other)))
      || timePickerDateDisabled(date, {
        minDate, maxDate,
        disabledDate: next => !!time.disabledDate?.(next, { type: 'time', from: from() })
      });
  }
  /** Keeps the focused endpoint or starts from the first enabled field. */
  function handleRootClick(event: MouseEvent & { currentTarget: HTMLDivElement; }) {
    if (!pickerSelectorEventPath(event, popup)) {
      return;
    }
    const firstEnabled = blocked.findIndex(disabled => !disabled);
    const clock = time;
    const notifyClick = clock ? clock.onclick ?? clock.onClick : onClick?.bind(callbackOwner);
    if (firstEnabled !== -1) {
      const root = event.currentTarget;
      if (!root.contains(getPopupActiveElement(root))) {
        inputs()[firstEnabled]?.focus();
      }
      completeEditorOpen();
    }

    if (notifyClick && (firstEnabled !== -1 || !clock)) {
      publishRangeAction(() => notifyClick(event));
    }
  }
  /** The separator and adornments keep the endpoint focused during the mouse press. */
  function handleRootMouseDown(event: MouseEvent & { currentTarget: HTMLDivElement; }) {
    const path = pickerSelectorEventPath(event, popup);
    if (!path) {
      return;
    }
    if (!inputs().some(editor => editor && path.includes(editor))) {
      event.preventDefault();
    }
    onMouseDown?.(event);
  }
  /** Returns focus to the picker's scope before a pending close can run. */
  function recordPickerFocus() {
    container.cancelClose();
    focused = true;
  }

  /** In the popup, the event belongs to the current range endpoint. */
  function handlePanelFocusIn(event: DatePickerFocusEvent) {
    recordPickerFocus();
    if (time) {
      requestOpen(true);
      (time.onfocus ?? time.onFocus)?.(event, { range: active === 1 ? 'end' : 'start' });
    }
    else {
      onFocus?.(event, { range: active === 1 ? 'end' : 'start' });
    }
  }

  /** Snapshot the active endpoint before restoring focus can dispatch another callback. */
  function handlePanelFocusOut(event: DatePickerFocusEvent) {
    if (publishingOwnerAction || destroyed) {
      // Removing a focused authored control can blur it after derived props are disposed.
      const context = committedBlur;
      const notify = context.clockMode ? context.clock : context.calendar;
      const range = interaction.activeIndex === 1 ? 'end' : 'start';
      notify?.(event, { range });
      return;
    }
    if (time) {
      if (!restoreDisabledPickerPanelFocus(event)) {
        handleBlurWithin(event);
      }
      (time.onblur ?? time.onBlur)?.(event, { range: active === 1 ? 'end' : 'start' });
      return;
    }

    const range = active === 1 ? 'end' : 'start';
    if (visible) {
      restoreDisabledPickerPanelFocus(event);
    }
    onBlur?.(event, { range });
  }

  function handleTimeHover(next: DateType | null) {
    if (previewValue !== 'hover') {
      return;
    }
    // A cell can report mouseleave after the pointer has already reached a preset.
    if (next) {
      presetHover = null;
    }
    hover = next;
    if (!next) restoreEditorText(active);
  }
  export function focus(
    options?: FocusOptions & { index?: 0 | 1; cursor?: 'start' | 'end' | 'all'; }
  ) {
    const input = inputs()[options?.index ?? firstEnabledEditor];
    input?.focus(options);
    if (options?.cursor) {
      input?.setSelectionRange(
        options.cursor === 'end' ? input.value.length : 0,
        options.cursor === 'start' ? 0 : input.value.length
      );
    }
  }
  export function blur() {
    inputs().forEach(input => input?.blur());
  }
  onMount(() => {
    if (attributes.autofocus)
      focus();
  });
</script>

<style>
  [data-picker-popup] {
    position:var(--ant-overlay-position, fixed);
    min-width:var(--ant-picker-popup-anchor-width, 0px);
    max-width:var(--ant-picker-popup-max-width, none);
    margin:0;
    padding-block:calc(var(--ant-size-popup-arrow, 16px) * 2 / 3);
    padding-inline:0;
    border:0;
    background:transparent;
    overflow:visible;
  }
  [data-picker-popup]:where([data-picker-document-scroll]) {
    position:var(--ant-overlay-position, absolute);
  }
  [data-picker-clear] {
    padding:0;
    border:0;
    background:transparent;
    cursor:pointer;
  }
  [data-picker-clear]:focus-visible {
    opacity:1;
    outline:2px solid var(--ant-color-primary);
  }
  [data-picker-current] {
    padding:0;
    border:0;
    background:transparent;
    color:var(--ant-color-link);
    font:inherit;
    cursor:pointer;
  }
  [data-picker-current]:disabled {
    color:var(--ant-color-text-disabled);
    cursor:not-allowed;
  }
  [data-picker-presets] button {
    border:0;
    padding:0;
    background:transparent;
    color:inherit;
    font:inherit;
    cursor:pointer;
  }
</style>

{#snippet dateCalendar(calendarMode: DatePickerCalendarMode, offset: number)}
  <DatePickerCalendar
    dateOperations={dates}
    classNames={dateSemantic?.classes.popup}
    styles={dateSemantic?.styles.popup}
    picker={renderedPanel.picker}
    showWeek={renderedPanel.showWeek}
    {...renderedPanel.navigationIcons}
    prefixCls={prefix}
    panel={offset
      ? offsetPickerPanel(renderedPanel.date, renderedPanel.picker, offset)
      : renderedPanel.date}
    timeTemplate={renderedPanel.clockEditor
      ? renderedPanel.date : offset ? undefined : renderedPanel.timeTemplate}
    selected={renderedPanel.selected}
    range={renderedPanel.range}
    hovered={renderedPanel.hovered}
    onHover={time && calendarMode !== 'date' ? handleTimeHover : handleDateHover}
    mode={calendarMode}
    periodNavigation={renderedPanel.controlledMode || calendarMode !== renderedPanel.picker}
    locale={renderedPanel.timeLocale
      ?? (offset ? renderedPanel.secondPanelLocale : renderedPanel.panelLocale)}
    cellRender={renderedPanel.cellRender}
    cellRange={renderedPanel.cellRange}
    restrictions={renderedPanel.calendarRestrictions}
    now={renderedPanel.now}
    direction={renderedPanel.direction}
    showPrevious={!offset}
    showNext={Boolean(offset) || !renderedPanel.multiplePanels}
    onSelect={date => selectDate(date, offset)}
    onNavigate={(date, fromHeader) => navigatePanel(date, offset, fromHeader)}
    onModeChange={(next, date) => changePanelMode(next, date, offset)}
  />
{/snippet}

{#snippet replacementPanelBody(offset: number)}
  {#if renderedPanel.panelReplacement}
    {@const context = offset ? readSecondReplacementContext() : readFirstReplacementContext()}
    <PickerPanelReplacement panel={renderedPanel.panelReplacement} {context} prefixCls={prefix}
      dateCell={renderedPanel.cellRender} timeCell={renderedPanel.timeCellRender} />
  {/if}
{/snippet}

{#snippet datePanelLayout()}
  {@const { mode: panelMode, withTime, dateTime, multiplePanels: paired, confirm: panelConfirm } = renderedPanel}
  {@const showCurrentDate = panelMode === 'date' && renderedPanel.showCurrent}
  <div class={`${prefix}-panel-layout`} data-picker-panel-layout>
        {#if renderedPanel.presets?.length}<div data-picker-presets class={`${prefix}-presets`}><ul>{#each renderedPanel.presets as preset, index (index)}<li><button
            type="button"
            onpointerenter={() => previewPreset(preset)}
            onpointerleave={handleClearPresetPreview}
            onclick={() => selectPreset(preset)}
          >{#if typeof preset.label === 'function'}{@render preset.label()}
            {:else if Array.isArray(preset.label)}<RenderContent value={preset.label} />
            {:else}{typeof preset.label === 'boolean' ? null : preset.label}{/if}</button></li>{/each}</ul></div>{/if}
        <div><div class={paired ? `${prefix}-panels` : undefined}>
          <div class={[`${prefix}-panel`,
            renderedPanel.direction === 'rtl' && `${prefix}-panel-rtl`]}
            data-picker-authored-panel={renderedPanel.panelReplacement ? true : undefined} tabindex="-1">
            {#if renderedPanel.panelReplacement}
              {@render replacementPanelBody(0)}
            {:else}<div class={withTime && panelMode === 'date'
              ? `${prefix}-datetime-panel`
              : undefined}>
            {#if panelMode !== 'time'}{@render dateCalendar(panelMode, 0)}{/if}
            {#if dateTime}
              <DatePickerTimePanel
                dateOperations={dates}
                bind:this={timePanel}
                scrollMemory={timeScroll}
                scrollActive={visible}
                classNames={dateSemantic?.classes.popup}
                styles={dateSemantic?.styles.popup}
                prefixCls={prefix}
                value={renderedPanel.dateTimeValue}
                selectedValue={renderedPanel.selected}
                config={renderedPanel.clock}
                showColumns={withTime}
                format={renderedPanel.timeFormat}
                locale={renderedPanel.panelLocale}
                now={renderedPanel.now}
                cellRender={renderedPanel.cellRender}
                cellRange={renderedPanel.cellRange}
                disabledTime={withTime ? readPanelTimeRestriction() : undefined}
                onSelect={selectTime}
                onHover={handleTimeHover}
              />
            {/if}
          </div>{/if}</div>
          {#if paired && panelMode !== 'time'}
            <div class={[`${prefix}-panel`,
              renderedPanel.direction === 'rtl' && `${prefix}-panel-rtl`]}
              data-picker-authored-panel={renderedPanel.panelReplacement ? true : undefined} tabindex="-1">
              {#if renderedPanel.panelReplacement}
                {@render replacementPanelBody(1)}
              {:else}
                {@render dateCalendar(panelMode, 1)}
              {/if}
            </div>
          {/if}
        </div>
        {#if authoredPanel.hasFooter || panelConfirm || showCurrentDate}
        <div class={[`${prefix}-footer`, dateSemantic?.classes.popup.footer]}
          style={dateSemantic?.styles.popup.footer}>
          {#if authoredPanel.hasFooter}<div class={`${prefix}-footer-extra`} data-picker-authored-content>
            {#if typeof renderedPanel.renderExtraFooter === 'function'}
              {@render renderedPanel.renderExtraFooter(panelMode)}
            {:else}<RenderContent value={authoredPanel.footer} />{/if}
          </div>{/if}
          {#if panelConfirm || showCurrentDate}<ul class={`${prefix}-ranges`}>{#if showCurrentDate}<li class={`${prefix}-now`}><button type="button" data-picker-current class={`${prefix}-now-btn`} disabled={pickerDateDisabled(
            renderedPanel.now,
            renderedPanel.calendarRestrictions
          )} onclick={handleConfirmCurrentEndpoint}>{withTime ? lang.now : lang.today}</button></li>{/if}
            {#if panelConfirm}<li class={`${prefix}-ok`}>
              <PickerConfirmButton component={components?.button}
                disabled={readConfirmDisabled()} onclick={confirmField} children={lang.ok} />
            </li>{/if}</ul>{/if}</div>{/if}
        </div>
      </div>
{/snippet}

{#snippet timePanelLayout()}
  {@const { mode: panelMode, confirm: panelConfirm, showCurrent: showCurrentTime } = renderedPanel}
  <div class={`${prefix}-panel-layout`} data-picker-panel-layout>
    {#if renderedPanel.presets?.length}<div data-picker-presets class={`${prefix}-presets`}><ul>
      {#each renderedPanel.presets as preset, index (index)}<li><button
        type="button"
        onmouseenter={() => previewPreset(preset)}
        onmouseleave={handleClearPresetPreview}
        onclick={() => selectPreset(preset)}
      >{#if typeof preset.label === 'function'}{@render preset.label()}
      {:else if Array.isArray(preset.label)}<RenderContent value={preset.label} />
      {:else}{typeof preset.label === 'boolean' ? null : preset.label}{/if}</button></li>{/each}
    </ul></div>{/if}
    <div>
      <div
        class={[`${prefix}-panel`, renderedPanel.direction === 'rtl' && `${prefix}-panel-rtl`]}
        data-picker-authored-panel={renderedPanel.panelReplacement ? true : undefined}
        tabindex="-1"
      >
        {#if renderedPanel.panelReplacement}
          {@render replacementPanelBody(0)}
        {:else if panelMode === 'date'}
          <div class={`${prefix}-datetime-panel`}>
            {@render dateCalendar(panelMode, 0)}
            {@render timePanelBody()}
          </div>
        {:else if panelMode !== 'time'}
          {@render dateCalendar(panelMode, 0)}
        {:else}
          {@render timePanelBody()}
        {/if}
      </div>
      {#if panelConfirm || showCurrentTime || authoredPanel.hasFooter}
        <div
          class={[`${prefix}-footer`, semantic?.classes.popup.footer]}
          style={semantic?.styles.popup.footer}
        >
          {#if authoredPanel.hasFooter}<div class={`${prefix}-footer-extra`} data-picker-authored-content>
            {#if typeof renderedPanel.renderExtraFooter === 'function'}
              {@render renderedPanel.renderExtraFooter(panelMode)}
            {:else}<RenderContent value={authoredPanel.footer} />{/if}
          </div>{/if}
          {#if panelConfirm || showCurrentTime}<ul class={`${prefix}-ranges`}>
            {#if showCurrentTime}<li class={`${prefix}-now`}><button
              type="button"
              data-picker-current class={`${prefix}-now-btn`}
              disabled={timeNowDisabled(now)}
              onclick={handleConfirmCurrentEndpoint}
            >{lang.now}</button></li>{/if}
            {#if panelConfirm}<li class={`${prefix}-ok`}><PickerConfirmButton component={components?.button}
              disabled={readConfirmDisabled()}
              onclick={confirmField}
              children={lang.ok}
            /></li>{/if}
          </ul>{/if}
        </div>
      {/if}
    </div>
  </div>
{/snippet}
{#snippet timePanelBody()}
  {#if renderedPanel.timeLocale}<PickerTimePanel dateOperations={dates} prefixCls={prefix}
    bind:this={timePanel}
    value={renderedPanel.clockValue}
    pickerValue={renderedPanel.date}
    scrollMemory={timeScroll}
    scrollActive={visible}
    config={renderedPanel.clock}
    locale={renderedPanel.timeLocale}
    now={renderedPanel.now}
    disabledTime={readPanelTimeRestriction()}
    onSelect={selectTime}
    onHover={handleTimeHover}
    onConfirm={renderedPanel.confirm ? () => send(active, 'confirm') : undefined}
    cellRender={renderedPanel.timeCellRender}
    range={renderedPanel.cellRange}
    class={semantic?.classes.popup.content}
    style={semantic?.styles.popup.content}
    itemClass={semantic?.classes.popup.item}
    itemStyle={semantic?.styles.popup.item}
  />{/if}
{/snippet}{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`picker-prefix:${prefix}:${rootPrefix}`} />{/if}<div
  bind:this={rootElement} {@attach container.preparePortal}
  data-ant-picker-prefix={prefix} data-ant-picker-root-prefix={rootPrefix}
  role={time ? 'presentation' : 'group'}
  style={rootStyle}
  dir={config.direction}
  onfocusout={handleBlurWithin}
  onclick={handleRootClick}
  onmousedown={handleRootMouseDown}
  onmouseenter={onMouseEnter}
  onmouseleave={onMouseLeave}
  class={[
      `${prefix} ${prefix}-range ant-picker-css-var`,
      componentTheme.className,
      `${prefix}-${resolvedVariant}`,
      blocked.every(Boolean) && `${prefix}-disabled`,
      visible && `${prefix}-open`,
      focused && `${prefix}-focused`,
      texts.some((_, index) => inputInvalid(index)) && `${prefix}-invalid`,
      resolvedSize === 'large' && `${prefix}-large`,
      resolvedSize === 'small' && `${prefix}-small`,
      resolvedStatus && `${prefix}-status-${resolvedStatus}`,
      feedback.hasFeedback && `${prefix}-has-feedback`,
      config.direction === 'rtl' && `${prefix}-rtl`,
      compactClasses(prefix, config.direction, compact),
      time && semantic?.classes.root,
      className,
      config.rangePicker?.class,
      dateSemantic?.classes.root,
      rootClassName
    ]}>
  {#if showLeadingContent}
    <div
      class={[`${prefix}-prefix`, semantic?.classes.prefix]}
      style={semantic?.styles.prefix}
    ><RenderContent value={leadingContent} /></div>
  {/if}
  <div bind:this={startField} class={[
      `${prefix}-input ${prefix}-input-start`,
      focused && active === 0 && `${prefix}-input-active`,
      time && (presetHover || previewValue && hover && active === 0)
        && `${prefix}-input-placeholder`
    ]}>
    {#if components?.input}
      <PickerEditor editor={components.input} attributes={editorAttributes(0)}
        register={customInputs[0].register} range="start" size={resolvedSize} />
    {:else}
      <input {...editorAttributes(0)} bind:this={nativeStart} {@attach maskInputs[0].attach} />
    {/if}
  </div>
  <div class={`${prefix}-range-separator`}>{#if !time && typeof resolvedSeparator === 'function'}
    {@render resolvedSeparator()}
  {:else}<span class={`${prefix}-separator`} aria-hidden={separatorAriaHidden || undefined}>{#if resolvedSeparator === undefined}
      <OutlinedIcon name="swap-right" />
    {:else}<RenderContent value={resolvedSeparator} />{/if}</span>{/if}</div>
  <div bind:this={endField} class={[
      `${prefix}-input ${prefix}-input-end`,
      focused && active === 1 && `${prefix}-input-active`,
      time && (presetHover || previewValue && hover && active === 1)
        && `${prefix}-input-placeholder`
    ]}>
    {#if components?.input}
      <PickerEditor editor={components.input} attributes={editorAttributes(1)}
        register={customInputs[1].register} range="end" size={resolvedSize} />
    {:else}
      <input {...editorAttributes(1)} bind:this={nativeEnd} {@attach maskInputs[1].attach} />
    {/if}
  </div>
  <div class={`${prefix}-active-bar`} style={`position:absolute;`
    + `left:${bar.left}px;`
    + `width:${bar.width}px`}></div>
  {#if suffixContent !== false && suffixContent !== null && suffixContent !== ''}
    <span
      class={[`${prefix}-suffix`, semantic?.classes.suffix]}
      style={semantic?.styles.suffix}
      aria-hidden="true"
    >{#if suffixContent === undefined || suffixContent === true}
      <OutlinedIcon name={time ? 'clock-circle' : 'calendar'} />{#if feedback.hasFeedback && feedback.icon}<FormFeedbackIcon descriptor={feedback.icon} />{/if}
    {:else}<RenderContent value={suffixContent} />{/if}</span>
  {/if}
  {#if clearEnabled && (time ? calendar : committed)
      .some((date, index) => (date || time
        && (presetHover?.[index] || previewValue && index === active && hover)) && !blocked[index])}
    <button
      type="button"
      data-picker-clear class={`${prefix}-clear`}
      aria-label={lang.clear}
      onclick={handleClear}
    >{#if clearContent === null
        || typeof clearContent === 'boolean' || clearContent === ''}<span class={`${prefix}-clear-btn`}></span>
    {:else if clearContent !== undefined}<RenderContent value={clearContent} />
    {:else}<FeedbackIcon name="close-circle-filled" />{/if}</button>
  {/if}
</div><NoCompactStyle>{#key container.key}{#if container.rendered}
    {@const initialPopupStyle = untrack(() => container.style)}
    {@const panelContainerSlots = readPanelContainer()}
    {@const panelPicker = renderedPanel.clockEditor ? 'time' : renderedPanel.picker}
    {@const panelHidden = !shown || !container.present}
    <div bind:this={popup} data-picker-popup data-ant-picker-prefix={prefix} data-ant-picker-root-prefix={rootPrefix} id={popupId} popover="manual" role="dialog" tabindex="-1" aria-label={attributes['aria-label'] ?? (time ? lang.timeSelect : lang.placeholder)} hidden={panelHidden} inert={!visible} onfocusout={handleBlurWithin}
      class={[
          `${prefix}-dropdown ant-picker-css-var`,
          panelHidden && `${prefix}-dropdown-hidden`,
          componentTheme.className,
          `${prefix}-dropdown-range`,
          config.direction === 'rtl' && `${prefix}-dropdown-rtl`,
          popupPlacement && `${prefix}-dropdown-placement-${popupPlacement}`,
          container.frame.className,
          semantic?.classes.popup.root,
          time && rootClassName
        ]}
      style={initialPopupStyle}
      {@attach container.attachStyle}
      {@attach container.attachMotion}
      {@attach container.portal}
      {@attach container.attachFormBoundary}
      onclick={handlePopupClick}
      onkeydown={event => {
          if (visible && event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            send(active, 'esc');
            requestOpen(false);
            inputs()[active]?.focus();
          }
        }}>
      <div
        bind:this={popupWrapper}
        class={`${prefix}-range-wrapper ${prefix}-${panelPicker}-range-wrapper`}
      >
        <div bind:this={rangeArrow} data-picker-range-arrow class={`${prefix}-range-arrow`}
          style={`left:${rangePosition.arrow}px`}></div>
        <div
          bind:this={panelContainer}
          class={[
            `${prefix}-panel-container`,
            (renderedPanel.clockEditor || renderedPanel.panelReplacement)
              && `${prefix}-${renderedPanel.replacementMode}-panel-container`,
            panelContainerSlots.className
          ]}
          style={[
            renderedPanel.direction === 'rtl'
              ? `margin-right:${rangePosition.offset}px;margin-left:auto`
              : `margin-left:${rangePosition.offset}px;margin-right:auto`,
            panelContainerSlots.style
          ].filter(Boolean).join(';')}
          tabindex="-1"
          data-picker-authored-content={renderedPanel.panelRender ? true : undefined}
          onfocusin={handlePanelFocusIn}
          onfocusout={handlePanelFocusOut}
        >
          {#if renderedPanel.clockEditor}
            {#if typeof renderedPanel.panelRender === 'function'}{@render renderedPanel.panelRender(timePanelLayout)}
            {:else if renderedPanel.panelRender}<RenderContent value={authoredPanel.panel} />
            {:else}{@render timePanelLayout()}{/if}
          {:else if typeof renderedPanel.panelRender === 'function'}{@render renderedPanel.panelRender(datePanelLayout)}
          {:else if renderedPanel.panelRender}<RenderContent value={authoredPanel.panel} />
          {:else}{@render datePanelLayout()}{/if}
        </div>
      </div>
    </div>
{/if}{/key}</NoCompactStyle>
