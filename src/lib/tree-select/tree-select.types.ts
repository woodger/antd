import type { Snippet } from 'svelte';
import type { CSSStyle } from '../style/inline-style.types';
import type { DOMAttributes, HTMLInputAttributes, HTMLAttributes } from 'svelte/elements';
import type { ComponentSize, RenderEmptyContent, Variant } from '../types';
import type { FormValidateStatus } from '../form/form-error-list.types';
import type { SelectTagRemoveIcon } from '../select/select-icons.types';
import type {
  TreeDataNode, TreeEventNode, TreeExpandAction, TreeKey, TreeRef, TreeTitleContent, TreeTitleRender
} from '../tree/tree.types';
import type {
  SelectPopupOverride, SelectTagInfo, SelectTagPlaceholderProducer, SelectTagRender
} from '../select/select.types';
import type { TreeSelectTokenSeparators } from './tree-select-token.engine';
import type { TreeSelectComponents, TreeSelectEditorElement } from './tree-select-components.types';
import type { PopupSourceAlign } from '../popup/popup-position.engine';
export type { TreeSelectTokenSeparators } from './tree-select-token.engine';
/** Methods bind:this. DOM-elements are provided through bindable props. */
export type TreeSelectRef = TreeRef;
/** Current AlignType without private experimental API; offsets save total Native string contract. */
export type TreeSelectPopupAlign = Omit<PopupSourceAlign, '_experimental'>;
export type TreeSelectRawValue = string | number;
export type TreeSelectLabel = string | number | boolean | null | undefined | Snippet
  | readonly TreeSelectLabel[];
type TreeSelectCheckableValue = TreeSelectLabel | bigint | Iterable<TreeSelectCheckableContent>;
/** The source contents of the checkbox are used only as a flag, without render/iteration/await. */
export type TreeSelectCheckableContent = TreeSelectCheckableValue | Promise<TreeSelectCheckableValue>;
export interface TreeSelectSuffixInfo {
  searchValue: string;
  open: boolean;
  focused: boolean;
  showSearch: boolean | undefined;
  loading: boolean | undefined;
}
export type TreeSelectSuffix = Exclude<TreeSelectLabel, Snippet> | Snippet<[TreeSelectSuffixInfo]> | {
  render: (info: TreeSelectSuffixInfo) => RenderEmptyContent;
};
export interface TreeSelectAllowClear {
  clearIcon?: TreeSelectLabel;
  label?: string;
}
/** Empty names use standard fields; key is always taken from value field. */
export interface TreeSelectFieldNames {
  value?: string;
  label?: string;
  children?: string;
}
/** Flat list links: names id/pId fields and the value of the root parent. */
export interface TreeSelectSimpleModeConfig {
  id?: string | number;
  pId?: string | number;
  /** By default null: all nodes without a found parent become roots. */
  rootPId?: TreeSelectRawValue | null;
}
export type TreeSelectSimpleMode = boolean | TreeSelectSimpleModeConfig;
export interface TreeSelectLabeledValue {
  value: TreeSelectRawValue;
  label?: TreeSelectLabel;
  halfChecked?: boolean;
  disabled?: boolean;
}
export type TreeSelectTagInfo = SelectTagInfo<TreeSelectRawValue>;
/** Omitted records have no synthetic key; a nullish prop uses the default. */
export type TreeSelectTagPlaceholder = string | number | boolean | null
  | readonly TreeSelectLabel[] | Snippet<[TreeSelectLabeledValue[]]>
  | SelectTagPlaceholderProducer<TreeSelectLabeledValue>;
export type TreeSelectValue =
  TreeSelectRawValue
  | TreeSelectLabeledValue
  | readonly (TreeSelectRawValue | TreeSelectLabeledValue)[]
  | null
  | undefined;
/** Authored node artwork or a descriptor that computes it from the current row state. */
export type TreeSelectNodeIcon<Data extends object = TreeSelectNode> =
  TreeTitleContent<TreeEventNode<Data>> | {
    render: (node: TreeEventNode<Data>) => RenderEmptyContent;
  };
