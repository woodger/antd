import type { Dayjs } from 'dayjs';
import type { PopupSourceAlign } from '../popup/popup-position.engine';
import type { HTMLAttributes, HTMLInputAttributes } from 'svelte/elements';
import type { Snippet } from 'svelte';
import type { InputContent } from '../input/input.types';
import type { FormValidateStatus } from '../form/form-error-list.types';
import type { CSSStyle } from '../style/inline-style.types';
import type { ComponentSize, RenderEmptyContent } from '../types';
import type { PickerLocale } from './picker-locale.types';
import type { RangePickerProps } from './range-picker.types';
import type { TimePickerColumnType } from './time-picker.types';
import type {
  DatePickerComponents, DatePickerEditorElement, DatePickerPanelNavigation,
  PickerCellRender, PickerExtraFooter, PickerPanelRender
} from './picker-components.types';
export type DatePickerLocale = {
  lang: Partial<PickerLocale>;
  timePickerLocale?: { placeholder?: string; rangePlaceholder?: [string, string]; };
};
export type DatePickerCalendarMode = 'date' | 'week' | 'month' | 'year' | 'decade' | 'quarter';
/** Visible panel. picker determines the field format and final selection. */
export type DatePickerMode = DatePickerCalendarMode | 'time';
/** Final selection mode. decade remains available only for panel navigation. */
export type DatePickerPicker = 'date' | 'week' | 'month' | 'year' | 'quarter';
/** Rules for aligning the panel to the field. Percentage offsets refer to the specified rectangle. */
export type DatePickerPopupAlign = Omit<PopupSourceAlign, '_experimental'>;
export type DatePickerFormat<DateType extends object = Dayjs> = string | ((value: DateType) => string);
/** String field format. mask enables editing individual numeric sections. */
export interface DatePickerFormatConfig { format: string; type?: 'mask'; }
/** Shortcut for selecting one date from a supplied or lazy value. */
export interface DatePickerPreset<DateType extends object = Dayjs> {
  label: RenderEmptyContent;
  value: DateType | (() => DateType);
}
/** OriginNode keeps the standard native button. A renderer replaces it entirely. */
export interface DatePickerCellRenderInfo<DateType extends object = Dayjs> {
  prefixCls: string;
  originNode: Snippet;
  today: DateType;
  type: DatePickerMode | 'time';
  locale: PickerLocale;
  range?: 'start' | 'end';
  subType?: TimePickerColumnType;
}
export interface DatePickerDisabledTime {
  disabledHours?: () => number[];
  disabledMinutes?: (hour: number) => number[];
  disabledSeconds?: (hour: number, minute: number) => number[];
  disabledMilliseconds?: (hour: number, minute: number, second: number) => number[];
}
/** Time in the calendar, including visible units, steps, constraints, and the panel's initial date. */
export interface DatePickerTimeConfig<DateType extends object = Dayjs> {
  /** Time panel format. It overrides the field format when determining visible columns. */
  format?: string;
  showHour?: boolean;
  showMinute?: boolean;
  showSecond?: boolean;
  showMillisecond?: boolean;
  /** Defaults to the time or picker format. An explicit value takes precedence. */
  use12Hours?: boolean;
  hourStep?: number;
  minuteStep?: number;
  secondStep?: number;
  millisecondStep?: number;
  hideDisabledOptions?: boolean;
  /** In showTime, sets only the time for an empty selection. The panel supplies the date. */
  defaultOpenValue?: DateType;
  disabledTime?: (date: DateType) => DatePickerDisabledTime;
  /** Automatically selects the nearest enabled cell while scrolling the hour column. */
  changeOnScroll?: boolean;
  /** Value for the panel. The field's Now prop governs visibility. */
  showNow?: boolean;
}
export interface DatePickerPopupSlots<Value = string> {
  root?: Value;
  header?: Value;
  body?: Value;
  content?: Value;
  item?: Value;
  footer?: Value;
  container?: Value;
}

export interface DatePickerSlots<Value = string> {
  root?: Value;
  prefix?: Value;
  input?: Value;
  suffix?: Value;
  /** A string sets popup.root. */
  popup?: string | DatePickerPopupSlots<Value>;
}

/** Custom slot class or CSS. The callback receives the actual field props. */
export type DatePickerSemantic<Props extends object = DatePickerProps, Value = string> =
  DatePickerSlots<Value> | ((info: { props: Props; }) => DatePickerSlots<Value> | undefined);

export type DatePickerAllowClear = boolean | { clearIcon?: InputContent; };

/** Focus in the picker editor or within its popup panel. */
export type DatePickerFocusEvent = FocusEvent & { currentTarget: EventTarget & HTMLElement; };
/** Single and multiple pickers pass empty info. RangePicker supplies the boundary. */
export type DatePickerFocusHandler<Info = Record<string, never>> =
  (event: DatePickerFocusEvent, info: Info) => void;
