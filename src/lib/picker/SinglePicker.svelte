<script lang="ts" generics="DateType extends object">
  import '../style/base.css';
  import './date-picker.css';
  // Coordinates editor text, the selected date, and the current panel. Navigation, draft input, and
  // commit are separate operations.
  import { onDestroy, tick, untrack } from 'svelte';
  import type { PickerDateOperations } from './picker-date-operations.engine';
  import type {
    DatePickerCalendarMode, DatePickerFocusEvent, DatePickerProps, DatePickerMode,
    DatePickerMultipleProps, DatePickerPicker, DatePickerPreset
  } from './date-picker.types';
  import { createMultiplePicker, emptyPickerDates } from './date-picker-multiple.model.svelte';
  import { normalizePickerFieldFormat } from './picker-mask.engine';
  import { createPickerMaskInput, type PickerMaskSharedKey } from './picker-mask-input.model.svelte.js';
  import {
    createPickerEditor, isPickerInputEvent, pickerEditorMaskEvents, pickerEditorServerAutofocus,
    pickerEditorSize, pickerInputNeedsHelp, usePickerEditorAutofocus, type PickerEditorEvent
  } from './picker-editor.model.svelte.js';
  import type { DatePickerEditorAttributes, DatePickerPanelContext } from './picker-components.types';
  import { createPickerPanelEngine, pickerPanelClock, pickerPanelSlot } from './picker-panel.engine';
  import { createPickerPanelUpdates, type PickerPanelUpdateSource } from './picker-panel-updates';
  import { createDatePickerEngine, pickerFormats, nextPickerPanelMode } from './date-picker.engine';
  import { datePickerEnUS } from './date-picker.locale';
  import { getPickerPlaceholder, mergeTimePickerLocale } from './picker-locale.engine';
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
  import DatePickerSelectionTags from './DatePickerSelectionTags.svelte';
  import DatePickerTimePanel from './DatePickerTimePanel.svelte';
  import { createPickerTimeScrollMemory } from './picker-time-scroll.model.svelte';
  import FeedbackIcon from '../icon/FeedbackIcon.svelte';
  import OutlinedIcon from '../icon/OutlinedIcon.svelte';
  import PickerTimePanel from './PickerTimePanel.svelte';
  import { createRangeInteraction } from './range-picker-interaction.engine';
  import {
    createTimePickerEngine, datePickerClock, timePickerClock, timePickerFormats, timePickerLang
  } from './time-picker.engine';
  import { timePickerSemantic } from './time-picker-semantic.engine';
  import { datePickerSemantic } from './date-picker-semantic.engine';
  import { pickerRootStyle } from './picker-style.engine';
  import type {
    TimePickerMultipleProps, TimePickerPreset, TimePickerRuntimeProps
  } from './time-picker.types';

  type PanelSnapshot = { previous: DateType; mode: DatePickerMode; };

  let {
    dateOperations,
    pickerCallbackOwner,
    time,
    rootTimeProps,
    standaloneTime = false,
    dateProps,
    multipleOptions: dateMultipleProps,
    timeMultipleProps,
    value,
    defaultValue,
    showTime: providedShowTime = false,
    picker = 'date',
    mode: providedMode,
    showWeek,
    format,
    pickerValue,
    defaultPickerValue,
    open,
    defaultOpen = false,
    disabledDate,
    disabledTime,
    minDate,
    maxDate,
    needConfirm,
    allowClear,
    autoFocus,
    tabIndex,
    autoComplete,
    inputReadOnly,
    preserveInvalidOnBlur = false,
    showNow: providedShowNow,
    presets,
    previewValue = 'hover',
    size,
    status,
    prefix: prefixContent,
    suffixIcon,
    variant,
    locale,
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
    renderExtraFooter,
    cellRender,
    components,
    prevIcon,
    nextIcon,
    superPrevIcon,
    superNextIcon,
    panelRender,
    placement,
    popupAlign,
    builtinPlacements,
    disabled,
    id,
    name,
    onclick,
    onkeydown,
    onblur,
    onfocus,
    class: className = '',
    rootClassName = '',
    prefixCls,
    classNames,
    styles,
    getPopupContainer,
    style,
    nativeElement = $bindable(),
    ...rawAttributes
  }: Omit<DatePickerProps<DateType>, 'picker'> & {
    dateOperations: PickerDateOperations<DateType>;
    pickerCallbackOwner: () => object;
    picker?: DatePickerPicker;
    time?: TimePickerRuntimeProps<DateType>;
    rootTimeProps?: DatePickerProps<DateType>;
    standaloneTime?: boolean;
    dateProps?: DatePickerProps<DateType>;
    tagRender?: DatePickerMultipleProps<DateType>['tagRender'];
    multipleOptions?: DatePickerMultipleProps<DateType>;
    timeMultipleProps?: TimePickerMultipleProps<DateType>;
  } = $props();
  let multipleOptions = $derived(dateMultipleProps ?? timeMultipleProps);
  const callbackOwner = untrack(() => pickerCallbackOwner());
  const dates = untrack(() => dateOperations);
  const { generateConfig: adapter, fields } = dates;
  const calendar = createDatePickerEngine(dates);
  const {
    pickerCalendarValue, pickerDateWithCalendar, samePickerPanelValue, formatPicker, parsePicker,
    pickerDateDisabled, pickerTimeDisabled, validPickerTime
  } = calendar;
  const { pickerPanelOutsideBounds, pickerPanelSelectionDate } =
    createPickerPanelEngine(dates, calendar);
  const { timePickerSameValue, timePickerDateDisabled, timePickerValidTime } =
    createTimePickerEngine(dates, calendar);

  const config = useConfig();
  const tokens = useToken();
  const { transitionName: _transitionName, tagRender: _tagRender, ...attributes } = $derived(rawAttributes);
  let prefix = $derived(config.getPrefixCls('picker', prefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getPickerPrefixCss(prefix, rootPrefix));
  const dateVariant = useVariant('datePicker', () => ({ variant }));
  const timeVariant = useVariant('timePicker', () => time ?? {});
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
  const popupId = `ant-picker-${generatedId}`;
  const initialValue = untrack(() => defaultValue ?? null);
  const initialDates = untrack(() => multipleOptions
    ? multipleOptions.defaultValue ?? emptyPickerDates
    : defaultValue ? [defaultValue] : emptyPickerDates);
  const initialSelection = untrack(() => {
    if (!multipleOptions) return undefined;

    return multipleOptions.value === undefined ? initialDates : multipleOptions.value ?? emptyPickerDates;
  });
  let internalValue = $state.raw<DateType | null>(initialValue);
  // Changing multiple changes how the shared list is displayed while preserving the accepted dates.
  let dateValues = $state.raw<readonly DateType[]>(initialDates);
  let mergedValue = $derived.by(() => {
    if (multipleOptions) return null;
    if (time && standaloneTime) return value === undefined ? internalValue : value;

    return value === undefined ? dateValues[0] ?? null : value;
  });
  const openState = createPopupOpenState(() => open ?? undefined, untrack(() => defaultOpen));
  let destroyed = false;
  let publishingOwnerAction = false;
  let closeRevision = 0;
  onDestroy(() => { destroyed = true; });
  let committedNativeBlur = untrack(() => onblur?.bind(callbackOwner));
  let committedEditorBlur = untrack(() => onBlur?.bind(callbackOwner));
  let committedPanelBlur = untrack(() => !time || rootTimeProps ? committedEditorBlur : undefined);
  $effect(() => {
    committedNativeBlur = onblur?.bind(callbackOwner);
    committedEditorBlur = onBlur?.bind(callbackOwner);
    committedPanelBlur = !time || rootTimeProps ? committedEditorBlur : undefined;
  });
  let blocked = $derived(
    disabled ?? field?.disabled ?? form?.disabled ?? config.componentDisabled
  );
  let visible = $derived(openState.value && !blocked);
  let committedOpenRequest = untrack(captureOpenRequest);
  $effect(() => { committedOpenRequest = captureOpenRequest(); });

  let actualLocale = $derived(
    { ...datePickerEnUS.lang, ...config.locale.datePicker?.lang, ...locale?.lang }
  );
  let showTime = $derived(time ? true : !multipleOptions && picker === 'date' && providedShowTime);
  let formats = $derived(time ? timePickerFormats(time, actualLocale)
    : pickerFormats({ format, showTime, picker }, actualLocale));
  let maskFormat = $derived(normalizePickerFieldFormat<DateType>(time ? time.format : format, '').mask);
  let firstFormat = $derived(formats[0]);
  let readOnly = $derived(typeof firstFormat === 'function'
    || (inputReadOnly ?? (attributes.readonly || formats.length === 0)));
  let confirm = $derived(needConfirm ?? Boolean(showTime));
  let showNow = $derived(providedShowNow === undefined ? true : providedShowNow);
  let resolvedSize = $derived(size ?? compact?.size ?? config.componentSize);
  let resolvedStatus = $derived((time ? time.status : status)
    || ('status' in itemStatus ? itemStatus.status : field?.status));
  let now = $state.raw(untrack(() => adapter.getNow()));
  let draft = $state.raw<DateType | null>(untrack(() => mergedValue));
  let internalPanel = $state.raw(
    untrack(
      () => pickerValue ?? defaultPickerValue
        ?? pickerPanelSelectionDate(mergedValue ?? initialSelection?.[0])
        ?? (time ? dates.startOf(now, 'day') : now)
    )
  );
  let panel = $derived(pickerValue ?? internalPanel);
  let terminalMode = $derived(time ? 'time' as const : picker);
  let localMode = $state<DatePickerMode>(untrack(() => terminalMode));
  let mode = $derived(providedMode ?? localMode);
  let authoredMode = $state(false);
  let replacementMode = $derived(pickerPanelSlot(mode, Boolean(showTime)));
  let panelReplacement = $derived(components?.[replacementMode]);
  let navigationIcons = $derived({ prevIcon, nextIcon, superPrevIcon, superNextIcon });
  let previousPickerMode = untrack(() => ({ picker: terminalMode, open: visible, controlled: false }));
  $effect.pre(() => {
    const current = { picker: terminalMode, open: visible, controlled: providedMode !== undefined };
    const switchedPicker = current.picker !== previousPickerMode.picker;
    const switchedTime = switchedPicker
      && (current.picker === 'time' || previousPickerMode.picker === 'time');
    if (switchedTime || (!time || rootTimeProps) && (current.controlled
      || previousPickerMode.controlled || current.open && (switchedPicker
        || !previousPickerMode.open))) {
      localMode = current.picker;
      authoredMode = false;
    }
    previousPickerMode = current;
  });
  let text = $state(
    untrack(
      () => formatPicker(
        value === undefined ? initialValue : value,
        actualLocale.locale,
        formats
      )
    )
  );
  let dirty = $state(false);
  let invalidTimeInput = $state(false);
  // Undefined means formatted calendar text, and null means an unsuccessful parse.
  let parsedDateInput = $state.raw<DateType | null | undefined>(undefined);
  let draftSource = $state<'input' | 'panel'>('input');
  let focused = $state(false);
  let nativeInput = $state<HTMLInputElement>();
  const customInput = createPickerEditor(node => maskInput.attach(node, true));
  let input = $derived(!multipleOptions && components?.input ? customInput.element : nativeInput);
  let autofocusRequest = $derived(attributes.autofocus == null ? autoFocus : null);
  usePickerEditorAutofocus(() => input, () => autofocusRequest);
  let rootElement = $state<HTMLDivElement>();
  let popup = $state<HTMLDivElement>();
  const panelFocus = preservePickerPanelFocus(() => ({
    popup, mode, date: dates.formatKey(panel, 'YYYY-MM-DD', actualLocale.locale),
    enabled: !time || providedMode !== undefined,
    editor: input
  }));
  retainPickerReplacementFocus(() => ({ popup, panel: panelReplacement, count: 1, prefix }));
  let datePanelContainer = $state<HTMLDivElement>();
  let retainedDateSelection = $state<'preset' | 'panel' | 'editor'>();
  let shown = $state(false);
  let actualPlacement = $derived(
    placement ?? (config.direction === 'rtl' ? 'bottomRight' : 'bottomLeft')
  );
  let alignedPlacement = $state<string>();
  let popupPlacement = $derived(shown ? alignedPlacement
    : `bottom${actualPlacement.endsWith('Right') ? 'Right' : 'Left'}`);
  let dateEditorValue = $derived(parsedDateInput === undefined ? draft : parsedDateInput);
  let invalid = $derived(
    time
      ? !!draft && !valid(draft) || invalidTimeInput
      : !readOnly && text !== '' && !valid(dateEditorValue)
  );
  // A read-only formatter can hide the text of an invalid date.
  let reportedInvalid = $derived(!time && readOnly ? draft !== null && !valid(draft) : invalid);
  let clockFormat = $derived(typeof rootTimeProps?.showTime === 'object'
    ? rootTimeProps.showTime?.format : undefined);
  let clock = $derived(time ? timePickerClock(
    clockFormat === undefined ? time : { ...time, format: clockFormat }, actualLocale)
    : datePickerClock({ format, showTime }, actualLocale));
  let timeFormat = $derived(
    clock.format ?? (typeof formats[0] === 'string' ? formats[0] : 'HH:mm:ss')
  );
  let panelLocale = $derived(timePickerLang(
    typeof showTime === 'object' ? showTime : {},
    actualLocale
  ));
  let datePanelValue = $derived(pickerCalendarValue(panel, clock.defaultOpenValue));
  let restrictions = $derived({ minDate, maxDate, disabledDate });
  let calendarRestrictions = $derived(time
    ? { minDate, maxDate, disabledDate: replacementDisabled }
    : { minDate, maxDate, get disabledDate() { return disabledDate; } });
  let hoverValue = $state.raw<DateType | null>(null);
  let timeLocale = $derived(time ? timePickerLang(time, actualLocale) : undefined);
  let replacementValue = $derived(time ? panel : datePanelValue);
  let previousOwnerValue = untrack(() => multipleOptions ? multipleOptions.value : value);
  let previousMergedValue = untrack(() => mergedValue);
  let formattedDateValue = $derived(time ? undefined
    : formatPicker(mergedValue, actualLocale.locale, formats));
  let previousDateText = untrack(() => formattedDateValue);
  let previousDateSettings = untrack(() => time ? undefined : { locale: actualLocale.locale, formats });
  let previousTimeMode = untrack(() => Boolean(time));
  let wasVisible = untrack(() => visible);
  let closedWhileDisabled = false;
  let datePanelWasOpen = false;
  let previousDateCalendar = untrack(() => draft);
  let panelWasOpen = false;
  const panelUpdates = createPickerPanelUpdates(() => !destroyed);
  let timePanel = $state<{ captureScroll: () => void }>();
  let actualVariant = $derived(time && standaloneTime ? timeVariant.variant : dateVariant.variant);
  let pickerConfig = $derived(time && !rootTimeProps ? config.timePicker : config.datePicker);
  let dateSemantic = $derived.by(() => {
    const settings = config.datePicker;
    const providerStyle = settings?.style;
    if (dateMultipleProps) {
      const { classNames, styles } = dateMultipleProps;
      if (!(settings?.classNames || settings?.styles || classNames || styles || providerStyle)) {
        return undefined;
      }
      const props = { ...dateMultipleProps, size: resolvedSize, disabled: blocked, status, variant };
      return datePickerSemantic(props, settings, classNames, styles, providerStyle, style);
    }
    if (rootTimeProps) {
      const { classNames, styles } = rootTimeProps;
      const props = { ...rootTimeProps, size: resolvedSize, disabled: blocked, status, variant };
      return datePickerSemantic(props, settings, classNames, styles, providerStyle, style);
    }
    if (!dateProps || !(settings?.classNames || settings?.styles
      || classNames || styles || providerStyle)) {
      return undefined;
    }

    // The public wrapper supplies the original props. The core preserves the receiver of its callbacks.
    const props = { ...dateProps, size: resolvedSize, disabled: blocked, status, variant };
    return datePickerSemantic(props, settings, classNames, styles, providerStyle, style);
  });
  let timeSemantic = $derived(time && !rootTimeProps
    ? timePickerSemantic(timeMultipleProps ?? time, config.timePicker, {
      variant: actualVariant, size: resolvedSize, disabled: blocked
    }, standaloneTime) : undefined);
  let semantic = $derived(timeSemantic ?? dateSemantic);
  let rootStyle = $derived(
    pickerRootStyle(componentTheme.style, semantic?.styles.root, style, Boolean(time))
  );
  let timeCellRender = $derived(rootTimeProps?.cellRender ?? time?.cellRender);
  let localClearConfig = $derived(time ? time.allowClear : allowClear);
  let providerClearConfig = $derived(pickerConfig?.allowClear);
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
    ? time.suffixIcon === undefined ? pickerConfig?.suffixIcon : time.suffixIcon
    : suffixIcon !== undefined ? suffixIcon : pickerConfig?.suffixIcon);
  let placeholderText = $derived.by(() => {
    if (attributes.placeholder != null) {
      return attributes.placeholder;
    }
    if (!time) {
      return getPickerPlaceholder(actualLocale, picker);
    }

    const clock = mergeTimePickerLocale(
      config.locale.datePicker?.timePickerLocale, locale?.timePickerLocale
    );
    return getPickerPlaceholder(actualLocale, 'time', clock.placeholder);
  });
  let displayText = $derived(hoverValue
    ? formatPicker(hoverValue, actualLocale.locale, formats) : text);
  let editorKeySnapshot = $state.raw<{
    text: string;
    invalid: boolean;
    calendarText?: string;
    submitting?: boolean;
  }>();
  let formattedTimeDraft = $derived(time
    ? formatPicker(draft, actualLocale.locale, formats) : undefined);
  let committedInputDraft = untrack(captureInputDraft);
  $effect(() => { committedInputDraft = captureInputDraft(); });

  let editorSize = $derived(pickerEditorSize(firstFormat, Boolean(time), () => adapter.getNow()));
  const maskInput = createPickerMaskInput(() => ({
    text: editorKeySnapshot?.text ?? displayText, mask: maskFormat, active: focused,
    helped: !!hoverValue,
    readOnly, preserveInvalidOnBlur,
    validateText: next => !!parsePicker(next, actualLocale.locale, formats),
    acceptInput: next => inputChange(next, true),
    onHelp: () => completeEditorOpen(true)
  }));
  const maskEvents = pickerEditorMaskEvents(maskInput, () => attributes);
  const multiplePicker = createMultiplePicker({
    get props() { return multipleOptions; },
    get local() { return dateValues; },
    set local(next) { dateValues = next; },
    get picker() { return terminalMode; },
    get locale() { return actualLocale.locale; },
    get formats() { return formats; },
    get disabled() { return blocked; },
    get active() { return !destroyed; },
    get calendarChange() {
      return dateMultipleProps?.onCalendarChange || timeMultipleProps?.onCalendarChange
        ? notifyMultipleCalendar : undefined;
    },
    valid,
    captureValidation
  }, dates, calendar);
  let multipleText = $derived(multipleOptions ? multiplePicker.values.map(multiplePicker.format).join(',') : '');
  let replacementSelection = $derived(multipleOptions ? multiplePicker.values : draft ? [draft] : []);
  let resetsOpenTimePanel = $derived(Boolean(time) && visible);
  let timeResetDate = $derived(replacementSelection[0]);
  let timeResetTemplate = $derived(defaultPickerValue);
  let showDateNow = $derived(!multipleOptions && mode === 'date' && showNow);
  let showTimeCurrent = $derived(!multipleOptions && showNow && (mode === 'time' || mode === 'date'));
  let clockValue = $derived(replacementSelection[0] ?? clock.defaultOpenValue ?? null);
  const readPanelView = retainPickerPanelView(() => visible, () => {
    const clockEditor = Boolean(time);
    const withTime = Boolean(showTime);
    const dateTime = !clockEditor && (mode === 'time' || withTime && mode === 'date');
    const selected = pickerPanelSelectionDate(draft) ?? null;

    return {
      picker,
      mode,
      controlledMode: providedMode !== undefined,
      direction: config.direction,
      now,
      date: panel,
      selected,
      values: multipleOptions ? multiplePicker.values : undefined,
      hovered: hoverValue ?? (multipleOptions ? null : draft),
      clockEditor,
      clockValue: clockEditor ? pickerPanelSelectionDate(clockValue) ?? null : null,
      timeTemplate: clock.defaultOpenValue,
      dateTimeValue: dateTime ? selected ?? datePanelValue : panel,
      dateTime,
      withTime,
      calendarRestrictions,
      showWeek,
      navigationIcons,
      panelLocale,
      timeLocale,
      clock,
      timeFormat,
      disabledTime,
      datePresets: presets,
      timePresets: time?.presets,
      confirm,
      showDateNow,
      showTimeCurrent,
      cellRender,
      timeCellRender,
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
  const readReplacementContext = retainPickerRenderValue(() => visible, replacementContext);
  const readConfirmDisabled = retainPickerRenderValue(() => visible, () => {
    if (multipleOptions && (!time || replacementSelection.length > 0)) {
      return !multiplePicker.canConfirm;
    }
    return !valid(time ? clockValue : draft);
  });
  const readPanelContainer = retainPickerRenderValue(() => visible, () => ({
    className: semantic?.classes.popup.container,
    style: semantic?.styles.popup.container
  }));
  $effect(() => maskInput.sync());
  const timeInteraction = createRangeInteraction<readonly DateType[]>({
    fieldCount: () => 1,
    needConfirm: () => confirm,
    allowEmpty: () => [false],
    getCalendarValue: () => [replacementSelection.length ? replacementSelection : null],
    triggerCalendarChange: (_index, next, source) => {
      if (multipleOptions) {
        multiplePicker.update(next ?? emptyPickerDates);
        return;
      }
      setDraft(next?.[0] ?? null, 'time');
      // The formatted draft effect replaces typed text only if the display changes.
      if (!destroyed && source !== 'input') {
        setFormattedText(formatPicker(draft, actualLocale.locale, formats));
      }
    },
    flushSubmit: (_index, all) => submitTimeSelection(all),
    resetValue: () => {
      if (multipleOptions) {
        multiplePicker.reset(true);
      }
      else {
        resetTimeValue();
      }
    }
  });

  const dateSelectionInteraction = createRangeInteraction<DateType[]>({
    fieldCount: () => 1,
    needConfirm: () => confirm,
    allowEmpty: () => [false],
    getCalendarValue: () => [draft ? [draft] : null],
    triggerCalendarChange: (_index, next, source) => {
      const candidate = next?.[0] ?? null;
      if (!timePickerSameValue(candidate, draft)) {
        if (source === 'panel-final' || source === 'panel-intermediate') {
          panelUpdates.deferResets(() => setDraft(candidate, 'date'));
        }
        else {
          setDraft(candidate, 'date');
        }
        if (!destroyed) setFormattedText(formatPicker(draft, actualLocale.locale, formats));
      }
    },
    isMounted: () => !destroyed,
    flushSubmit: (_index, all) => submitDraftSelection(all),
    resetValue: restoreDateSelection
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

  const timeScroll = createPickerTimeScrollMemory(() => ({
    open: visible, target: container.target, mode, clock: Boolean(time),
    showTime: Boolean(showTime), replacement: Boolean(panelReplacement)
  }), () => timePanel?.captureScroll());
  $effect(() => {
    nativeElement = rootElement;
    return () => { nativeElement = undefined; };
  });
  $effect.pre(() => {
    const list = multipleOptions;
    const next = list ? list.value : value;
    if (next === previousOwnerValue) {
      return;
    }

    previousOwnerValue = next;
    if (next === undefined) {
      // A single owner update can release value and change the selection mode.
      internalValue = null;
      dateValues = emptyPickerDates;
      return;
    }
    if (list || !time || rootTimeProps) {
      return;
    }

    const ownerClockValue = value ?? null;
    if (standaloneTime) {
      internalValue = ownerClockValue;
    }
    else {
      storeDate(ownerClockValue);
    }
  });
  $effect(() => {
    const formatted = formattedDateValue;
    const timeMode = Boolean(time);
    const settings = timeMode ? undefined : { locale: actualLocale.locale, formats };
    const previousSettings = previousDateSettings;
    previousDateSettings = settings;
    const switchedEditorMode = timeMode !== previousTimeMode;
    previousTimeMode = timeMode;
    if (!switchedEditorMode && mergedValue === previousMergedValue) {
      if (settings && previousSettings) {
        const formatChanged = settings.locale !== previousSettings.locale
          || settings.formats[0] !== previousSettings.formats[0];
        if (formatChanged) {
          // A format change can affect a draft even when the accepted value displays the same.
          const selected = untrack(() => draft);
          const previous = untrack(() => formatPicker(
            selected, previousSettings.locale, previousSettings.formats
          ));
          const current = formatPicker(selected, settings.locale, settings.formats);
          if (current !== previous) setFormattedText(current);
        }
        else if (formatted !== previousDateText) {
          setFormattedText(formatPicker(untrack(() => draft), settings.locale, settings.formats));
        }
      }
      previousDateText = formatted;
      return;
    }

    const rendered = formatted ?? formatPicker(mergedValue, actualLocale.locale, formats);
    const keepText = !switchedEditorMode && untrack(() => {
      const retainsEdit = retainedDateSelection === 'editor' || preserveInvalidOnBlur && !visible;
      return retainsEdit && formatPicker(draft, actualLocale.locale, formats) === rendered;
    });
    if (!keepText) setFormattedText(rendered);
    draft = mergedValue;
    dirty = false;
    retainedDateSelection = undefined;
    previousMergedValue = mergedValue;
    previousDateText = formatted;
  });
  $effect(() => {
    if (formattedTimeDraft !== undefined) {
      setFormattedText(formattedTimeDraft);
    }
  });
  $effect(() => {
    if (time) {
      return;
    }
    const opened = visible;
    const calendar = multipleOptions ? multiplePicker.values[0] ?? null : draft;
    const opening = opened && !datePanelWasOpen;
    const changed = calendar !== previousDateCalendar;
    datePanelWasOpen = opened;
    previousDateCalendar = calendar;
    if (!opened || !opening && !changed) {
      return;
    }
    untrack(() => {
      if (opening && multipleOptions) multiplePicker.open();
      syncDatePanel(opening);
    });
  });
  $effect.pre(() => {
    if (!time && !visible && datePanelContainer
      && getPopupActiveElement(datePanelContainer) === datePanelContainer) {
      datePanelContainer.blur();
      focused = false;
    }
  });
  $effect(() => {
    if (container.processingOutsideClose || editorKeySnapshot?.submitting) {
      return;
    }
    const next = visible;
    const closed = wasVisible && !next;
    wasVisible = next;
    if (closed) {
      closedWhileDisabled = untrack(() => blocked);
      hoverValue = null;
      if (time) {
        untrack(() => timeInteraction.trigger(0, 'popupClose'));
      }
      else if (multipleOptions) {
        untrack(() => multiplePicker.close(confirm));
      }
      else {
        untrack(settleClosedDateSelection);
      }
    }
  });
  $effect(() => {
    const opened = visible;
    if (resetsOpenTimePanel) {
      // Changing a callback owner alone must preserve the viewed time.
      void timeResetDate;
      void timeResetTemplate;
      syncTimePanel(!panelWasOpen);
    }
    panelWasOpen = opened;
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
      onVisibilityChange: next => {
        shown = next;
      },
      onPlacement: next => {
        alignedPlacement = next;
      },
      onDismiss: reason => {
        if (reason === 'outside') {
          container.scheduleClose(anchor, () => requestOpen(false));
          return;
        }

        const keepSelection = !time && retainedDateSelection;
        const cancelPanel = retainedDateSelection === 'panel';
        if (time) {
          cancelTimePanel();
        }
        else if (cancelPanel) {
          dateSelectionInteraction.trigger(0, 'esc');
          requestOpen(false);
        }
        else if (keepSelection) {
          closeDateSelection();
        }
        else {
          finish(false);
        }
        if (!destroyed && (!keepSelection || cancelPanel))
          input?.focus();
      }
    }));
  });
  $effect(() => {
    if (blocked) {
      // Hiding the panel settles its draft through the normal visibility transition.
      openState.setLocal(false);
      return;
    }
    if (!closedWhileDisabled) return;

    closedWhileDisabled = false;
    untrack(() => {
      if (visible || multipleOptions || timePickerSameValue(draft, mergedValue)) return;

      // A rejected draft stays displayed while disabled or while the controlled panel reopens.
      if (time) resetTimeValue();
      else restoreDateSelection();
    });
  });
  function valid(next: DateType | null) {
    return Boolean(next && fields.isValidate(next) && selectionIsAllowed(next, validationRules()));
  }
  function validationRules() {
    const timeProps = time;
    const timeBounds = timeProps && {
      minDate: timeProps.minDate,
      maxDate: timeProps.maxDate,
      disabledDate: timeProps.disabledDate?.bind(timeProps)
    };
    return {
      timeBounds,
      dateBounds: { minDate, maxDate, disabledDate },
      timeRules: { showTime: timeBounds ? clock : showTime, disabledTime },
      picker, locale: actualLocale.locale
    };
  }
  /** Checks constraints using either the live picker or the settings retained by an action. */
  function selectionIsAllowed(next: DateType, rules: ReturnType<typeof validationRules>) {
    const disabled = rules.timeBounds ? timePickerDateDisabled(next, rules.timeBounds)
      : pickerDateDisabled(next, rules.dateBounds, rules.picker, rules.locale);
    return !disabled && !pickerTimeDisabled(next, rules.timeRules);
  }
  /** Keeps the last available restrictions if a preset removes its editor. */
  function captureValidation() {
    const rules = validationRules();

    /** Checks the selected value without reading from a disposed picker. */
    return (next: DateType) => fields.isValidate(next) && selectionIsAllowed(next, rules);
  }
  function requestOpen(next: boolean, options?: { preserveDraft?: boolean; opened?: boolean; }) {
    container.cancelClose();
    if (blocked || (options?.opened ?? visible) === next) {
      return;
    }
    if (next) {
      now = adapter.getNow();
      if (!time && !retainedDateSelection && !options?.preserveDraft) draft = mergedValue;
      localMode = terminalMode;
      authoredMode = false;
      if (time) timeInteraction.trigger(0, 'field-switch');
    }
    if (open === undefined) {
      openState.setLocal(next);
    }
    if (!next) closeRevision++;
    onOpenChange?.(next);
    if (!destroyed) container.refreshAfterInteraction(next ? 'open' : 'close');
  }

  /** Retains the committed visibility and handler if an action removes its editor. */
  function captureOpenRequest() {
    return { allowed: !blocked, wasOpen: visible, notify: onOpenChange?.bind(callbackOwner) };
  }

  /** Completes the editor's opening request even if its owner removed it during the action. */
  function completeEditorOpen(preserveDraft = false) {
    if (!destroyed) {
      requestOpen(true, { preserveDraft });
      return;
    }

    const { allowed, wasOpen, notify } = committedOpenRequest;
    if (allowed && !wasOpen) notify?.(true);
  }

  /** Keeps the close request available even if the owner removes the picker during a callback. */
  function captureClose(opened?: boolean) {
    const notify = onOpenChange?.bind(callbackOwner);
    return { opened, wasOpen: opened ?? visible, notify, revision: closeRevision };
  }
  function completeClose(close: ReturnType<typeof captureClose>) {
    if (!destroyed) {
      requestOpen(false, { opened: close.opened });
    }
    else if (close.wasOpen && close.revision === closeRevision) {
      closeRevision++;
      close.notify?.(false);
    }
  }

  /** When cancelling a selection set, the close event precedes restoring the tags. */
  function cancelTimePanel() {
    if (!multipleOptions) {
      timeInteraction.trigger(0, 'esc');
    }
    requestOpen(false);
    if (multipleOptions) {
      timeInteraction.trigger(0, 'esc');
    }
  }

  /** Formatted text returns validation to the calendar value. */
  function setFormattedText(next: string) {
    text = next;
    parsedDateInput = undefined;
    invalidTimeInput = false;
  }

  /** Rolls back the calendar and retains the edit when its formatted value stays the same. */
  function restoreDateSelection() {
    const submitted = !editorKeySnapshot && retainedDateSelection === 'editor';
    const previousText = submitted
      ? formatPicker(draft, actualLocale.locale, formats) : editorKeySnapshot?.calendarText;
    if (!timePickerSameValue(mergedValue, draft)) {
      setDraft(mergedValue, 'date');
      syncDatePanel(false);
    }
    if (destroyed) {
      return;
    }

    const keepText = previousText !== undefined && previousText === formattedDateValue;
    if (submitted && parsedDateInput !== null) parsedDateInput = undefined;
    resetDateEditor(keepText);
  }

  function resetDateEditor(keepEditorText = false) {
    if (destroyed) {
      return;
    }
    retainedDateSelection = undefined;
    if (!keepEditorText) {
      setFormattedText(formatPicker(mergedValue, actualLocale.locale, formats));
    }
    dirty = false;
    draft = mergedValue;
  }
  function setDraft(next: DateType | null, source: 'date' | 'time') {
    const changed = time ? !timePickerSameValue(next, draft)
      : !dates.sameValue(next, draft);
    draft = next;
    if (!changed) return;

    publishScalarAction(() => {
      onCalendarChange?.(next, formatPicker(next, actualLocale.locale, formats), { source });
    });
  }

  /** Removing a focused panel control can fire blur before onDestroy runs. */
  function publishScalarAction<Result>(publish: () => Result): Result {
    const previous = publishingOwnerAction;
    publishingOwnerAction = true;
    try {
      return publish();
    }
    finally {
      publishingOwnerAction = previous;
    }
  }
  function captureValueChange(previous: DateType | null) {
    return {
      previous, compare: time ? timePickerSameValue : dates.sameValue,
      notify: onChange?.bind(callbackOwner), locale: actualLocale.locale, formats
    };
  }
  /** Publishes a selection with the callback and format retained by its action. */
  function publishCapturedChange(
    next: DateType | null,
    publication: ReturnType<typeof captureValueChange>,
    changed = !publication.compare(next, publication.previous)
  ) {
    if (changed) {
      publication.notify?.(next, formatPicker(next, publication.locale, publication.formats));
    }
  }
  function commit(
    next: DateType | null,
    { accepted, keepEditorText, settlingClose }: {
      accepted?: DateType | null;
      keepEditorText?: boolean;
      settlingClose?: boolean;
    } = {}
  ) {
    if (!time) {
      dateSelectionInteraction.reset();
      if (blocked && !settlingClose) {
        return false;
      }
    }
    if (next && !valid(next)) {
      return false;
    }
    const previous = accepted === undefined ? mergedValue : accepted;
    const publication = captureValueChange(previous);
    const changed = !publication.compare(next, previous);
    setDraft(next, time ? 'time' : 'date');
    if (destroyed) {
      publishCapturedChange(next, publication, changed);
      return true;
    }

    storeSelection(next);
    dirty = false;
    if (changed)
      onChange?.(next, formatPicker(next, actualLocale.locale, formats));
    if (!destroyed && !time && !keepEditorText) void tick().then(() => resetDateEditor());
    return true;
  }
  /** Updates local storage while leaving an owner-provided calendar value in control. */
  function storeSelection(next: DateType | null) {
    if (time && standaloneTime) {
      internalValue = next;
    }
    else if (time && !rootTimeProps || value === undefined) {
      storeDate(next);
    }
  }
  /** A typed value keeps its editor display even if the owner declines the submitted value. */
  function submitClosedDraft(_index: number, all: boolean) {
    if (all) {
      commit(draft, { keepEditorText: draftSource === 'input', settlingClose: true });
    }
  }
  /** Rolling back to the same formatted value preserves raw input when the editor opts in. */
  function settleClosedDateSelection() {
    if (retainedDateSelection || dirty && draftSource === 'panel') {
      dateSelectionInteraction.trigger(0, 'popupClose');
      return;
    }
    const fieldCompleted = dateSelectionInteraction.currentIndex === null;
    // Tab can move to the internal clear button while retaining unparsed text.
    if (!dirty || fieldCompleted && parsedDateInput == null) {
      dateSelectionInteraction.reset();
      return;
    }
    if (fieldCompleted) {
      // An explicit submission can close the panel even when the typed date was rejected.
      dateSelectionInteraction.trigger(0, 'popupClose');
      return;
    }

    const retainText = preserveInvalidOnBlur && draftSource === 'input'
      && formatPicker(draft, actualLocale.locale, formats) === formattedDateValue;
    const rawText = text;
    const retainedParse = parsedDateInput;
    dateSelectionInteraction.trigger(0, 'popupClose', undefined, submitClosedDraft);
    if (!destroyed && retainText) {
      text = rawText;
      parsedDateInput = retainedParse;
    }
  }
  /** Single-value confirmation replaces the accepted list with one date. */
  function storeDate(next: DateType | null) {
    dateValues = next ? [next] : [];
  }
  function finish(confirmed: boolean) {
    if (time) {
      if (confirmed) {
        confirmTime();
      }
      else {
        requestOpen(false);
      }
      return;
    }
    if (multipleOptions) {
      const opened = visible;
      if (!confirmed || multiplePicker.confirm()) {
        requestOpen(false, { opened });
      }
      return;
    }
    if (confirmed) {
      confirmDate();
      return;
    }

    if (!confirm && dirty && text !== '') {
      const parsed = draftSource === 'panel' ? draft : parsePicker(text, actualLocale.locale, formats);
      if (valid(parsed)) {
        commit(parsed);
      }
    }
    if (!preserveInvalidOnBlur || !invalid)
      resetDateEditor();
    requestOpen(false);
  }

  /** OK reports the draft before submitting the value and closing the panel. */
  function confirmDate() {
    const selected = draft;
    if (!selected || !valid(selected)) {
      return;
    }

    // The onOk handler can change value or open in the same operation.
    const accepted = onOk && mergedValue;
    const opened = visible;
    const retained = retainedDateSelection;
    const calendarDate = picker === 'date';
    const close = captureClose(opened);
    const publication = captureValueChange(accepted === undefined ? mergedValue : accepted);
    const rules = validationRules();
    onOk?.(selected);
    if (destroyed) {
      if (fields.isValidate(selected) && selectionIsAllowed(selected, rules)) {
        publishCapturedChange(selected, publication);
        completeClose(close);
      }
      return;
    }
    if (retained) {
      dateSelectionInteraction.trigger(
        0, 'confirm', undefined, (_index, all) => submitDraftSelection(all, accepted, opened)
      );
      return;
    }
    const currentClose = captureClose(opened);
    if (!commit(selected, { accepted })) {
      return;
    }

    completeClose(currentClose);
    if (!destroyed && calendarDate && (!preserveInvalidOnBlur || !invalid)) {
      // If the owner rejects a controlled value, closing returns the calendar to the accepted date.
      if (value !== undefined && !visible && draft !== mergedValue) {
        setDraft(mergedValue, 'date');
      }
      resetDateEditor();
    }
  }

  /** OK receives the current selection, including the starting time template for an empty field. */
  function confirmTime() {
    const opened = visible;
    if (multipleOptions) {
      const template = clock.defaultOpenValue;
      if (!replacementSelection.length && template && valid(template)) {
        stageTimeSelection(template);
      }
      const submit = multiplePicker.prepareConfirmation();
      if (!submit) {
        return;
      }
      timeInteraction.trigger(0, 'confirm', undefined,
        (_index, all) => submitTimeSelection(all, submit, opened));
      return;
    }

    const accepted = onOk && mergedValue;
    if (!draft && clock.defaultOpenValue) {
      timeInteraction.trigger(0, 'panel-intermediate', [clock.defaultOpenValue]);
    }
    const selected = draft;
    if (selected) {
      const close = captureClose(opened);
      const publication = captureValueChange(accepted === undefined ? mergedValue : accepted);
      const rules = validationRules();
      onOk?.(selected);
      if (destroyed) {
        if (fields.isValidate(selected) && selectionIsAllowed(selected, rules)) {
          publishCapturedChange(selected, publication);
        }
        completeClose(close);
        return;
      }
    }
    timeInteraction.trigger(0, 'confirm', undefined,
      (_index, all) => submitTimeSelection(all, () => commit(draft, { accepted }), opened));
  }

  /** Emits the time selection before close, including commits from a specific action. */
  function submitTimeSelection(all: boolean, submit?: () => void, opened?: boolean) {
    if (!all) {
      return;
    }

    const close = captureClose(opened);
    if (submit) {
      submit();
    }
    else if (multipleOptions) {
      multiplePicker.publish();
    }
    else {
      commit(draft);
    }
    completeClose(close);
  }
  function syncDatePanel(opening: boolean) {
    panelUpdates.reset(() => untrack(() => {
      if (destroyed || time || !visible || (defaultPickerValue && !opening)) return;
      const selectedDate = multipleOptions ? multiplePicker.values[0] : draft;
      const requested = defaultPickerValue ?? pickerPanelSelectionDate(selectedDate);
      // An invalid draft can stay visible in the editor without moving the calendar view.
      if (selectedDate && !requested) return;

      let next = requested ?? now;
      if (!defaultPickerValue) {
        if (minDate && dates.isAfter(minDate, next)) next = minDate;
        if (maxDate && dates.isAfter(next, maxDate)) next = maxDate;
      }
      setDatePanel(next, 'reset');
    }));
  }

  /** Computes the reset after a synchronous owner update has settled the panel value. */
  function syncTimePanel(opening: boolean) {
    panelUpdates.reset(() => untrack(() => {
      if (destroyed || !time || !visible) return;
      const template = defaultPickerValue;
      const next = template ? (opening ? template : null)
        : pickerPanelSelectionDate(replacementSelection[0]);
      if (next) syncTimePickerValue(next, 'reset');
    }));
  }
  function setDatePanel(next: DateType, source: PickerPanelUpdateSource, event?: PanelSnapshot) {
    const previous = event?.previous ?? panel;
    if (pickerValue == null) internalPanel = next;
    if (!samePickerPanelValue(previous, next, Boolean(showTime), picker, actualLocale.locale)) {
      onPickerValueChange?.(next, { source, mode: event?.mode ?? mode });
    }
  }

  /** Retains the panel date and its handler from the start of the action. */
  function capturePanelChoice(event: PanelSnapshot) {
    const timeProps = time;
    const hasTime = Boolean(showTime);
    const selectionMode = picker;
    const locale = actualLocale.locale;
    const notify = timeProps ? timeProps.onPickerValueChange?.bind(timeProps)
      : onPickerValueChange?.bind(callbackOwner);

    return (next: DateType) => {
      if (!destroyed && pickerValue == null) internalPanel = next;
      const samePanelDate = timeProps ? dates.sameTime(event.previous, next)
        : samePickerPanelValue(event.previous, next, hasTime, selectionMode, locale);
      if (!samePanelDate) {
        publishScalarAction(() => notify?.(next, { source: 'panel', mode: event.mode }));
      }
    };
  }
  function navigate(next: DateType, fromHeader: boolean) {
    if (authoredMode || time) {
      navigateReplacement(next);
      return;
    }
    if (providedMode !== undefined || fromHeader) {
      setDatePanel(next, 'panel');
      onPanelChange?.(next, mode);
      return;
    }
    if (picker !== 'date') {
      setDatePanel(next, 'panel');
      onPanelChange?.(next, mode);
      return;
    }
    const target = minDate && dates.isBefore(dates.endOf(next, 'month'), minDate)
      ? minDate
      : maxDate && dates.isAfter(dates.startOf(next, 'month'), maxDate) ? maxDate : next;
    if (pickerValue == null)
      internalPanel = target;
    onPickerValueChange?.(target, { source: 'panel', mode });
    onPanelChange?.(target, mode);
  }
  function publishMode(next: DatePickerMode, date: DateType) {
    if (providedMode === undefined) {
      localMode = next;
    }
    onPanelChange?.(date, next);
  }
  function changeMode(next: DatePickerCalendarMode, viewDate?: DateType) {
    if (authoredMode || time) {
      changeReplacementMode(next, viewDate);
      return;
    }

    const date = viewDate ?? datePanelValue;
    if (viewDate && (mode === 'date' || mode === 'week')) {
      const notifyMode = onPanelChange?.bind(callbackOwner);
      setDatePanel(viewDate, 'panel');
      if (destroyed) {
        notifyMode?.(date, next);
        return;
      }
    }
    publishMode(next, date);
  }
  function selectPanelMode(
    next: DatePickerMode,
    date: DateType,
    event: PanelSnapshot
  ) {
    // PickerPanel.triggerModeChange(viewDate) sets the view again before the mode event.
    setDatePanel(date, 'panel', event);
    publishMode(next, picker === 'date' && providedMode === undefined ? panel : date);
  }
  function selectIntermediateDate(
    date: DateType,
    event: PanelSnapshot,
    source: 'date' | 'time' = 'date'
  ) {
    const nextMode = nextPickerPanelMode(picker, event.mode);
    const publishPanel = capturePanelChoice(event);
    let notifyMode = nextMode ? onPanelChange?.bind(callbackOwner) : undefined;

    function updatePanel() {
      if (nextMode && !destroyed) notifyMode = onPanelChange?.bind(callbackOwner);
      publishPanel(date);
    }

    retainedDateSelection = picker === 'date' || providedMode !== undefined ? 'panel' : undefined;
    draftSource = 'panel';
    panelUpdates.deferResets(() => setDraft(date, source));
    if (!destroyed) {
      setFormattedText(formatPicker(date, actualLocale.locale, formats));
      dirty = true;
    }

    updatePanel();
    if (!nextMode) return;

    // Advancing the mode repeats the request through the initiating panel handler.
    updatePanel();
    if (destroyed) {
      notifyMode?.(date, nextMode);
    }
    else {
      publishMode(nextMode, date);
    }
  }
  function selectDate(next: DateType) {
    if (time || authoredMode && mode !== picker) {
      selectReplacement(next);
      return;
    }
    if (multipleOptions) {
      selectMultipleDate(next);
      return;
    }
    const event = { previous: panel, mode };
    retainedDateSelection = undefined;
    dateSelectionInteraction.trigger(0, 'panel-intermediate');
    if (mode !== picker) {
      selectIntermediateDate(next, event);
      return;
    }
    const base = pickerPanelSelectionDate(draft) ?? datePanelValue;
    const candidate = showTime
      ? validPickerTime(
        pickerDateWithCalendar(base, next),
        clock,
        disabledTime
      )
      : next;
    if (pickerDateDisabled(candidate, restrictions, picker, actualLocale.locale)) {
      return;
    }

    selectScalarDate(candidate, event);
  }

  /** A cell selection may still need to submit and close after its calendar callback. */
  function selectScalarDate(candidate: DateType, event: PanelSnapshot) {
    const publishPanel = capturePanelChoice(event);
    const removedSubmission = !confirm && !showTime ? {
      close: captureClose(), change: captureValueChange(mergedValue), rules: validationRules()
    } : undefined;
    draftSource = 'panel';
    panelUpdates.deferResets(() => setDraft(candidate, 'date'));

    if (destroyed) {
      if (removedSubmission && fields.isValidate(candidate)
        && selectionIsAllowed(candidate, removedSubmission.rules)) {
        publishCapturedChange(candidate, removedSubmission.change);
        completeClose(removedSubmission.close);
      }
    }
    else {
      setFormattedText(formatPicker(candidate, actualLocale.locale, formats));
      dirty = true;
      if (!confirm && !showTime) {
        const close = captureClose();
        const committed = panelUpdates.deferResets(() => commit(candidate));
        if (committed) {
          completeClose(close);
          if (!destroyed && picker === 'date') input?.focus();
        }
      }
    }
    publishPanel(candidate);
  }
  /** Navigating panel levels retains the current set of selected periods. */
  function selectMultipleDate(value: DateType) {
    const event = { previous: panel, mode };
    if (mode !== picker) {
      const nextMode = nextPickerPanelMode(picker, mode);
      setDatePanel(value, 'panel', event);
      if (nextMode) {
        selectPanelMode(nextMode, value, event);
      }
      return;
    }
    if (valid(value)) {
      multiplePicker.select(value);
      setDatePanel(value, 'panel', event);
    }
  }
  function selectTime(value: DateType) {
    if (time && mode !== terminalMode) {
      selectReplacement(value);
      return;
    }
    if (time) {
      if (multipleOptions) {
        stageTimeSelection(value);
        syncTimePickerValue(value, 'panel');
      }
      else {
        const publishPanel = capturePanelChoice({ previous: panel, mode });
        panelUpdates.deferResets(() => stageTimeSelection(value));
        publishPanel(value);
      }
      return;
    }
    retainedDateSelection = undefined;
    dateSelectionInteraction.trigger(0, 'panel-intermediate');
    const next = validPickerTime(value, clock, disabledTime);
    if (mode === 'time') {
      const event = { previous: panel, mode };
      if (multipleOptions) {
        selectMultipleDate(next);
      }
      else {
        selectIntermediateDate(next, event, 'time');
      }
      return;
    }
    draftSource = 'panel';
    setDraft(next, 'time');
    setDatePanel(next, 'panel');
    setFormattedText(formatPicker(next, actualLocale.locale, formats));
    dirty = true;
  }

  /** Changes the draft time through the same confirmation session for a field and a selection set. */
  function stageTimeSelection(value: DateType) {
    if (multipleOptions) {
      const selection = multiplePicker.toggle(value);
      timeInteraction.trigger(0, 'panel-intermediate', selection);
      return;
    }
    dirty = true;
    draftSource = 'panel';
    timeInteraction.trigger(0, 'panel-intermediate', [value]);
  }

  function navigateReplacement(next: DateType) {
    const event = { previous: panel, mode };
    const retainedModeHandler = time?.onPanelChange ?? onPanelChange;
    const publishPanel = capturePanelChoice(event);
    publishPanel(next);

    const currentModeHandler = destroyed
      ? retainedModeHandler : time?.onPanelChange ?? onPanelChange;
    currentModeHandler?.(next, event.mode);
  }

  function changeReplacementMode(next: DatePickerMode, date?: DateType) {
    const shown = date ?? replacementValue;
    if (date) {
      const notifyMode = time?.onPanelChange ?? onPanelChange;
      const publishPanel = capturePanelChoice({ previous: panel, mode });
      publishPanel(date);
      if (destroyed) {
        notifyMode?.(shown, next);
        return;
      }
    }
    publishReplacementMode(next, shown);
  }

  function publishReplacementMode(next: DatePickerMode, date: DateType) {
    if (providedMode === undefined) {
      localMode = next;
      authoredMode = true;
    }
    (time?.onPanelChange ?? onPanelChange)?.(date, next);
  }

  /** Retains automatic submission while the owner still supplies the editor and its rules. */
  function retainReplacementSubmission(date: DateType) {
    const close = captureClose();
    const publication = captureValueChange(mergedValue);
    const rules = validationRules();

    return () => {
      if (fields.isValidate(date) && dateSelectionIsAllowed(date, rules)) {
        publishCapturedChange(date, publication, !timePickerSameValue(date, publication.previous));
      }
      completeClose(close);
    };
  }

  function selectReplacementDate(
    date: DateType,
    currentMode: DatePickerMode,
    source: 'panel-final' | 'panel-intermediate'
  ) {
    const finishRemoved = source === 'panel-final' && !confirm && onCalendarChange
      ? retainReplacementSubmission(date) : undefined;
    retainedDateSelection = 'panel';
    dirty = true;
    if (currentMode === 'time') {
      panelUpdates.deferResets(() => setDraft(date, 'time'));
      if (destroyed) return;
    }

    const outcome = dateSelectionInteraction.trigger(0, source, [date]);
    if (outcome === 'removed-before-submit') finishRemoved?.();
    if (!destroyed) setFormattedText(formatPicker(draft, actualLocale.locale, formats));
  }

  /** The panel already built the complete value, including the precise time and calendar day. */
  function selectReplacement(date: DateType) {
    const event = { previous: panel, mode };
    const terminal = event.mode === terminalMode;
    const nextMode = nextPickerPanelMode(terminalMode, event.mode);
    const source = terminal && !showTime ? 'panel-final' : 'panel-intermediate';
    const publishPanel = capturePanelChoice(event);
    let notifyMode = nextMode ? time?.onPanelChange ?? onPanelChange : undefined;

    function updatePanel() {
      if (nextMode && !destroyed) notifyMode = time?.onPanelChange ?? onPanelChange;
      publishPanel(date);
    }

    draftSource = 'panel';
    if (time) {
      if (!multipleOptions) {
        panelUpdates.deferResets(() => stageTimeSelection(date));
      }
      else if (terminal) {
        stageTimeSelection(date);
      }
    }
    else if (multipleOptions) {
      if (terminal) multiplePicker.select(date);
    }
    else {
      selectReplacementDate(date, event.mode, source);
    }

    updatePanel();
    if (!nextMode) return;

    // The mode transition repeats the date request through the initiating handler.
    updatePanel();
    if (destroyed) {
      notifyMode?.(date, nextMode);
    }
    else {
      publishReplacementMode(nextMode, date);
    }
  }

  function replacementDisabled(date: DateType, { type }: { type: DatePickerMode; }) {
    const localDisabled = rootTimeProps
      ? rootTimeProps.disabledDate?.(date, { type })
      : time
      ? time.disabledDate?.(date, { type: 'time' })
      : disabledDate?.(date, { type: type === 'time' ? 'date' : type });
    return Boolean(localDisabled) || pickerPanelOutsideBounds(date, { minDate, maxDate },
      type, actualLocale.locale);
  }

  function replacementContext(): Omit<DatePickerPanelContext<DateType>, 'cellRender' | 'prefixCls'> {
    const values = replacementSelection.length || !time || !clock.defaultOpenValue
      ? replacementSelection : [clock.defaultOpenValue];
    const hover = hoverValue ? [hoverValue, ...replacementSelection] : replacementSelection;
    return {
      mode: replacementMode,
      locale: timeLocale ?? panelLocale,
      generateConfig: adapter,
      pickerValue: replacementValue,
      value: values[0],
      values: [...values],
      hoverValue: multipleOptions ? [...hover] : hover.slice(0, 1),
      hoverRangeValue: null,
      showTime: showTime ? pickerPanelClock(clock, {
        defaultOpenValue: clock.defaultOpenValue,
        disabledTime, changeOnScroll: clock.changeOnScroll, showNow: clock.showNow
      }) : null,
      showWeek,
      minDate,
      maxDate,
      ...navigationIcons,
      disabledDate: replacementDisabled,
      onPickerValueChange: navigateReplacement,
      onModeChange: changeReplacementMode,
      onSelect: selectReplacement,
      onHover: time ? handleTimeHover : handleDateHover
    };
  }

  /** Captures the calendar listener and its formatting while the editor is mounted. */
  function captureInputDraft() {
    const source = time ? 'time' as const : 'date' as const;
    const compare = time ? timePickerSameValue : dates.sameValue;
    return {
      previous: draft,
      source,
      compare,
      locale: actualLocale.locale,
      formats,
      notify: onCalendarChange?.bind(callbackOwner)
    };
  }

  /** Completes the parsed draft without writing back to a removed field or panel. */
  function completeRemovedInputDraft(next: DateType | null) {
    const state = committedInputDraft;
    if (!next || state.compare(state.previous, next)) {
      return;
    }
    state.notify?.(next, formatPicker(next, state.locale, state.formats), { source: state.source });
  }

  function inputChange(next: string, masked = false) {
    if (destroyed) {
      return;
    }

    const inputLocale = actualLocale.locale;
    const inputFormats = formats;
    const originalDraft = draft;
    if (!masked && !visible && next !== ''
      && pickerInputNeedsHelp(next, formatPicker(hoverValue ?? originalDraft, inputLocale, inputFormats))) {
      completeEditorOpen(true);
    }
    if (!destroyed) recordInputText(next);

    const parsed = parsePicker(next, inputLocale, inputFormats);
    if (destroyed) {
      completeRemovedInputDraft(parsed);
      return;
    }

    if (time) {
      invalidTimeInput = next !== '' && parsed === null;
      timeInteraction.trigger(0, 'input', parsed ? [parsed] : undefined);
      return;
    }
    if (!parsed) {
      parsedDateInput = null;
      return;
    }

    const sameDate = dates.sameValue(parsed, draft);
    parsedDateInput = sameDate ? draft : parsed;
    // The calendar keeps a parsed draft until selection rules are checked at submission.
    if (!sameDate) {
      setDraft(parsed, 'date');
    }
    if (destroyed) {
      return;
    }

    const previousText = formatPicker(originalDraft, inputLocale, inputFormats);
    const formatted = formatPicker(draft, actualLocale.locale, formats);
    if (formatted !== previousText) {
      setFormattedText(formatted);
    }
    if (picker === 'date' && !defaultPickerValue) internalPanel = parsed;
  }
  function recordInputText(next: string) {
    if (!time) {
      retainedDateSelection = undefined;
      dateSelectionInteraction.trigger(0, 'input');
    }
    text = next;
    parsedDateInput = undefined;
    dirty = true;
    draftSource = 'input';
  }

  /** Dispatches the native input callback before capturing the handler for this picker action. */
  function captureEditorKey(event: PickerEditorEvent<KeyboardEvent>) {
    const retained = onKeyDown;
    const nativeKey = onkeydown;
    if (!nativeKey || !isPickerInputEvent(event)) {
      return retained;
    }

    const usesClockAlias = time && !rootTimeProps;
    nativeKey(event);
    if (usesClockAlias) {
      return undefined;
    }
    return destroyed ? retained : onKeyDown;
  }

  function keyboard(event: PickerEditorEvent<KeyboardEvent>) {
    const shared = (_event: KeyboardEvent, maskKey?: PickerMaskSharedKey) => {
      const notify = captureEditorKey(event);
      if (destroyed || event.defaultPrevented || event.isComposing || blocked) {
        notify?.(event);
        return false;
      }
      void keyboardAction(event, notify, maskKey);
      return !destroyed;
    };
    if (!maskInput.keydown(event, shared)) shared(event);
  }
  async function keyboardAction(
    event: PickerEditorEvent<KeyboardEvent>,
    notify: typeof onKeyDown,
    maskKey?: PickerMaskSharedKey
  ) {
    if (event.key === 'Enter' || event.key === 'Tab') {
      confirmEditorKey(event, notify, maskKey);
      return;
    }
    if (event.key === 'Escape') {
      cancelEditorOnEscape(event, notify);
      return;
    }
    notify?.(event);
    if (destroyed || event.defaultPrevented || event.key !== 'ArrowDown' || maskKey) {
      return;
    }
    if (time || picker === 'date' || providedMode !== undefined) {
      event.preventDefault();
      requestOpen(true);
      await tick();
      if (destroyed) return;
      if (time) {
        focusTimePanel();
      }
      else {
        const date = dates.formatKey(panel, 'YYYY-MM-DD', actualLocale.locale);
        focusPickerPanel(popup, mode, date);
      }
    }
  }

  /** The key reports its draft before a synchronous owner update can settle the editor. */
  function confirmEditorKey(
    event: PickerEditorEvent<KeyboardEvent>,
    notify: typeof onKeyDown,
    maskKey?: PickerMaskSharedKey
  ) {
    const previous = editorKeySnapshot;
    const maskedEdit = maskKey !== undefined && maskKey.text !== displayText
      && (draft !== null || maskKey.text !== maskFormat);
    const hasEditorDraft = !time && draftSource === 'input'
      && (dirty || retainedDateSelection === 'editor' || maskedEdit);
    if (hasEditorDraft) {
      editorKeySnapshot = previous ?? {
        text: displayText, invalid: reportedInvalid, submitting: true
      };
    }

    try {
      if (event.key === 'Enter') {
        confirmEditorOnEnter(event, notify, hasEditorDraft, maskKey);
      }
      else {
        const leavingEmptyEditor = hasEditorDraft && draft === null;
        confirmEditorOnTab(hasEditorDraft);
        notify?.(event);
        if (leavingEmptyEditor && !destroyed && !event.defaultPrevented) {
          requestOpen(false);
        }
      }
    }
    finally {
      editorKeySnapshot = previous;
    }
  }

  /** Confirms usable text before the callback. Only the fallback open is cancellable here. */
  function confirmEditorOnEnter(
    event: PickerEditorEvent<KeyboardEvent>,
    notify: typeof onKeyDown,
    hasEditorDraft: boolean,
    maskKey?: PickerMaskSharedKey
  ) {
    const opened = visible;
    const inputText = time ? text : maskInput.value;
    const canSubmit = maskKey ? maskKey.enterValid
      : parsePicker(inputText, actualLocale.locale, formats) !== null;
    if (canSubmit && !destroyed) {
      if (time) {
        timeInteraction.trigger(0, 'keyboard-submit');
      }
      else if (retainedDateSelection && retainedDateSelection !== 'editor') {
        dateSelectionInteraction.trigger(0, 'keyboard-submit');
      }
      else if (draft && (opened || dirty || hasEditorDraft)) {
        submitCalendarEditor(draft, hasEditorDraft);
      }
      else {
        dateSelectionInteraction.reset();
      }
    }

    notify?.(event);
    const openPanel = !opened && !event.defaultPrevented;
    // The picker owns Enter even when the editor is a textarea or belongs to a form.
    event.preventDefault();
    if (openPanel) {
      completeEditorOpen();
    }
  }

  /** Selector rollback precedes the callback, and the close request follows it. */
  function cancelEditorOnEscape(event: PickerEditorEvent<KeyboardEvent>, notify: typeof onKeyDown) {
    const close = time || visible || retainedDateSelection ? captureClose() : undefined;
    if (!close) {
      dateSelectionInteraction.reset();
      notify?.(event);
      return;
    }

    // A synchronous owner update during rollback can render before the key is reported.
    const previousKey = editorKeySnapshot;
    const calendarText = !time && draftSource === 'input' && !readOnly && parsedDateInput === null
      ? formatPicker(draft, actualLocale.locale, formats) : undefined;
    editorKeySnapshot = previousKey ?? { text: displayText, invalid: reportedInvalid, calendarText };
    try {
      if (time) {
        timeInteraction.trigger(0, 'esc');
      }
      else {
        dateSelectionInteraction.trigger(0, 'esc');
      }
      notify?.(event);
    }
    finally {
      editorKeySnapshot = previousKey;
    }

    event.preventDefault();
    event.stopPropagation();
    completeClose(close);
  }

  /** Tab handles the latest calendar draft before letting the browser move focus. */
  function confirmEditorOnTab(hasEditorDraft: boolean) {
    if (time) {
      timeInteraction.trigger(0, 'keyboard-submit-weak');
    }
    else if (retainedDateSelection && retainedDateSelection !== 'editor') {
      dateSelectionInteraction.trigger(0, 'keyboard-submit-weak');
    }
    else if (draft && (hasEditorDraft || dirty)) {
      submitCalendarEditor(draft, hasEditorDraft);
    }
    else if (draft) {
      // An untouched editor leaves the open panel in the native tab order.
      dateSelectionInteraction.reset();
    }
  }

  /** Submits a calendar date and settles a rejected proposal on actual close. */
  function submitCalendarEditor(next: DateType, retainDraft: boolean) {
    const close = captureClose();
    if (retainDraft) retainedDateSelection = 'editor';

    publishScalarAction(() => commit(next, { keepEditorText: retainDraft }));
    completeClose(close);
  }
  function editorInput(event: PickerEditorEvent<Event>) {
    if (!maskInput.nativeInput(event)) {
      inputChange(event.currentTarget.value);
    }
  }
  /** Keeps the native input callback on the editor, before the click reaches the selector. */
  function editorClick(event: PickerEditorEvent<MouseEvent>) {
    if (isPickerInputEvent(event)) {
      onclick?.call(event.currentTarget, event);
    }
  }
  function editorFocus(event: PickerEditorEvent<FocusEvent>) {
    maskInput.focus();
    focused = true;
    if (time) {
      timeInteraction.trigger(0, 'field-switch');
    }
    else {
      dateSelectionInteraction.trigger(0, 'field-switch');
    }
    notifyEditorFocus(event);
  }
  function notifyEditorFocus(event: PickerEditorEvent<FocusEvent>) {
    if (destroyed) {
      return;
    }

    container.cancelClose();
    const retainedFocus = onFocus?.bind(callbackOwner);
    if (isPickerInputEvent(event)) {
      onfocus?.(event);
    }
    if (destroyed) {
      retainedFocus?.(event, {});
    }
    else {
      onFocus?.(event, {});
    }
    if (!destroyed) container.refreshAfterInteraction('focus');
  }
  function editorBlur(event: PickerEditorEvent<FocusEvent>) {
    maskInput.blur();
    handleNotifyEditorBlur(event);
  }
  function handleNotifyEditorBlur(event: PickerEditorEvent<FocusEvent>) {
    // Removal can fire native blur while the props of the connected editor are paused.
    if (isPickerInputEvent(event)) {
      committedNativeBlur?.(event);
    }
    committedEditorBlur?.(event, {});
    handleBlurWithin(event);
  }

  /** Returns focus to the picker's scope before a pending close can run. */
  function recordPickerFocus() {
    container.cancelClose();
    focused = true;
  }

  /** Panel descendants use the container as currentTarget, including a custom panel. */
  function handlePanelFocusIn(event: DatePickerFocusEvent) {
    recordPickerFocus();
    onFocus?.(event, {});
  }

  /** Report the actual blur even if focus transfers to another element in the picker. */
  function handlePanelFocusOut(event: DatePickerFocusEvent) {
    if (publishingOwnerAction || destroyed) {
      committedPanelBlur?.(event, {});
      return;
    }
    if (time && !rootTimeProps) return;
    if (visible) {
      restoreDisabledPickerPanelFocus(event);
    }
    onBlur?.(event, {});
  }

  /** Standard and custom editors share the same events. */
  function editorAttributes(): DatePickerEditorAttributes {
    const nativeAttributes: object = attributes;
    const describedBy = [attributes['aria-describedby'], field?.describedBy].filter(Boolean);
    const editorInvalid = editorKeySnapshot?.invalid ?? reportedInvalid;
    return {
      ...nativeAttributes,
      ...pickerEditorServerAutofocus(autofocusRequest),
      tabindex: attributes.tabindex ?? tabIndex,
      id: id ?? field?.id,
      name: name ?? field?.name,
      placeholder: placeholderText,
      type: 'text',
      role: 'combobox',
      'aria-haspopup': 'dialog',
      'aria-expanded': visible,
      'aria-controls': popupId,
      'aria-invalid': editorInvalid || field?.invalid || resolvedStatus === 'error'
        || attributes['aria-invalid'] || undefined,
      'aria-describedby': describedBy.join(' ') || undefined,
      class: semantic?.classes.input,
      style: semantic?.styles.input,
      size: editorSize,
      disabled: blocked,
      readonly: readOnly,
      required: attributes.required ?? field?.required,
      autocomplete: attributes.autocomplete ?? autoComplete ?? 'off',
      value: maskInput.value,
      defaultValue: maskInput.value,
      oninput: editorInput,
      ...maskEvents,
      onclick: editorClick,
      onkeydown: keyboard,
      onfocus: editorFocus,
      onblur: editorBlur
    };
  }
  function handleBlurWithin(event?: FocusEvent) {
    if (destroyed || isPickerFocusWithin(rootElement, popup, event?.relatedTarget ?? null)) {
      return;
    }
    const authoredControl = pickerBlurredAuthoredControl(event, popup);
    container.scheduleClose(rootElement, () => {
      // A removed component no longer owns focus or the derived editor ref.
      const root = rootElement;
      if (destroyed || !root?.isConnected) {
        return;
      }
      const editor = input;
      if (!editor?.isConnected) {
        return;
      }
      const active = popup ? getPopupActiveElement(popup) : editor.ownerDocument.activeElement;
      const lostFocus = !active || active === editor.ownerDocument.body;
      const removedControl = visible && authoredControl?.isConnected === false;
      if (lostFocus && (panelFocus.moving || removedControl)
        || isPickerFocusWithin(root, popup, active)) {
        return;
      }
      focused = false;
      field?.onBlur();
      if (destroyed) {
        return;
      }
      if (!preserveInvalidOnBlur) {
        setFormattedText(formatPicker(draft, actualLocale.locale, formats));
      }
      requestOpen(false);
    });
  }
  function resetTimeValue() {
    const changed = !timePickerSameValue(draft, mergedValue);
    setDraft(mergedValue, 'time');
    if (!destroyed && changed) setFormattedText(formatPicker(draft, actualLocale.locale, formats));
    dirty = false;
  }
  function syncTimePickerValue(
    next: DateType,
    source: PickerPanelUpdateSource,
    event = { previous: panel, mode }
  ) {
    const { previous } = event;
    if (pickerValue == null) internalPanel = next;
    if (!dates.sameTime(previous, next)) {
      time?.onPickerValueChange?.(next, { source, mode: event.mode });
    }
  }
  function handleTimeHover(next: DateType | null) {
    if (!time || time.previewValue === false) {
      return;
    }
    hoverValue = next;
    if (!next) setFormattedText(formatPicker(draft, actualLocale.locale, formats));
  }
  /** Evaluates the preset without binding its factory to the containing entry. */
  function readPresetDate(preset: DatePickerPreset<DateType>) {
    const candidate = preset.value;
    return typeof candidate === 'function' ? candidate() : candidate;
  }
  function handleDateHover(next: DateType | null) {
    if (previewValue !== 'hover') {
      return;
    }
    hoverValue = next;
  }
  function handleDateCellHover(next: DateType | null) {
    if (next && showTime) {
      const base = pickerPanelSelectionDate(draft) ?? datePanelValue;
      next = pickerDateWithCalendar(base, next);
    }
    else if (next) {
      next = pickerCalendarValue(next);
    }
    if (time) {
      handleTimeHover(next);
    }
    else {
      handleDateHover(next);
    }
  }
  function closeDateSelection() {
    requestOpen(false);
    blurClosedDatePanel();
  }
  /** Releases the panel's temporary focus once the owner accepts close. */
  function blurClosedDatePanel() {
    if (!destroyed && !visible && datePanelContainer
      && getPopupActiveElement(datePanelContainer) === datePanelContainer) {
      datePanelContainer.blur();
      focused = false;
    }
  }
  function selectDatePreset(preset: DatePickerPreset<DateType>) {
    if (blocked) {
      return;
    }
    datePanelContainer?.focus();
    focused = true;
    const next = readPresetDate(preset);
    if (multipleOptions) {
      publishScalarAction(() => multiplePicker.preset(next));
      return;
    }

    if (submitDatePanelSelection(next)) blurClosedDatePanel();
  }
  /** Presets and Today retain the selected calendar draft when the owner declines the value. */
  function submitDatePanelSelection(next: DateType) {
    retainedDateSelection = 'preset';
    dirty = false;
    draftSource = 'panel';
    setFormattedText(formatPicker(next, actualLocale.locale, formats));
    return submitImmediateSelection(next, 'date');
  }
  /** Submits a preset or current value with its original callback and current restrictions. */
  function submitImmediateSelection(next: DateType, source: 'date' | 'time') {
    const timeSelection = source === 'time';
    const publication = captureValueChange(mergedValue);
    const retainedClose = captureClose();
    const retainedRules = validationRules();

    if (timeSelection || !timePickerSameValue(next, draft)) {
      setDraft(next, source);
    }

    const rules = destroyed ? retainedRules : validationRules();
    const allowed = fields.isValidate(next) && (timeSelection
      ? selectionIsAllowed(next, rules)
      : dateSelectionIsAllowed(next, rules));
    if (!allowed) {
      return false;
    }

    const close = destroyed ? retainedClose : captureClose();
    if (!destroyed) {
      storeSelection(next);
      if (timeSelection) dirty = false;
    }

    const changed = !timePickerSameValue(next, publication.previous);
    publishScalarAction(() => publishCapturedChange(next, publication, changed));
    // Closing still uses the active field interaction to settle the calendar draft.
    completeClose(close);
    return true;
  }
  /** Authored date selections check disabledDate before the period and clock limits. */
  function dateSelectionIsAllowed(next: DateType, rules: ReturnType<typeof validationRules>) {
    const { dateBounds, picker, locale, timeRules } = rules;
    const { disabledDate, minDate, maxDate } = dateBounds;

    return !disabledDate?.call(callbackOwner, next, { type: picker })
      && !pickerDateDisabled(next, { minDate, maxDate }, picker, locale)
      && !pickerTimeDisabled(next, timeRules);
  }
  /** Commits the draft from a preset or custom panel when the interaction ends. */
  function submitDraftSelection(all: boolean, accepted?: DateType | null, opened?: boolean) {
    if (all) {
      const close = captureClose(opened);
      if (draft) submitDateSelection(draft, accepted);
      completeClose(close);
    }
  }
  function submitDateSelection(next: DateType, accepted?: DateType | null) {
    // Selection updates the calendar before validation. popupClose manages the session separately.
    if (!timePickerSameValue(next, draft)) setDraft(next, 'date');
    if (!fields.isValidate(next) || disabledDate?.(next, { type: picker })
      || pickerDateDisabled(next, { minDate, maxDate }, picker, actualLocale.locale)
      || pickerTimeDisabled(next, { showTime, disabledTime })) {
      return false;
    }
    const previous = accepted === undefined ? mergedValue : accepted;
    const changed = !timePickerSameValue(next, previous);
    if (value === undefined) storeDate(next);
    if (changed) onChange?.(next, formatPicker(next, actualLocale.locale, formats));
    return true;
  }
  /** A completed selector click opens the panel without moving focus within the field. */
  function handleRootClick(event: MouseEvent & { currentTarget: HTMLDivElement; }) {
    if (!pickerSelectorEventPath(event, popup)) {
      return;
    }
    const enabled = !blocked;
    const clock = rootTimeProps ? undefined : time;
    const notifyClick = clock ? clock.onclick ?? clock.onClick : onClick?.bind(callbackOwner);
    if (enabled) {
      const root = event.currentTarget;
      if (!root.contains(getPopupActiveElement(root))) {
        input?.focus();
      }
      completeEditorOpen();
    }

    if (notifyClick && (enabled || !clock)) {
      publishScalarAction(() => notifyClick(event));
    }
  }
  /** Pressing an adornment keeps the editor focused until the click is complete. */
  function handleRootMouseDown(event: MouseEvent & { currentTarget: HTMLDivElement; }) {
    const path = pickerSelectorEventPath(event, popup);
    if (!path) {
      return;
    }
    if (!input || !path.includes(input)) {
      event.preventDefault();
    }
    onMouseDown?.(event);
  }
  /** Refocuses a surviving editor before reporting the original clear action. */
  function handleClearSelection(event: MouseEvent) {
    event.stopPropagation();
    const close = captureClose();
    const notifyClear = onClear?.bind(callbackOwner);
    if (time) {
      timeInteraction.reset();
    }
    if (multipleOptions) {
      multiplePicker.clear();
    }
    else if (time) {
      commit(null);
    }
    else {
      const previous = retainedDateSelection;
      hoverValue = null;
      retainedDateSelection = 'editor';

      const cleared = commit(null, { keepEditorText: true });
      if (cleared && !destroyed) setFormattedText(formatPicker(draft, actualLocale.locale, formats));
      if (!cleared) retainedDateSelection = previous;
    }

    completeClose(close);
    if (!destroyed) input?.focus();
    notifyClear?.();
  }
  /** Moves focus into the custom panel or to its first available time cell. */
  function focusTimePanel() {
    if (panelReplacement || mode !== 'time') {
      const dateKey = dates.formatKey(replacementValue, 'YYYY-MM-DD', actualLocale.locale);
      focusPickerPanel(popup, mode, dateKey);
      return;
    }
    const selected = popup?.querySelector<HTMLButtonElement>(
      '[data-picker-time-cell-selected] button:not(:disabled)'
    );
    const target = selected ?? popup?.querySelector<HTMLButtonElement>(
      'button[data-picker-time-control]:not(:disabled)'
    );
    target?.focus();
  }

  /** Preserves keyboard confirmation and panel access in a field with tags. */
  async function handleMultipleKeyDown(
    event: KeyboardEvent & { currentTarget: EventTarget & HTMLInputElement; }
  ) {
    const notify = captureEditorKey(event);
    const skipPickerUpdate = destroyed || event.defaultPrevented || event.isComposing || blocked;
    notify?.(event);
    if (skipPickerUpdate || destroyed || event.defaultPrevented) {
      return;
    }
    if (time && event.key === 'Escape' && visible) {
      event.preventDefault();
      event.stopPropagation();
      cancelTimePanel();
    }
    else if (time && event.key === 'Tab' && visible) {
      timeInteraction.trigger(0, 'keyboard-submit-weak');
    }
    else if (event.key === 'Enter' && (!visible || confirm || time)) {
      event.preventDefault();
      if (!visible) {
        requestOpen(true);
      }
      else if (confirm) {
        finish(true);
      }
      else {
        timeInteraction.trigger(0, 'keyboard-submit');
      }
    }
    else if (event.key === 'ArrowDown') {
      event.preventDefault();
      requestOpen(true);
      await tick();
      if (destroyed) return;

      if (time) {
        focusTimePanel();
        return;
      }
      const firstCell = popup?.querySelector<HTMLButtonElement>('button[data-picker-date]:not(:disabled)');
      const focusedCell = popup?.querySelector<HTMLButtonElement>(
        'button[data-picker-date][tabindex="0"]:not(:disabled)'
      );
      (focusedCell ?? firstCell)?.focus();
    }
  }
  /** Keyboard removal restores focus to the field if the button disappears. */
  function removeMultipleDate(date: DateType, event?: MouseEvent) {
    if (blocked) {
      return;
    }
    event?.stopPropagation();
    const active = rootElement ? getPopupActiveElement(rootElement) : null;
    const refocus = active !== input && rootElement?.contains(active);
    if (time) {
      const selection = multiplePicker.withoutPeriod(date);
      timeInteraction.trigger(0, visible ? 'input' : 'remove', selection);
    }
    else {
      multiplePicker.remove(date, visible);
    }
    if (refocus) input?.focus();
  }
  /** Forwards selection set events with metadata from the public owner. */
  function notifyMultipleCalendar(value: DateType[], text: string[]) {
    if (timeMultipleProps) {
      timeMultipleProps.onCalendarChange?.(value, text, {});
    }
    else {
      dateMultipleProps?.onCalendarChange?.(value, text, { source: time ? 'time' : 'date' });
    }
  }

  function selectPreset(preset: TimePickerPreset<DateType>) {
    const next = readPresetDate(preset);
    if (multipleOptions) {
      publishScalarAction(() => multiplePicker.preset(next));
      return;
    }
    // A preset submits immediately, so closing settles it as a completed interaction.
    timeInteraction.reset();
    submitImmediateSelection(next, 'time');
  }
  /** The action list aligns clock units and returns focus to the surviving editor. */
  function selectCurrentDate(inActionList: boolean) {
    const current = adapter.getNow();
    const next = inActionList
      ? validPickerTime(current, clock, disabledTime)
      : validPickerTime(current);

    if (submitDatePanelSelection(next) && inActionList && !destroyed) {
      input?.focus();
    }
  }
  /** Applies Now with the clock settings before the draft callback can update them. */
  function handleSelectCurrentTime() {
    if (!time) {
      return;
    }

    const next = timePickerValidTime(adapter.getNow(), time);
    submitImmediateSelection(next, 'time');
  }
  export function focus(options?: FocusOptions & { cursor?: 'start' | 'end' | 'all'; }) {
    input?.focus(options);
    if (options?.cursor) {
      const end = input?.value.length ?? 0;
      input?.setSelectionRange(
        options.cursor === 'end' ? end : 0,
        options.cursor === 'start' ? 0 : end
      );
    }
  }
  export function blur() {
    input?.blur();
  }
</script>
<style>
  [data-picker-popup] {
    position:var(--ant-overlay-position, fixed);
    min-width:var(--ant-picker-popup-anchor-width, 0px);
    max-width:var(--ant-picker-popup-max-width, none);
    margin:0;
    padding:0;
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
    width:100%;
    padding:0;
    border:0;
    background:transparent;
    color:inherit;
    font:inherit;
    text-align:inherit;
    cursor:pointer;
  }
</style>{#snippet dateCalendar(calendarMode: DatePickerCalendarMode)}
  <DatePickerCalendar
    dateOperations={dates}
    classNames={dateSemantic?.classes.popup}
    styles={dateSemantic?.styles.popup}
    picker={renderedPanel.picker}
    showWeek={renderedPanel.showWeek}
    {...renderedPanel.navigationIcons}
    prefixCls={prefix}
    panel={renderedPanel.date}
    timeTemplate={renderedPanel.clockEditor ? renderedPanel.date : renderedPanel.timeTemplate}
    selected={renderedPanel.values ? null : renderedPanel.selected}
    multipleValues={renderedPanel.values}
    hovered={renderedPanel.hovered}
    onHover={time && calendarMode !== 'date' ? handleTimeHover : handleDateCellHover}
    preserveDisabledHover
    direction={renderedPanel.direction}
    mode={calendarMode}
    periodNavigation={renderedPanel.controlledMode || calendarMode !== renderedPanel.picker}
    locale={renderedPanel.timeLocale ?? renderedPanel.panelLocale}
    cellRender={renderedPanel.cellRender}
    restrictions={renderedPanel.calendarRestrictions}
    now={renderedPanel.now}
    onSelect={selectDate}
    onNavigate={navigate}
    onModeChange={changeMode}
  />
{/snippet}
{#snippet datePanelLayout()}
  {@const { mode: panelMode, withTime, dateTime, confirm: panelConfirm, showDateNow: showCurrent } = renderedPanel}
  <div class={`${prefix}-panel-layout`} data-picker-panel-layout>
        {#if renderedPanel.datePresets?.length}<div data-picker-presets class={`${prefix}-presets`}><ul>
          {#each renderedPanel.datePresets as preset, index (index)}<li onmouseenter={() => handleDateHover(readPresetDate(preset))} onmouseleave={() => handleDateHover(null)}>
            <button type="button" onclick={() => selectDatePreset(preset)}>{#if typeof preset.label === 'function'}{@render preset.label()}
            {:else if Array.isArray(preset.label)}<RenderContent value={preset.label} />
            {:else}{typeof preset.label === 'boolean' ? null : preset.label}{/if}</button>
          </li>{/each}
        </ul></div>{/if}
        <div><div class={[`${prefix}-panel`,
          renderedPanel.direction === 'rtl' && `${prefix}-panel-rtl`]}
          data-picker-authored-panel={renderedPanel.panelReplacement ? true : undefined} tabindex="-1">
        {#if renderedPanel.panelReplacement}
          <PickerPanelReplacement panel={renderedPanel.panelReplacement} prefixCls={prefix}
            context={readReplacementContext()}
            dateCell={renderedPanel.cellRender} />
        {:else}<div class={withTime && panelMode === 'date'
            ? `${prefix}-datetime-panel`
            : undefined}>
          {#if panelMode !== 'time'}{@render dateCalendar(panelMode)}{/if}
          {#if dateTime}
            <DatePickerTimePanel
              dateOperations={dates}
              classNames={dateSemantic?.classes.popup}
              styles={dateSemantic?.styles.popup}
              bind:this={timePanel}
              scrollMemory={timeScroll}
              scrollActive={visible}
              prefixCls={prefix}
              value={renderedPanel.dateTimeValue}
              selectedValue={renderedPanel.selected}
              config={renderedPanel.clock}
              showColumns={withTime}
              format={renderedPanel.timeFormat}
              locale={renderedPanel.panelLocale}
              now={renderedPanel.now}
              cellRender={renderedPanel.cellRender}
              disabledTime={withTime ? renderedPanel.disabledTime : undefined}
              onSelect={selectTime}
              onHover={handleDateHover}
            />
          {/if}
        </div>{/if}</div>
        {#if authoredPanel.hasFooter || panelConfirm || showCurrent}
        <div class={[`${prefix}-footer`, dateSemantic?.classes.popup.footer]}
          style={dateSemantic?.styles.popup.footer}>
          {#if authoredPanel.hasFooter}<div class={`${prefix}-footer-extra`} data-picker-authored-content>
            {#if typeof renderedPanel.renderExtraFooter === 'function'}
              {@render renderedPanel.renderExtraFooter(panelMode)}
            {:else}<RenderContent value={authoredPanel.footer} />{/if}
          </div>{/if}
          {#if (panelConfirm || withTime) && (panelConfirm || showCurrent)}<ul class={`${prefix}-ranges`}>
            {#if showCurrent}<li class={`${prefix}-now`}><button
              type="button"
              data-picker-current
              class={`${prefix}-now-btn`}
              disabled={pickerDateDisabled(now, restrictions)}
              onclick={() => selectCurrentDate(true)}
            >{withTime ? actualLocale.now : actualLocale.today}</button></li>{/if}
            {#if panelConfirm}<li class={`${prefix}-ok`}><PickerConfirmButton component={components?.button}
              disabled={readConfirmDisabled()} onclick={() => {
                finish(true);
                if (!destroyed) input?.focus();
              }} children={actualLocale.ok} /></li>{/if}
          </ul>{:else if showCurrent}<button
            type="button"
            data-picker-current
            class={`${prefix}-today-btn`}
            disabled={pickerDateDisabled(now, restrictions)}
            onclick={() => selectCurrentDate(false)}
          >{actualLocale.today}</button>{/if}
        </div>{/if}
      </div></div>
{/snippet}

{#snippet timePanelLayout()}
  {@const { mode: panelMode, confirm: panelConfirm, showTimeCurrent: showCurrent } = renderedPanel}
  <div class={`${prefix}-panel-layout`} data-picker-panel-layout>
    {#if renderedPanel.timePresets?.length}
      <div data-picker-presets class={`${prefix}-presets`}><ul>
        {#each renderedPanel.timePresets as preset, index (index)}
          <li>
            <button
              type="button"
              onmouseenter={() => handleTimeHover(readPresetDate(preset))}
              onmouseleave={() => handleTimeHover(null)}
              onclick={() => selectPreset(preset)}
            >{#if typeof preset.label === 'function'}{@render preset.label()}
            {:else if Array.isArray(preset.label)}<RenderContent value={preset.label} />
            {:else}{typeof preset.label === 'boolean' ? null : preset.label}{/if}</button>
          </li>
        {/each}
      </ul></div>
    {/if}
    <div>
      <div
        class={[`${prefix}-panel`, renderedPanel.direction === 'rtl' && `${prefix}-panel-rtl`]}
        data-picker-authored-panel={renderedPanel.panelReplacement ? true : undefined}
        tabindex="-1"
      >
        {#if renderedPanel.panelReplacement}
          <PickerPanelReplacement panel={renderedPanel.panelReplacement} prefixCls={prefix}
            context={readReplacementContext()}
            dateCell={renderedPanel.cellRender} timeCell={renderedPanel.timeCellRender} />
        {:else if panelMode === 'date'}
          <div class={`${prefix}-datetime-panel`}>
            {@render dateCalendar(panelMode)}
            {@render timePanelBody()}
          </div>
        {:else if panelMode !== 'time'}
          {@render dateCalendar(panelMode)}
        {:else}
          {@render timePanelBody()}
        {/if}
      </div>
      {#if panelConfirm || showCurrent || authoredPanel.hasFooter}
        <div
          class={[`${prefix}-footer`, semantic?.classes.popup.footer]}
          style={semantic?.styles.popup.footer}
        >
          {#if authoredPanel.hasFooter}
            <div class={`${prefix}-footer-extra`} data-picker-authored-content>
              {#if typeof renderedPanel.renderExtraFooter === 'function'}
                {@render renderedPanel.renderExtraFooter(panelMode)}
              {:else}<RenderContent value={authoredPanel.footer} />{/if}
            </div>
          {/if}
          {#if panelConfirm || showCurrent}<ul class={`${prefix}-ranges`}>
            {#if showCurrent}<li class={`${prefix}-now`}><button
              type="button"
              data-picker-current class={`${prefix}-now-btn`}
              disabled={time && timePickerDateDisabled(now, time)}
              onclick={handleSelectCurrentTime}
            >{actualLocale.now}</button></li>{/if}
            {#if panelConfirm}<li class={`${prefix}-ok`}><PickerConfirmButton component={components?.button}
              disabled={readConfirmDisabled()}
              onclick={() => finish(true)}
              children={actualLocale.ok}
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
    disabledTime={renderedPanel.disabledTime}
    onSelect={selectTime}
    onHover={handleTimeHover}
    onConfirm={renderedPanel.confirm ? () => timeInteraction.trigger(0, 'confirm') : undefined}
    cellRender={renderedPanel.timeCellRender}
    class={semantic?.classes.popup.content}
    style={semantic?.styles.popup.content}
    itemClass={semantic?.classes.popup.item}
    itemStyle={semantic?.styles.popup.item}
  />{/if}
{/snippet}{#snippet clearButton()}
  {#if clearEnabled && (multipleOptions ? multiplePicker.values.length : hoverValue || draft)
      && !blocked}
    <button
      type="button"
      data-picker-clear class={`${prefix}-clear`}
      aria-label={actualLocale.clear}
      onclick={handleClearSelection}
    >{#if clearContent === null
        || typeof clearContent === 'boolean' || clearContent === ''}<span class={`${prefix}-clear-btn`}></span>
    {:else if clearContent !== undefined}<RenderContent value={clearContent} />
    {:else}<FeedbackIcon name="close-circle-filled" />{/if}</button>
  {/if}
{/snippet}{#snippet pickerSuffix()}
  {#if suffixContent !== false && suffixContent !== null && suffixContent !== ''}
    <span
      class={[`${prefix}-suffix`, semantic?.classes.suffix]}
      style={semantic?.styles.suffix}
      aria-hidden="true"
    >
      {#if suffixContent === undefined || suffixContent === true}
        <OutlinedIcon name={time ? 'clock-circle' : 'calendar'} />{#if feedback.hasFeedback && feedback.icon}<FormFeedbackIcon descriptor={feedback.icon} />{/if}
      {:else}<RenderContent value={suffixContent} />{/if}
    </span>
  {/if}
{/snippet}{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`picker-prefix:${prefix}:${rootPrefix}`} />{/if}<div
  bind:this={rootElement} {@attach container.preparePortal}
  data-ant-picker-prefix={prefix} data-ant-picker-root-prefix={rootPrefix}
  role={time ? 'presentation' : 'group'} style={rootStyle}
  dir={config.direction} onfocusout={handleBlurWithin}
  onclick={handleRootClick}
  onmousedown={handleRootMouseDown}
  onmouseenter={onMouseEnter}
  onmouseleave={onMouseLeave}
  class={[
      `${prefix} ant-picker-css-var`,
      componentTheme.className,
      `${prefix}-${actualVariant}`,
      multipleOptions && `${prefix}-multiple`,
      blocked && `${prefix}-disabled`,
      visible && `${prefix}-open`,
      focused && `${prefix}-focused`,
      resolvedSize === 'large' && `${prefix}-large`,
      resolvedSize === 'small' && `${prefix}-small`,
      resolvedStatus && `${prefix}-status-${resolvedStatus}`,
      feedback.hasFeedback && `${prefix}-has-feedback`,
      config.direction === 'rtl' && `${prefix}-rtl`,
      compactClasses(prefix, config.direction, compact),
      pickerConfig?.class,
      timeSemantic?.classes.root,
      className,
      dateSemantic?.classes.root,
      rootClassName
    ]}>
  {#if showLeadingContent}
    <div
      class={[`${prefix}-prefix`, semantic?.classes.prefix]}
      style={semantic?.styles.prefix}
    ><RenderContent value={leadingContent} /></div>
  {/if}
  {#if multipleOptions}
    <DatePickerSelectionTags
      dateKey={dates.key}
      {prefix}
      input={nativeInput}
      values={multiplePicker.values}
      format={multiplePicker.format}
      disabled={blocked}
      placeholder={placeholderText}
      clearLabel={actualLocale.clear}
      maxTagCount={multipleOptions.maxTagCount}
      tagRender={multipleOptions.tagRender}
      removeIcon={multipleOptions.removeIcon}
      onRemove={removeMultipleDate}
    />
    <input
      {...attributes}
      {...pickerEditorServerAutofocus(autofocusRequest)}
      bind:this={nativeInput}
      id={id ?? field?.id}
      name={name ?? field?.name}
      type="text"
      class={[`${prefix}-multiple-input`, semantic?.classes.input]}
      style={semantic?.styles.input}
      data-picker-multiple-input
      role="combobox"
      aria-haspopup="dialog"
      aria-expanded={visible}
      aria-controls={popupId}
      aria-invalid={field?.invalid || resolvedStatus === 'error' || attributes['aria-invalid'] || undefined}
      aria-describedby={[attributes['aria-describedby'], field?.describedBy].filter(Boolean).join(' ') || undefined}
      aria-required={attributes.required ?? field?.required ?? attributes['aria-required']}
      aria-readonly="true"
      value={multipleText}
      defaultValue={multipleText}
      autocomplete="off"
      tabindex={attributes.tabindex ?? tabIndex}
      disabled={blocked}
      readonly
      {onclick}
      onkeydown={handleMultipleKeyDown}
      onfocus={event => {
        focused = true;
        notifyEditorFocus(event);
      }}
      onblur={handleNotifyEditorBlur}
    />
    {@render pickerSuffix()}
  {:else}
  <div class={[`${prefix}-input`, hoverValue && `${prefix}-input-placeholder`]}>
    {#if components?.input}
      <PickerEditor editor={components.input} attributes={editorAttributes()}
        register={customInput.register} size={resolvedSize} />
    {:else}
      <input {...editorAttributes()} bind:this={nativeInput} {@attach maskInput.attach} />
    {/if}
    {@render pickerSuffix()}
    {#if time}{@render clearButton()}{/if}
  </div>
  {/if}
  {#if !time || multipleOptions}{@render clearButton()}{/if}
</div><NoCompactStyle>{#key container.key}{#if container.rendered}
    {@const initialPopupStyle = untrack(() => container.style)}
    {@const panelContainer = readPanelContainer()}
    {@const panelHidden = !shown || !container.present}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_interactive_supports_focus (The panel observes descendant clicks. The input and panel controls own focus and keyboard activation.) -->
    <div bind:this={popup} data-picker-popup data-ant-picker-prefix={prefix} data-ant-picker-root-prefix={rootPrefix} id={popupId} popover="manual" role="dialog" aria-label={attributes['aria-label'] ?? (time ? placeholderText || actualLocale.timeSelect : actualLocale.placeholder)} hidden={panelHidden} inert={!visible} onfocusout={handleBlurWithin} class={[
        `${prefix}-dropdown ant-picker-css-var`,
        panelHidden && `${prefix}-dropdown-hidden`,
        componentTheme.className,
        config.direction === 'rtl' && `${prefix}-dropdown-rtl`,
        popupPlacement && `${prefix}-dropdown-placement-${popupPlacement}`,
        container.frame.className,
        semantic?.classes.popup.root,
        time && rootClassName
      ]} style={initialPopupStyle}
      {@attach container.attachStyle} {@attach container.attachMotion} {@attach container.portal}
      {@attach container.attachFormBoundary} onclick={handlePopupClick}>
      {#if renderedPanel.clockEditor}
        <div
          class={[`${prefix}-panel-container`,
            (renderedPanel.panelReplacement || renderedPanel.mode !== 'time')
              && `${prefix}-${renderedPanel.replacementMode}-panel-container`,
            panelContainer.className]}
          style={panelContainer.style}
          tabindex="-1"
          data-picker-authored-content={renderedPanel.panelRender ? true : undefined}
          onfocusin={rootTimeProps ? handlePanelFocusIn : undefined}
          onfocusout={handlePanelFocusOut}
        >
          {#if typeof renderedPanel.panelRender === 'function'}{@render renderedPanel.panelRender(timePanelLayout)}
          {:else if renderedPanel.panelRender}<RenderContent value={authoredPanel.panel} />
          {:else}{@render timePanelLayout()}{/if}
        </div>
      {:else}
      <div bind:this={datePanelContainer}
        class={[`${prefix}-panel-container`,
          renderedPanel.panelReplacement && `${prefix}-${renderedPanel.replacementMode}-panel-container`,
          panelContainer.className]}
        style={panelContainer.style} tabindex="-1"
        data-picker-authored-content={renderedPanel.panelRender ? true : undefined}
        onfocusin={handlePanelFocusIn} onfocusout={handlePanelFocusOut}>
        {#if typeof renderedPanel.panelRender === 'function'}{@render renderedPanel.panelRender(datePanelLayout)}
        {:else if renderedPanel.panelRender}<RenderContent value={authoredPanel.panel} />
        {:else}{@render datePanelLayout()}{/if}
      </div>
      {/if}
    </div>
{/if}{/key}</NoCompactStyle>