interface TreeSelectBasicNode<Data extends object = TreeSelectNode> {
  value: TreeSelectRawValue;
  key?: TreeKey;
  title?: TreeSelectLabel;
  label?: TreeSelectLabel;
  disabled?: boolean;
  disableCheckbox?: boolean;
  checkable?: boolean;
  selectable?: boolean;
  isLeaf?: boolean;
  icon?: TreeSelectNodeIcon<Data>;
  switcherIcon?: TreeSelectNodeIcon<Data>;
  class?: string;
  className?: string;
  /** Styles the node row before styles.popup.item is applied. */
  style?: CSSStyle;
  [property: string]: unknown;
}
export interface TreeSelectNode extends TreeSelectBasicNode {
  children?: readonly TreeSelectNode[];
}
/** TreeSelectTreeNode accepts nested node declarations through its children snippet. */
export interface TreeSelectTreeNodeProps<Data extends object = TreeSelectNode> extends TreeSelectBasicNode<Data> {
  children?: Snippet;
}
export type TreeSelectStrategy = 'SHOW_ALL' | 'SHOW_PARENT' | 'SHOW_CHILD';
/** Configures how TreeSelect searches and filters nodes, including a controlled searchValue. */
export interface TreeSelectSearchConfig<Data extends object = TreeSelectNode> {
  searchValue?: string;
  onSearch?: (value: string) => void;
  autoClearSearchValue?: boolean;
  filterTreeNode?: boolean | ((search: string, node: Data) => boolean);
  treeNodeFilterProp?: string;
}
export interface TreeSelectChangeInfo {
  triggerValue?: TreeSelectRawValue;
}
type TreeSelectControlSlots<Value> = Partial<Record<
  'root' | 'prefix' | 'input' | 'suffix' | 'clear' | 'content' | 'placeholder'
  | 'item' | 'itemContent' | 'itemRemove', Value
>>;
type TreeSelectPopupSlots<Value> = Partial<Record<'root' | 'item' | 'itemTitle' | 'itemSwitcher', Value>>;
export type TreeSelectClassNames = TreeSelectControlSlots<string> & {
  /** The line is assigned popup.root. */
  popup?: string | TreeSelectPopupSlots<string>;
};
export type TreeSelectStyles<Value = CSSStyle> = TreeSelectControlSlots<Value> & {
  popup?: TreeSelectPopupSlots<Value>;
};
export interface TreeSelectSemanticInfo<
  ValueType extends TreeSelectValue = TreeSelectValue,
  Data extends object = TreeSelectNode,
  RootElement extends HTMLElement = HTMLDivElement,
  EditorElement extends TreeSelectEditorElement = HTMLInputElement
> {
  props: Omit<TreeSelectProps<ValueType, Data, RootElement, EditorElement>, 'disabled' | 'status' | 'variant' | 'onChange'> & {
    onChange?(
      value: ValueType,
      labels: TreeSelectLabel[] | null,
      extra: TreeSelectChangeInfo
    ): void;
    disabled: boolean;
    status?: FormValidateStatus;
    variant: Variant;
  };
}
export type TreeSelectSemanticValue<
  Slots, ValueType extends TreeSelectValue = TreeSelectValue, Data extends object = TreeSelectNode,
  RootElement extends HTMLElement = HTMLDivElement,
  EditorElement extends TreeSelectEditorElement = HTMLInputElement
> = Slots | ((info: TreeSelectSemanticInfo<ValueType, Data, RootElement, EditorElement>) => Slots | undefined);
export type TreeSelectSwitcherIcon = TreeSelectNodeIcon<TreeDataNode>;
/** Settings ConfigProvider.treeSelect. classNames and styles are used for registration. */
export interface TreeSelectConfig {
  class?: string;
  style?: CSSStyle;
  variant?: Variant;
  classNames?: TreeSelectClassNames | (<ValueType extends TreeSelectValue, Data extends object,
    RootElement extends HTMLElement, EditorElement extends TreeSelectEditorElement>(
    info: TreeSelectSemanticInfo<ValueType, Data, RootElement, EditorElement>
  ) => TreeSelectClassNames | undefined);
  styles?: TreeSelectStyles | (<ValueType extends TreeSelectValue, Data extends object,
    RootElement extends HTMLElement, EditorElement extends TreeSelectEditorElement>(
    info: TreeSelectSemanticInfo<ValueType, Data, RootElement, EditorElement>
  ) => TreeSelectStyles | undefined);
  switcherIcon?: TreeSelectSwitcherIcon;
}
/** Single/multiple selection of tree knots with check strategies, search and lazy load. */
export interface TreeSelectProps<
  ValueType extends TreeSelectValue = TreeSelectValue,
  Data extends object = TreeSelectNode,
  RootElement extends HTMLElement = HTMLDivElement,
  EditorElement extends TreeSelectEditorElement = HTMLInputElement
