import type { Snippet } from 'svelte';
import type { DOMAttributes, HTMLAttributes } from 'svelte/elements';
import type { ComponentSize, RenderEmptyContent } from '../types';
import type { FormValidateStatus } from '../form/form-error-list.types';
import type { PopupSourceAlign } from '../popup/popup-position.engine';
import type { CSSStyle } from '../style/inline-style.types';
import type { SelectInputComponent, SelectRootComponent } from '../select/select-components.types';
import type {
  SelectAllowClear, SelectRenderNode, SelectSuffixInfo, SelectTagRemoveIcon
} from '../select/select-icons.types';
import type {
  SelectPopupOverride, SelectTagPlaceholderProducer, SelectTagRender, SelectTokenSeparators
} from '../select/select.types';

export type CascaderRawValue = string | number;
export type CascaderPathSegment = CascaderRawValue | null;
export type CascaderPath<Value extends CascaderPathSegment = CascaderRawValue> = readonly Value[];
export type CascaderInternalPath = CascaderPath<CascaderPathSegment>;
export type CascaderValue<
  Multiple extends boolean = false,
  Value extends CascaderPathSegment = CascaderRawValue
> = Multiple extends true ? readonly CascaderPath<Value>[] : CascaderPath<Value>;
export type CascaderContent = Exclude<RenderEmptyContent, undefined>;
export type CascaderStrategy = 'SHOW_PARENT' | 'SHOW_CHILD';
/** Popup alignment points, offsets, and overflow constraints. */
export type CascaderPopupAlign = Omit<PopupSourceAlign, '_experimental'>;

export interface CascaderOption<Value extends CascaderPathSegment = CascaderRawValue> {
  label?: CascaderContent;
  value?: Value;
  children?: readonly CascaderOption<Value>[];
  disabled?: boolean;
  disableCheckbox?: boolean;
  /** false keeps expansion and loadData enabled until children appear. */
  isLeaf?: boolean;
  title?: string;
  [property: string]: unknown;
}

export type CascaderOptionData = CascaderOption<CascaderPathSegment>;

export interface CascaderFieldNames<ValueField extends string = string> {
  label?: string;
  value?: ValueField;
  children?: string;
}

export interface CascaderRenderInfo<OptionType extends CascaderOptionData = CascaderOption> {
  path: readonly OptionType[];
  searchValue: string;
  /** Original row content, including highlighted search matches. */
  originNode: Snippet;
}

type CascaderOptionRenderArguments<OptionType extends CascaderOptionData> = [
  option: OptionType, info: CascaderRenderInfo<OptionType>
];

type CascaderOptionRender<OptionType extends CascaderOptionData> =
  Snippet<CascaderOptionRenderArguments<OptionType>> | {
    render: (...args: CascaderOptionRenderArguments<OptionType>) => RenderEmptyContent;
  };

type CascaderDisplayRenderArguments<OptionType extends CascaderOptionData> = [
  labels: CascaderContent[], selectedOptions: (OptionType | undefined)[]
];

type CascaderDisplayRender<OptionType extends CascaderOptionData> =
  Snippet<CascaderDisplayRenderArguments<OptionType>> | {
    render: (...args: CascaderDisplayRenderArguments<OptionType>) => RenderEmptyContent;
  };

/** Searches full paths and manages the search text through showSearch. */
export interface CascaderSearchConfig<OptionType extends CascaderOptionData = CascaderOption> {
  filter?: (search: string, path: OptionType[], fields: CascaderFieldNames) => boolean;
  /** A producer resolves each matching path in traversal order before any sort. */
  render?: Snippet<[string, OptionType[], string, Required<CascaderFieldNames>]> | {
    render: (
      search: string,
      path: OptionType[],
      prefixCls: string,
      fields: Required<CascaderFieldNames> & { key: string; }
    ) => RenderEmptyContent;
  };
  sort?: (
    first: OptionType[],
    second: OptionType[],
    search: string,
    fields: Required<CascaderFieldNames>
  ) => number;
  /** @defaultValue true */
  matchInputWidth?: boolean;
  /** false and nonpositive numbers disable the limit. @defaultValue 50 */
  limit?: number | false;
  searchValue?: string;
  onSearch?: (search: string) => void;
  /** @defaultValue true */
  autoClearSearchValue?: boolean;
  searchIcon?: CascaderContent;
}

export type CascaderSlots<Value> = Partial<Record<
  'root' | 'prefix' | 'suffix' | 'input' | 'placeholder' | 'content'
  | 'item' | 'itemContent' | 'itemRemove',
  Value
>> & {
  popup?: Value | Partial<Record<'root' | 'list' | 'listItem', Value>>;
};