/** A native keyboard event from the picker input or replacement textarea. */
export type DatePickerKeyboardEvent = KeyboardEvent & {
  currentTarget: EventTarget & DatePickerEditorElement;
};

/** Shared DatePicker and RangePicker semantics. A nested provider replaces the object. */
export interface DatePickerConfig {
  class?: string;
  style?: CSSStyle;
  variant?: DatePickerProps['variant'];
  classNames?: DatePickerSemantic<DatePickerProps | DatePickerMultipleProps | RangePickerProps>;
  styles?: DatePickerSemantic<DatePickerProps | DatePickerMultipleProps | RangePickerProps, CSSStyle>;
  suffixIcon?: InputContent;
  allowClear?: DatePickerAllowClear;
}
/** Selects a single date or datetime using a date adapter, input, and localized panel. */
export interface DatePickerProps<DateType extends object = Dayjs> extends Omit<
  HTMLInputAttributes,
  'value' | 'defaultValue' | 'size' | 'type' | 'children' | 'prefix' | 'multiple'
    | 'onchange' | 'oninput' | 'onselect' | 'style'
>, DatePickerPanelNavigation, Omit<DatePickerTimeConfig<DateType>, 'format'> {
  style?: CSSStyle;
  multiple?: false;
  /** Calendar period or time selection. @defaultValue 'date' */
  picker?: DatePickerPicker | 'time';
  /** Controlled panel. The component proposes navigation through onPanelChange. */
  mode?: DatePickerMode;
  /** Controlled date or null. The component leaves application UTC serialization to the owner. */
  value?: DateType | null;
  /** Initial local date when value is omitted. */
  defaultValue?: DateType | null;
  /** The local picker owner overrides ConfigProvider.prefixCls for both the field and panel. */
  prefixCls?: string;
  /** Time columns for picker=date. The week, month, year, and quarter modes ignore this option. @defaultValue false */
  showTime?: boolean | DatePickerTimeConfig<DateType>;
  /** Week numbers in the date or week panel. Enabled by default only for picker=week. */
  showWeek?: boolean;
  /** The first format determines display. Additional string formats are accepted for parsing. A type=mask object enables numeric sections. */
  format?: DatePickerFormat<DateType> | DatePickerFormat<DateType>[] | DatePickerFormatConfig;
  /** Initial panel date, reapplied whenever the popup opens. Null uses the normal fallback. */
  defaultPickerValue?: DateType | null;
  /** Controlled panel date, independent of the selected value. Null uses the local panel date. */
  pickerValue?: DateType | null;
  open?: boolean;
  /** @defaultValue false */
  defaultOpen?: boolean;
  disabledDate?(date: DateType, info: { type: DatePickerMode; }): boolean;
  minDate?: DateType;
  maxDate?: DateType;
  /** When enabled, publishes selection after OK confirmation. */
  needConfirm?: boolean;
  /** @defaultValue true */
  allowClear?: DatePickerAllowClear;
  /** Focuses the editor when it mounts. Native autofocus takes precedence. */
  autoFocus?: boolean;
  /** Tab order of the editor, overridden by native tabindex. */
  tabIndex?: number;
  /** Autocomplete hint for the single or range editor. Defaults to off. */
  autoComplete?: HTMLInputAttributes['autocomplete'];
  inputReadOnly?: boolean;
  /** @defaultValue false */
  preserveInvalidOnBlur?: boolean;
  /** @defaultValue true */
  showNow?: boolean;
  size?: ComponentSize;
  /** Visual status. An empty or omitted value inherits the FormItem status. */
  status?: FormValidateStatus;
  prefix?: InputContent;
  /** true and undefined show the calendar and Form feedback. null, false, and '' hide the suffix. */
  suffixIcon?: InputContent;
  /** Local styling overrides Form and ConfigProvider. Defaults to outlined. */
  variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
  locale?: DatePickerLocale;
  onChange?: (value: DateType | null, dateString: string) => void;
  onCalendarChange?: (
    value: DateType | null,
    dateString: string,
    info: { source: 'date' | 'time'; }
  ) => void;
  /** The OK button reports the draft being confirmed before publishing the change. */
  onOk?: (value: DateType) => void;
  onClear?: () => void;
  onPickerValueChange?: (
    value: DateType,
    info: { source: 'reset' | 'panel'; mode: DatePickerMode; }
  ) => void;
  onOpenChange?: (open: boolean) => void;
  onPanelChange?: (value: DateType, mode: DatePickerMode) => void;
  /** Reports editor and panel focus, including moves within the picker. */
  onFocus?: DatePickerFocusHandler;
  /** Reports editor and panel blur, including moves within the picker. */
  onBlur?: DatePickerFocusHandler;
  /** Reports a native keyboard event from the editor. */
  onKeyDown?: (event: DatePickerKeyboardEvent) => void;
  /** Reports a selector click after focus and the open request. */
  onClick?: HTMLAttributes<HTMLDivElement>['onclick'];
  /** Reports a selector mouse press. Adornments preserve the current focus. */
  onMouseDown?: HTMLAttributes<HTMLDivElement>['onmousedown'];
  /** Reports when the pointer enters the selector. */
  onMouseEnter?: HTMLAttributes<HTMLDivElement>['onmouseenter'];
  /** Reports when the pointer leaves the selector. */
  onMouseLeave?: HTMLAttributes<HTMLDivElement>['onmouseleave'];
  /** Date shortcut with a string or Snippet label. */
  presets?: readonly DatePickerPreset<DateType>[];
  /** Temporarily displays a date on hover without changing the selected value. @defaultValue 'hover' */
  previewValue?: false | 'hover';
  cellRender?: PickerCellRender<DateType | number | 'am' | 'pm', DatePickerCellRenderInfo<DateType>>;
  /** Replaces individual elements while preserving DatePicker selection, validation, and confirmation. */
  components?: DatePickerComponents<DateType>;
  /** Complete panel layout: presets, calendar or time, and footer. */
  panelRender?: PickerPanelRender;
  renderExtraFooter?: PickerExtraFooter;
  /** Defaults to bottomLeft in LTR and bottomRight in RTL, matching rc-picker. */
  placement?: 'bottomLeft' | 'bottomRight' | 'topLeft' | 'topRight';
  /** Defaults to the provider's slide-up. An explicit undefined or empty name disables it. */
  transitionName?: string;
  /** Overlays settings on the selected placement entry and replaces its nested overflow object. */
  popupAlign?: DatePickerPopupAlign;
  /** Replaces the built-in placements map, including when passed an empty object. */
  builtinPlacements?: Readonly<Record<string, DatePickerPopupAlign>>;
  /** Local container. undefined inherits ConfigProvider.getPopupContainer. */
  getPopupContainer?: (trigger: HTMLElement) => HTMLElement | ShadowRoot;
  class?: string;
  rootClassName?: string;
  classNames?: DatePickerSemantic<DatePickerProps<DateType>>;
  styles?: DatePickerSemantic<DatePickerProps<DateType>, CSSStyle>;
  /** The native ref is available after mount and cleared on unmount. */
  nativeElement?: HTMLDivElement;
}