> extends Omit<
  HTMLInputAttributes,
  keyof DOMAttributes<HTMLInputElement> | 'value' | 'defaultValue' | 'size' | 'type'
    | 'prefix' | 'placeholder' | 'style'
>, Omit<DOMAttributes<EditorElement | HTMLInputElement>, 'children' | 'onchange' | 'oninput'> {
  style?: CSSStyle;
  /** Local namespace Select/TreeSelect; an empty line inherits ConfigProvider. */
  prefixCls?: string;
  /** Inherited prop: RTL and default placement is ConfigProvider; dir native remains a separate attribute. */
  direction?: 'ltr' | 'rtl';
  treeData?: readonly Data[];
  /** Used in the absence of treeData. */
  children?: Snippet;
  components?: TreeSelectComponents<RootElement, EditorElement>;
  fieldNames?: TreeSelectFieldNames;
  /** Flat list; false/undefined retain the nested structure. */
  treeDataSimpleMode?: TreeSelectSimpleMode;
  /** Managed value; the owner accepts the result via onChange. */
  value?: ValueType;
  /** Initial local value. Later prop changes do not reinitialize state. */
  defaultValue?: ValueType;
  /** @defaultValue false */
  multiple?: boolean;
  /** Truthy content enables standard checkboxes. The content and snippet are not rendered.
   * @defaultValue false
   */
  treeCheckable?: TreeSelectCheckableContent;
  /** Independent checkbox; also includes labelInValue. */
  treeCheckStrictly?: boolean;
  /** @defaultValue false */
  labelInValue?: boolean;
  /** The multiple limit; SHOW_PARENT and nonstrict SHOW_ALL disable the non-zero limit. */
  maxCount?: number;
  /** Truncation only string/number labels tags; callbacks and title retain full significance. */
  maxTagTextLength?: number;
  /** Visible tags; the remaining values are stored in callbacks and native FormData. */
  maxTagCount?: number | 'responsive';
  maxTagPlaceholder?: TreeSelectTagPlaceholder;
  /** Renders ordinary and overflow tags in multiple and checkable mode. */
  tagRender?: SelectTagRender<TreeSelectRawValue>;
  /** Inherited prop is not used by current Source Overflow; does not include tag motion. */
  choiceTransitionName?: string;
  showCheckedStrategy?: TreeSelectStrategy;
  onChange?: (
    value: ValueType,
    labels: TreeSelectLabel[] | null,
    extra: TreeSelectChangeInfo
  ) => void;
  onSelect?: (value: TreeSelectRawValue, node: Data | undefined) => void;
  onDeselect?: (value: TreeSelectRawValue, node: Data | undefined) => void;
  showSearch?: boolean | TreeSelectSearchConfig<Data>;
  /** Purifies tokenized search and closes the popup without choosing the values of the tree. */
  tokenSeparators?: TreeSelectTokenSeparators;
  treeNodeLabelProp?: string;
  open?: boolean;
  /** @defaultValue false */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Ant Design 6.6.8 closes this inherited callback via onOpenChange. */
  onPopupVisibleChange?: (open: boolean) => void;
  /** Focus adds an opening to focus; click preserves the usual opening pointer. */
  showAction?: ('focus' | 'click')[];
  /** Focus the editor when it mounts. A native autofocus value takes precedence. */
  autoFocus?: boolean;
  tabIndex?: number;
  /** As in Source TreeSelect, does not limit search; native maxlength sets DOM-restriction. */
  maxLength?: number;
  /** Native onkeydown cancels internal processing; this hook follows the Order of Source. */
  onInputKeyDown?: DOMAttributes<EditorElement | HTMLInputElement>['onkeydown'];
  onKeyDown?: DOMAttributes<RootElement | HTMLDivElement>['onkeydown'];
  onKeyUp?: DOMAttributes<RootElement | HTMLDivElement>['onkeyup'];
  onFocus?: DOMAttributes<RootElement | HTMLDivElement>['onfocusin'];
  onBlur?: DOMAttributes<RootElement | HTMLDivElement>['onfocusout'];
  onMouseDown?: DOMAttributes<RootElement | HTMLDivElement>['onmousedown'];
  onMouseEnter?: DOMAttributes<RootElement | HTMLDivElement>['onmouseenter'];
  onMouseLeave?: DOMAttributes<RootElement | HTMLDivElement>['onmouseleave'];
  onClick?: DOMAttributes<RootElement | HTMLDivElement>['onclick'];
  placeholder?: TreeSelectLabel;
  prefix?: TreeSelectLabel;
  /** Content, snippet, or a descriptor receiving field state. null/undefined use suffixIcon. */
  suffix?: TreeSelectSuffix;
  /** null hides the standard arrow. */
  suffixIcon?: TreeSelectLabel;
  /** @defaultValue false */
  allowClear?: boolean | TreeSelectAllowClear;
  onClear?: () => void;
  /** Content, snippet, or a descriptor that renders a removable tag's glyph. */
  removeIcon?: SelectTagRemoveIcon;
  /** Receives the original menu. The producer form also runs while the popup is closed. */
  popupRender?: SelectPopupOverride;
  notFoundContent?: TreeSelectLabel | null;
  /** @defaultValue false */
  loading?: boolean;
  treeExpandedKeys?: readonly TreeKey[];
  treeDefaultExpandedKeys?: readonly TreeKey[];
  /** @defaultValue false */
  treeDefaultExpandAll?: boolean;
  /** The title expands the node. With Ctrl, Meta, or Shift, it only selects. @defaultValue false */
  treeExpandAction?: TreeExpandAction;
  onTreeExpand?: (keys: TreeKey[]) => void;
  treeLoadedKeys?: readonly TreeKey[];
  onTreeLoad?: (keys: TreeKey[]) => void;
  /** Asynchronous download children; during the search does not start. */
  loadData?: (node: TreeEventNode<Data>) => PromiseLike<unknown>;
  /** @defaultValue false */
  treeLine?: boolean | { showLeafIcon: TreeSelectSwitcherIcon; };
  /** @defaultValue false */
  treeIcon?: TreeTitleContent<TreeEventNode<TreeSelectNode>>;
  switcherIcon?: TreeSelectSwitcherIcon;
  /** For a known node, onChange and omitted records use a snippet with that node as the label. */
  treeTitleRender?: TreeTitleRender<Data>;
  /** @defaultValue 256 */
  listHeight?: number;
  /** Estimation of line height. The default is controlHeightSM + paddingXXS. */
  listItemHeight?: number;
  /** Additional indentation when scrolling to the active node. @defaultValue 0 */
  listItemScrollOffset?: number;
  /** The pinned rc-tree-select does not forward this inherited prop to Tree, so it has no effect. */
  showScrollBar?: boolean | 'optional';
  /** undefined inherits ConfigProvider.virtual. @defaultValue true */
  virtual?: boolean;
  /** False leaves the width on the content and disables virtualization. @defaultValue true */
  popupMatchSelectWidth?: boolean | number;
  /** Ant Design 6.6.8 overlaps inherited popupStyle; use styles.popup.root. */
  popupStyle?: string;
  /** Trusty animation uses `${selectPrefix}-dropdown-${animation}` instead of transitionName. */
  animation?: string;
  /** Undefined chooses `${rootPrefix}-slide-up`; an empty string disables the named motion. */
  transitionName?: string;
  placement?: 'bottomLeft' | 'bottomRight' | 'topLeft' | 'topRight';
  /** Shallow override selected placement; offset/overflow are replaced entirely. */
  popupAlign?: TreeSelectPopupAlign;
  /** Completely replaces the four original placements, including the apparently empty map. */
  builtinPlacements?: Readonly<Record<string, TreeSelectPopupAlign>>;
  onPopupScroll?: HTMLAttributes<HTMLDivElement>['onscroll'];
  /** Local getter receives root Select; undefined inherits ConfigProvider. */
  getPopupContainer?: (trigger: HTMLElement) => HTMLElement | ShadowRoot;
  classNames?: TreeSelectSemanticValue<TreeSelectClassNames, ValueType, Data, RootElement, EditorElement>;
  styles?: TreeSelectSemanticValue<TreeSelectStyles, ValueType, Data, RootElement, EditorElement>;
  rootClassName?: string;
  size?: ComponentSize;
  status?: FormValidateStatus;
  /** @defaultValue 'outlined' */
  /** Priority: variant, Form, treeSelect config, global variant, */
  variant?: Variant;
  /** Current Root; removing the custom slot returns the standard div. */
  nativeElement?: NoInfer<RootElement> | HTMLDivElement;
  /** Current editor; withdrawing the custom slot returns the standard input. */
  inputElement?: NoInfer<EditorElement> | HTMLInputElement;
}
