import type { Snippet } from 'svelte';
import type { HTMLInputAttributes, HTMLAttributes } from 'svelte/elements';
import type { ComponentSize, RenderEmptyContent } from '../types';
import type { FormValidateStatus } from '../form/form-error-list.types';
import type { SelectAllowClear, SelectMenuItemIconInfo, SelectRenderNode, SelectSuffixInfo } from '../select/select-icons.types';
import type { SelectComponents } from '../select/select-components.types';
import type {
  SelectClassNames, SelectFieldNames, SelectLabelRenderInfo, SelectOptionRender, SelectPopupAlign,
  SelectPopupRender, SelectProps, SelectRef, SelectSemanticValue, SelectStyle, SelectStyles, SelectTagRender
} from '../select/select.types';

/** Shared Select methods. nativeElement and inputElement remain separate bindable props. */
export type AutoCompleteRef = SelectRef;

export type AutoCompleteClassNames = Pick<SelectClassNames,
  'root' | 'prefix' | 'input' | 'placeholder' | 'content' | 'clear' | 'popup'>;
export type AutoCompleteStyles = Pick<SelectStyles,
  'root' | 'prefix' | 'input' | 'placeholder' | 'content' | 'clear' | 'popup'>;
/** Own raw props and three normalized wrapper fields, without defaults or context applied. */
export interface AutoCompleteSemanticInfo<
  OptionType extends object = AutoCompleteItem, RootElement extends HTMLElement = HTMLDivElement,
  EditorElement extends HTMLElement = HTMLInputElement | HTMLTextAreaElement
> {
  props: Omit<AutoCompleteProps<OptionType, RootElement, EditorElement>, 'nativeElement' | 'inputElement'> & {
    popupRender: SelectPopupRender | undefined;
    onOpenChange: AutoCompleteProps<OptionType, RootElement, EditorElement>['onOpenChange'];
    popupMatchSelectWidth: AutoCompleteProps<OptionType, RootElement, EditorElement>['popupMatchSelectWidth'];
  };
}

export interface AutoCompleteOption {
  value: string;
  label?: RenderEmptyContent;
  key?: string | number | bigint;
  disabled?: boolean;
  title?: string;
  class?: string;
  /** Inline CSS for the option. Authored properties take precedence over styles.popup.listItem. */
  style?: SelectStyle;
}
export interface AutoCompleteGroup {
  label?: RenderEmptyContent;
  key?: string | number | bigint;
  options: readonly AutoCompleteOption[];
}
export type AutoCompleteItem = AutoCompleteOption | AutoCompleteGroup;
/** Controls the query and filtering of AutoComplete suggestions. */
export interface AutoCompleteSearchConfig<OptionType extends object = AutoCompleteItem> {
  searchIcon?: RenderEmptyContent;
  /** The predicate receives a shallow copy of the original option or group. */
  filterOption?: boolean | ((text: string, option: OptionType) => boolean);
  onSearch?: (text: string) => void;
}
export interface AutoCompleteInput {
  attributes: Pick<
    HTMLInputAttributes,
    'id'
    | 'value'
    | 'name'
    | 'placeholder'
    | 'maxlength'
    | 'autofocus'
    | 'tabindex'
    | 'disabled'
    | 'required'
    | 'readonly'
    | 'dir'
    | 'autocomplete'
    | 'role'
    | 'aria-expanded'
    | 'aria-controls'
    | 'aria-activedescendant'
    | 'aria-autocomplete'
    | 'aria-invalid'
    | 'aria-describedby'
    | 'aria-label'
  > & {
    class?: string;
    style?: string;
    oninput: (event: Event) => void;
    /** Forwards clipboard text when tokenSeparators is set. */
    onpaste?: (event: ClipboardEvent) => void;
    onkeydown: (event: KeyboardEvent) => void;
    onkeyup: (event: KeyboardEvent) => void;
    onclick: (event: MouseEvent) => void;
    onfocus: (event: FocusEvent) => void;
    onblur: (event: FocusEvent) => void;
  };
  register: (element: HTMLInputElement | HTMLTextAreaElement) => { destroy: () => void; };
}
/** Free text with options, suggestion selection, and a custom input snippet. */
export interface AutoCompleteProps<
  OptionType extends object = AutoCompleteItem, RootElement extends HTMLElement = HTMLDivElement,
  EditorElement extends HTMLElement = HTMLInputElement | HTMLTextAreaElement