interface CascaderSemanticState {
  disabled: boolean;
  size: ComponentSize;
  variant: 'outlined' | 'borderless' | 'filled' | 'underlined';
  /** Resolved Form status. The local Cascader.status accepts error or warning. */
  status?: FormValidateStatus;
}

/** ConfigProvider callbacks can serve Cascaders with different option and editor types. */
export interface CascaderSemantic {
  props: CascaderSemanticState & {
    multiple?: boolean;
    options?: readonly CascaderOptionData[];
    value?: CascaderValue<boolean, CascaderPathSegment>;
    open?: boolean;
    animation?: string;
    transitionName?: string;
    choiceTransitionName?: string;
    popupAlign?: CascaderPopupAlign;
    builtinPlacements?: Readonly<Record<string, CascaderPopupAlign>>;
    /** The remaining source props pass through as provided. Narrow their types before use. */
    [property: string]: unknown;
  };
}

/** Local callbacks use the authored props and the four resolved presentation props. */
export interface CascaderSemanticInfo<
  OptionType extends CascaderOptionData = CascaderOption,
  Multiple extends boolean = false,
  ValueField extends string = string,
  EditorElement extends HTMLElement = HTMLInputElement
> extends CascaderSemantic {
  props: Omit<CascaderProps<OptionType, Multiple, ValueField, EditorElement>,
    keyof CascaderSemanticState | 'nativeElement' | 'inputElement'>
    & CascaderSemanticState & Record<string, unknown>;
}

export type CascaderSemanticValue<Value, Info extends CascaderSemantic = CascaderSemantic> =
  CascaderSlots<Value> | ((info: Info) => CascaderSlots<Value> | undefined);

/** Flat CSS slots and the independent popup root, list, and list-item styles. */
export type CascaderStyleSlots = Omit<CascaderSlots<CSSStyle>, 'popup'> & {
  popup?: string | Partial<Record<'root' | 'list' | 'listItem', CSSStyle>>;
};

export type CascaderStyles<Info extends CascaderSemantic = CascaderSemantic> = CascaderStyleSlots
  | ((info: Info) => CascaderStyleSlots | undefined);

/** Inherited Cascader styling. Panel inherits only expandIcon and loadingIcon. */
export interface CascaderConfig {
  class?: string;
  style?: CSSStyle;
  variant?: CascaderSemantic['props']['variant'];
  classNames?: CascaderSemanticValue<string>;
  styles?: CascaderStyles;
  expandIcon?: CascaderContent;
  loadingIcon?: CascaderContent;
  clearIcon?: CascaderContent;
  removeIcon?: SelectTagRemoveIcon;
  suffixIcon?: CascaderContent;
  searchIcon?: CascaderContent;
}

export interface CascaderTagInfo {
  label: Snippet;
  /** rc-cascader path key joined with __RC_CASCADER_SPLIT__. */
  value?: string;
  disabled: boolean;
  closable: boolean;
  index?: number;
  onClose?: (event?: Event) => void;
  /** true for the maxTagCount summary tag, which has no value, index, or onClose. */
  isMaxTag: boolean;
}

export interface CascaderOmittedTag<OptionType extends CascaderOptionData = CascaderOption> {
  /** The default label or the full label returned by a displayRender producer. */
  label: CascaderContent | undefined;
  labels: CascaderContent[];
  options: (OptionType | undefined)[];
  value: string;
  disabled: boolean;
}

/** Full path metadata passed to a maxTagPlaceholder producer. */
export interface CascaderOmittedValue {
  label: RenderEmptyContent;
  value: string;
  key: string;
  valueCells: CascaderInternalPath;
  disabled: boolean | undefined;
}

export interface CascaderTriggerInfo {
  open: boolean;
  disabled: boolean;
  /** Bind to the native trigger. Pass its event to forward the selector's onClick. */
  onClick: (event?: MouseEvent) => void;
  onKeyDown: (event: KeyboardEvent) => void;
  onKeyUp: (event: KeyboardEvent) => void;
  'aria-expanded': boolean;
  'aria-controls': string;
}

/** An unknown indexed field retains the unrestricted string and number path type. */
type CascaderKnownValue<Value> = unknown extends Value
  ? CascaderRawValue
  : Extract<Value, CascaderPathSegment>;

/** A dynamic name keeps the broad path type. Keys inferred from options use canonical value. */
type CascaderFieldValue<OptionType extends CascaderOptionData, ValueField extends string> =
  string extends ValueField ? CascaderRawValue | Extract<OptionType['value'], null>
    : keyof OptionType extends ValueField ? CascaderKnownValue<OptionType['value']>
    : CascaderNamedFieldValue<OptionType, ValueField>;

/** An empty value field maps to canonical value just as it does in path lookup. */
type CascaderNamedFieldValue<OptionType extends CascaderOptionData, ValueField extends string> =
  ValueField extends '' ? CascaderKnownValue<OptionType['value']>
    : ValueField extends keyof OptionType ? CascaderKnownValue<OptionType[ValueField]>
    : CascaderRawValue;