/** Time selection with the root DatePicker's semantics and settings. */
export interface DatePickerTimeProps<DateType extends object = Dayjs>
  extends DatePickerProps<DateType> {
  picker: 'time';
}

/** Date and actions for one selected tag. Value retains the original date object. */
export interface DatePickerTagContext<DateType extends object = Dayjs> {
  label: string;
  value: DateType;
  disabled: boolean;
  closable: boolean;
  onClose: (event?: MouseEvent) => void;
}

/** Multiple period or time selection with a separate panel draft. */
export interface DatePickerMultipleProps<DateType extends object = Dayjs> extends Omit<
  DatePickerProps<DateType>,
  'multiple' | 'value' | 'defaultValue' | 'showTime' | 'onChange'
    | 'onCalendarChange' | 'onOk' | 'classNames' | 'styles'
> {
  multiple: true;
  value?: readonly DateType[] | null;
  defaultValue?: readonly DateType[] | null;
  showTime?: false;
  /** Sorts changed selections by time while preserving the input value order. @defaultValue true */
  order?: boolean;
  maxTagCount?: number | 'responsive';
  /** Renders the content of an ordinary selected tag. */
  tagRender?: Snippet<[DatePickerTagContext<DateType>]>
    | { render: (info: DatePickerTagContext<DateType>) => RenderEmptyContent; };
  removeIcon?: InputContent;
  onChange?: (value: DateType[] | null, dateStrings: string[] | null) => void;
  onCalendarChange?(
    value: DateType[], dateStrings: string[], info: { source: 'date' | 'time'; }
  ): void;
  onOk?: (value: DateType[]) => void;
  classNames?: DatePickerSemantic<DatePickerMultipleProps<DateType>>;
  styles?: DatePickerSemantic<DatePickerMultipleProps<DateType>, CSSStyle>;
}

type SelectionField = 'value' | 'defaultValue' | 'showTime' | 'onChange'
  | 'onCalendarChange' | 'onOk' | 'classNames' | 'styles';

/** The template declaration infers the value type from multiple. */
export type DatePickerSelectionProps<Multiple extends boolean, DateType extends object = Dayjs> = Omit<
  DatePickerProps<DateType>, 'multiple' | SelectionField
> & {
  multiple?: Multiple;
} & {
  [Field in SelectionField]?: Multiple extends true
    ? DatePickerMultipleProps<DateType>[Field] : DatePickerProps<DateType>[Field];
} & Pick<DatePickerMultipleProps<DateType>, 'order' | 'maxTagCount' | 'tagRender' | 'removeIcon'>;