> extends Omit<
  HTMLInputAttributes,
  'value'
  | 'defaultValue'
  | 'size'
  | 'children'
  | 'placeholder'
  | 'onchange'
  | 'onselect'
  | 'oninput'
  | 'onfocus'
  | 'onblur'
  | 'onkeydown'
  | 'onkeyup'
  | 'onclick'
  | 'prefix'
  | 'style'
> {
  /** Local Select namespace. An empty string inherits ConfigProvider. */
  prefixCls?: string;
  /** Replaces the entire field or just the editor. children takes precedence over components.input. */
  components?: SelectComponents<RootElement, EditorElement>;
  /** Visible hint for the built-in editor. Text and numbers also supply the native attribute. */
  placeholder?: RenderEmptyContent;
  /** Affix content. Falsy scalars, including 0, produce no node. */
  prefix?: RenderEmptyContent;
  suffix?: SelectRenderNode<SelectSuffixInfo>;
  suffixIcon?: RenderEmptyContent;
  loadingIcon?: RenderEmptyContent;
  menuItemSelectedIcon?: SelectRenderNode<SelectMenuItemIconInfo<string>>;
  removeIcon?: SelectRenderNode<undefined>;
  loading?: boolean;
  options?: readonly OptionType[];
  /** Field names for original options and one level of groups. */
  fieldNames?: SelectFieldNames;
  /** Passive leaf content. Metadata and absolute index reflect the current flattened list. */
  optionRender?: SelectOptionRender<string, OptionType>;
  /** Pure display producer. The editor retains the original string value. */
  labelRender?: (info: SelectLabelRenderInfo<string>) => RenderEmptyContent;
  /** Inherited Select limit. AutoComplete keeps one value regardless of this setting. */
  maxCount?: SelectProps['maxCount'];
  /** Character limit for Select tags. The complete query stays in the AutoComplete editor. */
  maxTagTextLength?: SelectProps['maxTagTextLength'];
  /** Select tag count, available to semantic callbacks. */
  maxTagCount?: SelectProps['maxTagCount'];
  /** Select overflow content, available to semantic callbacks. */
  maxTagPlaceholder?: SelectProps['maxTagPlaceholder'];
  /** Passed to semantic metadata. Combobox mode does not call the tag renderer. */
  tagRender?: SelectTagRender<string>;
  /** Arbitrary text, or null for a controlled empty editor. Undefined uses local state. */
  value?: string | null;
  /** Initial local text. Null starts empty. Later changes do not reinitialize state. */
  defaultValue?: string | null;
  open?: boolean;
  /** @defaultValue false */
  defaultOpen?: boolean;
  /** Include focus to request opening whenever the control receives focus. */
  showAction?: SelectProps['showAction'];
  /** Focus the editor when it mounts. A native autofocus attribute takes precedence. */
  autoFocus?: SelectProps['autoFocus'];
  /** Tab order of the editor. A native tabindex attribute takes precedence. */
  tabIndex?: SelectProps['tabIndex'];
  /** A nonempty name selects `${selectPrefix}-dropdown-${animation}` for the popup. */
  animation?: string;
  /** Undefined uses the shared slide-up name. An empty string disables named motion. */
  transitionName?: string;
  /** Inherited option consumed by rc-select 1.10.1 without starting choice motion. */
  choiceTransitionName?: SelectProps['choiceTransitionName'];
  /** Physical popup corner. Defaults to bottomLeft or bottomRight in RTL. */
  placement?: SelectProps['placement'];
  /** Shallow overrides for the alignment entry selected by placement. */
  popupAlign?: SelectPopupAlign;
  /** Replaces the built-in placement map, including when supplied as an empty object. */
  builtinPlacements?: Readonly<Record<string, SelectPopupAlign>>;
  /** Local writing direction. Undefined inherits ConfigProvider. */
  direction?: SelectProps['direction'];
  /** Inherits ConfigProvider.select. The combobox stays editable when false. */
  showSearch?: boolean | AutoCompleteSearchConfig<OptionType>;
  /** Restores pasted line breaks and passes the query to a function separator.
   * The value stays a string.
   */
  tokenSeparators?: SelectProps['tokenSeparators'];
  /** Free typing and selection. Clearing can emit undefined followed by an empty string. */
  onChange?: (value: string | undefined, option: Partial<OptionType> | undefined) => void;
  /** Reselecting also notifies the owner. The option retains its raw fields. */
  onSelect?: (value: string, option: OptionType) => void;
  onDeselect?: (value: string, option: OptionType) => void;
  onOpenChange?: (open: boolean) => void;
  onClear?: () => void;
  onInputKeyDown?: (event: KeyboardEvent) => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  onKeyUp?: (event: KeyboardEvent) => void;
  /** Receives native clicks on the selector or authored root. */
  onClick?: (event: MouseEvent) => void;
  /** Receives native presses on the standard selector and in the popup. */
  onMouseDown?: (event: MouseEvent) => void;
  /** Entering the selector root from outside the field, including from its popup. */
  onMouseEnter?: SelectProps['onMouseEnter'];
  /** Leaving the selector root, including when moving into its popup. */
  onMouseLeave?: SelectProps['onMouseLeave'];
  onFocus?: (event: FocusEvent) => void;
  onBlur?: (event: FocusEvent) => void;
  onPopupScroll?: HTMLAttributes<HTMLDivElement>['onscroll'];
  /**
   * The local getter receives the Select root and overrides ConfigProvider. undefined inherits the
   * provider. Without a shared getter, positioning stays native.
   */
  getPopupContainer?: (trigger: HTMLElement) => HTMLElement | ShadowRoot;
  /** @defaultValue false */
  backfill?: boolean;
  /** @defaultValue false */
  defaultActiveFirstOption?: boolean;
  /** @defaultValue false */
  allowClear?: boolean | SelectAllowClear;
  /** Local empty suggestions. A falsy value keeps the empty combobox closed. */
  notFoundContent?: RenderEmptyContent;
  /** @defaultValue true */
  popupMatchSelectWidth?: boolean | number;
  /** @defaultValue 256 */
  listHeight?: number;
  /** An omitted prop inherits ConfigProvider. An explicit undefined enables the upstream default. */
  virtual?: boolean;
  /** Estimated height before measurement. Defaults to token.controlHeight, and 0 disables windowing. */
  listItemHeight?: number;
  showScrollBar?: boolean | 'optional';
  /** Native editor length limit. An explicit maxlength or authored editor attribute takes precedence. */
  maxLength?: number;
  /** Most recent active value in a microtask. null means no active row. */
  onActive?: (value: string | null) => void;
  size?: ComponentSize;
  status?: FormValidateStatus;
  /** @defaultValue 'outlined' */
  /** Reads Select config. A local variant overrides Form and the provider. */
  variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
  /** For a custom control, apply attributes and register from the snippet context. */
  children?: Snippet<[AutoCompleteInput]>;
  class?: string;
  /** The root and popup receive the same class. */
  rootClassName?: string;
  classNames?: SelectSemanticValue<AutoCompleteClassNames, AutoCompleteSemanticInfo<OptionType, RootElement, EditorElement>['props']>;
  styles?: SelectSemanticValue<AutoCompleteStyles, AutoCompleteSemanticInfo<OptionType, RootElement, EditorElement>['props']>;
  /**
   * A CSS object and the existing CSS string style the single public root. Class and CSS string
   * preserve the input's inherited color. Control semantics set independent colors.
   */
  style?: SelectStyle | null;
  /** The pure producer also runs while closed and during SSR. A nullish result leaves the popup empty. */
  popupRender?: SelectPopupRender;
  /** Direct popup-root style. A zIndex from styles.popup.root takes priority. */
  popupStyle?: SelectStyle;
  /** The native ref is available after mount and cleared on unmount. */
  nativeElement?: NoInfer<RootElement> | HTMLDivElement;
  /** The native ref is available after mount and cleared on unmount. */
  inputElement?: NoInfer<EditorElement> | HTMLInputElement | HTMLTextAreaElement;
}