/** Uses the specified field only after inference from options and fieldNames. */
type CascaderSelection<
  OptionType extends CascaderOptionData,
  Multiple extends boolean,
  ValueField extends string
> = CascaderValue<Multiple, CascaderFieldValue<NoInfer<OptionType>, NoInfer<ValueField>>>;

/** Shared path selection contract for the popup and standalone Panel. */
export interface CascaderPanelProps<
  OptionType extends CascaderOptionData = CascaderOption,
  Multiple extends boolean = false,
  ValueField extends string = string
> extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'onchange' | 'onfocus' | 'onblur' | 'onkeydown' | 'onkeyup'
    | 'prefix' | 'placeholder'
> {
  /** Local Select/Cascader namespace. An empty string inherits ConfigProvider. */
  prefixCls?: string;
  /** Infers candidate keys from the options when fieldNames.value is omitted. */
  options?: readonly (OptionType & Partial<Record<ValueField, unknown>>)[];
  /** Controlled paths. Passing undefined after a controlled value releases local state. */
  value?: CascaderSelection<OptionType, Multiple, ValueField>;
  /** Read once when the instance is created. */
  defaultValue?: CascaderSelection<OptionType, Multiple, ValueField>;
  /** @defaultValue false */
  multiple?: Multiple;
  /** Clearing yields undefined in single mode and an empty array in multiple mode. Missing options are preserved. */
  onChange?: (
    value: CascaderSelection<OptionType, Multiple, ValueField>
      | (Multiple extends true ? never : undefined),
    options: Multiple extends true
      ? (OptionType | undefined)[][]
      : (OptionType | undefined)[] | undefined
  ) => void;
  fieldNames?: CascaderFieldNames<ValueField>;
  /** Allows selecting intermediate nodes in single mode. @defaultValue false */
  changeOnSelect?: boolean;
  /** @defaultValue 'SHOW_PARENT' */
  showCheckedStrategy?: CascaderStrategy;
  /** @defaultValue 'click' */
  expandTrigger?: 'click' | 'hover';
  /** The Promise is not awaited. Update options.children or isLeaf to clear the loading indicator. */
  loadData?: (selectedOptions: OptionType[]) => void;
  expandIcon?: CascaderContent;
  loadingIcon?: CascaderContent;
  /** Receives the original option. originNode preserves search highlights. */
  optionRender?: CascaderOptionRender<OptionType>;
  notFoundContent?: CascaderContent;
  disabled?: boolean;
  direction?: 'ltr' | 'rtl';
  rootClassName?: string;
  /** The ref becomes available after mount and is cleared on unmount. */
  nativeElement?: HTMLDivElement;
}

/** Single or multiple cascader selection. value and open follow the controlled/default contract. */
export interface CascaderProps<
  OptionType extends CascaderOptionData = CascaderOption,
  Multiple extends boolean = false,
  ValueField extends string = string,
  EditorElement extends HTMLElement = HTMLInputElement
> extends Omit<
  CascaderPanelProps<OptionType, Multiple, ValueField>,
  'onkeydown' | 'onkeyup' | 'onfocus' | 'onblur' | 'style'
> {
  /** @defaultValue false */
  showSearch?: boolean | CascaderSearchConfig<OptionType>;
  /** Splitting clears the search without selecting paths. */
  tokenSeparators?: SelectTokenSeparators;
  /** Receives all labels and options along each selected path. */
  displayRender?: CascaderDisplayRender<OptionType>;
  open?: boolean;
  /** @defaultValue false */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Object form sets the accessible label and uses × when its clear icon is falsy. @defaultValue true */
  allowClear?: boolean | SelectAllowClear;
  onClear?: () => void;
  placeholder?: CascaderContent;
  prefix?: CascaderContent;
  /** Content or a producer with selector state. A nullish prop uses the existing suffix icon. */
  suffix?: SelectRenderNode<SelectSuffixInfo>;
  suffixIcon?: CascaderContent;
  /** Content, snippet, or a descriptor that renders a removable tag's glyph. */
  removeIcon?: SelectTagRemoveIcon;
  loading?: boolean;
  size?: ComponentSize;
  status?: FormValidateStatus;
  variant?: CascaderSemantic['props']['variant'];
  classNames?: CascaderSemanticValue<string,
    NoInfer<CascaderSemanticInfo<OptionType, Multiple, ValueField, EditorElement>>>;
  styles?: CascaderStyles<
    NoInfer<CascaderSemanticInfo<OptionType, Multiple, ValueField, EditorElement>>
  >;
  style?: CSSStyle;
  /** Inherited selector setting exposed to semantic callbacks. Use styles.popup.root on the popup. */
  popupStyle?: CSSStyle;
  /** @defaultValue false */
  popupMatchSelectWidth?: boolean | number;
  /** A nonempty name selects `${selectPrefix}-dropdown-${animation}` for the popup. */
  animation?: string;
  /** Undefined uses the shared slide-up name. An empty string disables named motion. */
  transitionName?: string;
  /** Inherited option consumed by rc-select 1.10.1 without starting choice motion. */
  choiceTransitionName?: string;
  /**
   * The local getter overrides ConfigProvider. Custom children provide their own DOM trigger.
   * CascaderPanel uses no popup container.
   */
  getPopupContainer?: (trigger: HTMLElement) => HTMLElement | ShadowRoot;
  placement?: 'bottomLeft' | 'bottomRight' | 'topLeft' | 'topRight';
  /** Shallow overrides for the alignment entry selected by placement. */
  popupAlign?: CascaderPopupAlign;
  /** Replaces the default placement map when supplied, including an empty map. */
  builtinPlacements?: Readonly<Record<string, CascaderPopupAlign>>;
  /** Receives the original menu. The producer form also runs while the popup is closed. */
  popupRender?: SelectPopupOverride;
  /** Renders the selected path or the overflow summary in multiple mode. */
  tagRender?: SelectTagRender<string, CascaderTagInfo>;
  /** In multiple mode, blocks editor search at the count of paths after showCheckedStrategy. */
  maxCount?: number;
  maxTagCount?: number | 'responsive';
  maxTagTextLength?: number;
  maxTagPlaceholder?: CascaderContent | Snippet<[CascaderOmittedTag<OptionType>[]]>
    | SelectTagPlaceholderProducer<CascaderOmittedValue>;
  /** Svelte equivalent of React children. The native trigger receives handlers and ARIA attributes through the snippet. */
  children?: Snippet<[CascaderTriggerInfo]>;
  components?: {
    /** Inherited rc-select option. Cascader uses children as its custom trigger. */
    root?: SelectRootComponent;
    /** Replaces the editor inside the standard control. */
    input?: SelectInputComponent<EditorElement>;
  };
  /** Focuses a newly mounted editor. Editor props can supply their own native autofocus. */
  autoFocus?: boolean;
  showAction?: ('focus' | 'click')[];
  onInputKeyDown?: (event: KeyboardEvent) => void;
  /** Focus at the selector or custom trigger. */
  onFocus?: (event: FocusEvent) => void;
  /** Blur at the selector or custom trigger. */
  onBlur?: (event: FocusEvent) => void;
  /** Keydown on the selector or forwarded by the custom trigger, after editor handling. */
  onKeyDown?: (event: KeyboardEvent) => void;
  /** Keyup on the selector or forwarded by the custom trigger. */
  onKeyUp?: (event: KeyboardEvent) => void;
  /** Mouse press on the selector or in its popup, before selection. */
  onMouseDown?: (event: MouseEvent) => void;
  /** Click on the selector or forwarded by the custom trigger. */
  onClick?: (event: MouseEvent) => void;
  /** Entering the selector or trigger from outside its field. */
  onMouseEnter?: (event: MouseEvent) => void;
  /** Leaving the selector or trigger, including when moving into its popup. */
  onMouseLeave?: (event: MouseEvent) => void;
  tabIndex?: number;
  /** Inherited selector option. An authored editor can set its own native maxlength. */
  maxLength?: number;
  /** Inherited selector option. The columns use their native scrollbar. */
  showScrollBar?: boolean | 'optional';
  onkeydown?: (event: KeyboardEvent) => void;
  onkeyup?: (event: KeyboardEvent) => void;
  onfocus?: DOMAttributes<EditorElement | HTMLInputElement>['onfocus'];
  onblur?: DOMAttributes<EditorElement | HTMLInputElement>['onblur'];
  onPopupScroll?: HTMLAttributes<HTMLUListElement>['onscroll'];
  /** The current editor, including the default input after a replacement is removed. */
  inputElement?: NoInfer<EditorElement> | HTMLInputElement;
}

/** `multiple` selects the path shape and change callback for a Cascader configuration. */
export type CascaderAutoProps<
  OptionType extends CascaderOptionData = CascaderOption,
  ValueField extends string = string,
  EditorElement extends HTMLElement = HTMLInputElement
> =
  | CascaderProps<OptionType, false, ValueField, EditorElement>
  | (CascaderProps<OptionType, true, ValueField, EditorElement> & { multiple: true; });

/** `multiple` selects the path shape and change callback for a panel configuration. */
export type CascaderPanelAutoProps<
  OptionType extends CascaderOptionData = CascaderOption,
  ValueField extends string = string
> =
  | CascaderPanelProps<OptionType, false, ValueField>
  | (CascaderPanelProps<OptionType, true, ValueField> & { multiple: true; });
