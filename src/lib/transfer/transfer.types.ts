import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type { InputChangeEvent } from '../input/input.types';
import type { CSSStyle } from '../style/inline-style.types';
import type { RenderEmptyContent } from '../types';

export type TransferKey = string | number | bigint;
export type TransferDirection = 'left' | 'right';
export type TransferStatus = 'warning' | 'error' | '' | 'success' | 'validating';
export type TransferContent<Args extends unknown[] = []> =
  string | number | boolean | null | undefined | Snippet<Args>;

export interface TransferItem {
  key?: TransferKey;
  title?: string;
  description?: string;
  disabled?: boolean;
}

/** Callback preserves text/metadata; ReactElement is replaced by the returned snippet. */
export type TransferRenderResult<RecordType extends object> = TransferContent<[RecordType]>
  | { label: TransferContent<[RecordType]>; value: string; };

export interface TransferRenderedItem<RecordType extends object> {
  item: RecordType;
  renderedEl: TransferContent<[RecordType]>;
  renderedText: string;
}

export type TransferSectionSlots<Value> = Partial<Record<
  'section' | 'header' | 'title' | 'body' | 'list' | 'item' | 'itemIcon' | 'itemContent' | 'footer',
  Value
>>;

export type TransferSlots<Value> = TransferSectionSlots<Value> & {
  root?: Value;
  actions?: Value;
  source?: TransferSectionSlots<Value>;
  target?: TransferSectionSlots<Value>;
};

export interface TransferSemantic {
  props: {
    disabled: boolean;
    dataSource?: readonly object[];
    targetKeys?: readonly TransferKey[];
    selectedKeys?: readonly TransferKey[];
    oneWay?: boolean;
    status?: TransferStatus;
    [property: string]: unknown;
  };
}

export type TransferSemanticValue<Value> = TransferSlots<Value>
  | ((info: TransferSemantic) => TransferSlots<Value> | undefined);

/** Settings are inherited entirely; local semantic slots overlaps context. */
export interface TransferConfig {
  class?: string;
  style?: CSSStyle;
  classNames?: TransferSemanticValue<string>;
  styles?: TransferSemanticValue<CSSStyle>;
  selectionsIcon?: TransferContent;
}

export interface TransferLocale {
  titles?: readonly RenderEmptyContent[];
  notFoundContent?: RenderEmptyContent;
  searchPlaceholder?: string;
  itemUnit?: string;
  itemsUnit?: string;
  remove?: string;
  selectAll?: string;
  deselectAll?: string;
  selectCurrent?: string;
  selectInvert?: string;
  removeAll?: string;
  removeCurrent?: string;
}

export interface TransferSearchOption {
  placeholder?: string;
  /** Read once when creating a list; the search at the lists is independent. */
  defaultValue?: string;
}

/** The search field used by each Transfer list. */
export interface TransferSearchProps {
  /** Class of the outer Input element. */
  prefixCls?: string;
  placeholder?: string;
  value?: string;
  disabled?: boolean;
  'aria-label'?: string;
  onChange?: (event: InputChangeEvent) => void;
  handleClear?: () => void;
}

export type TransferPagination = boolean | {
  /** @defaultValue 10 */
  pageSize?: number;
  /** @defaultValue true */
  simple?: boolean;
  /** @defaultValue false */
  showSizeChanger?: boolean;
  /** @defaultValue false */
  showLessItems?: boolean;
};

export interface TransferActionInfo {
  disabled: boolean;
  direction: TransferDirection;
  /** Arrow that respects RTL. */
  icon: Snippet;
  /** Tie to onclick your own native control. */
  onClick: (event: MouseEvent) => void;
}

/** Arrays label the built-in action, while a direct snippet owns the control. */
export type TransferAction = TransferContent<[TransferActionInfo]>
  | readonly RenderEmptyContent[]
  | {
    children: Snippet<[TransferActionInfo]>;
    disabled?: boolean;
    onClick?: (event: MouseEvent) => void;
  };

/** Actions between lists. The active flags enable moves in their respective directions. */
export interface TransferOperationProps {
  class?: string;
  style?: CSSStyle;
  actions: readonly TransferAction[];
  moveToLeft?: (event: MouseEvent) => void;
  moveToRight?: (event: MouseEvent) => void;
  leftActive?: boolean;
  rightActive?: boolean;
  disabled?: boolean;
  direction?: 'ltr' | 'rtl';
  oneWay?: boolean;
}

export type TransferSelectAllLabel = Exclude<RenderEmptyContent, Snippet>
  | ((info: { selectedCount: number; totalCount: number; }) => RenderEmptyContent);

/** A snippet owns the list body. A falsy producer result uses the default body. */
export type TransferListRenderer<RecordType extends object = TransferItem> =
  Snippet<[TransferListBodyProps<RecordType>]>
  | { render: (props: TransferListBodyProps<RecordType>) => RenderEmptyContent; };

/** A snippet owns the footer. A falsy producer result omits it. */
export type TransferFooterRenderer<RecordType extends object = TransferItem> =
  Snippet<[TransferListProps<RecordType>, { direction: TransferDirection; }]>
  | {
    render: (
      props: TransferListProps<RecordType>,
      info: { direction: TransferDirection; }
    ) => RenderEmptyContent;
  };

/** Props passed to the custom body. direction is physical and flips in RTL. */
export interface TransferListBodyProps<RecordType extends object = TransferItem>
  extends TransferLocale {
  prefixCls: string;
  direction: TransferDirection;
  disabled: boolean;
  dataSource: readonly RecordType[];
  filteredItems: RecordType[];
  filteredRenderItems: TransferRenderedItem<RecordType>[];
  selectedKeys: readonly TransferKey[];
  classNames: TransferSectionSlots<string>;
  styles: TransferSectionSlots<string>;
  style?: string;
  titleText: RenderEmptyContent;
  showSearch?: boolean | TransferSearchOption;
  showSelectAll?: boolean;
  showRemove?: boolean;
  pagination?: TransferPagination;
  selectAllLabel?: TransferSelectAllLabel;
  selectionsIcon?: TransferContent;
  render?: (item: RecordType) => TransferRenderResult<RecordType>;
  renderList?: TransferListRenderer<RecordType>;
  footer?: TransferFooterRenderer<RecordType>;
  filterOption?: TransferProps<RecordType>['filterOption'];
  onItemSelect: (
    key: TransferKey,
    selected: boolean,
    event?: MouseEvent,
    filteredItems?: RecordType[]
  ) => void;
  onItemSelectAll: (keys: readonly TransferKey[], selected: boolean | 'replace') => void;
  onItemRemove?: (keys: readonly TransferKey[]) => void;
  onScroll: (event: Event) => void;
}

export interface TransferListProps<RecordType extends object = TransferItem>
  extends Omit<TransferListBodyProps<RecordType>,
  'filteredItems' | 'filteredRenderItems' | 'selectedKeys'> {
  checkedKeys: readonly TransferKey[];
  handleFilter: (event: Event & { currentTarget: HTMLInputElement; }) => void;
  handleClear: () => void;
}

/** The section keeps authored styles until it resolves DOM and snippet values. */
export type TransferSectionInput<RecordType extends object> =
  Omit<TransferListProps<RecordType>, 'style' | 'styles'> & {
    style?: CSSStyle;
    styles: TransferSectionSlots<CSSStyle>;
  };

/** Standalone list props. Footer and body renderers receive the resolved disabled state. */
export interface TransferListComponentProps<
  RecordType extends { key: TransferKey; } = TransferItem & { key: TransferKey; }
> extends Omit<TransferSectionInput<RecordType>, 'disabled'> {
  disabled?: boolean;
}

/** Two lists; targetKeys is always set by the owner, selectedKeys can be left local. */
export interface TransferProps<RecordType extends object = TransferItem> extends Omit<
  HTMLAttributes<HTMLDivElement>, 'children' | 'onchange' | 'onscroll' | 'class' | 'style'
> {
  dataSource?: readonly RecordType[];
  /** Controlled value. The component offers changes only through onChange. */
  targetKeys?: readonly TransferKey[];
  /** undefined releases local allocation; defaultSelectedKeys is missing upstream. */
  selectedKeys?: readonly TransferKey[];
  rowKey?: (record: RecordType) => TransferKey;
  render?: (record: RecordType) => TransferRenderResult<RecordType>;
  onChange?: (
    targetKeys: TransferKey[],
    direction: TransferDirection,
    moveKeys: TransferKey[]
  ) => void;
  onSelectChange?: (sourceSelectedKeys: TransferKey[], targetSelectedKeys: TransferKey[]) => void;
  onSearch?: (direction: TransferDirection, value: string) => void;
  onScroll?: (direction: TransferDirection, event: Event) => void;
  filterOption?: (value: string, record: RecordType, direction: TransferDirection) => boolean;
  /** @defaultValue false */
  showSearch?: boolean | TransferSearchOption;
  /** @defaultValue true */
  showSelectAll?: boolean;
  titles?: readonly RenderEmptyContent[];
  selectAllLabels?: readonly TransferSelectAllLabel[];
  locale?: TransferLocale;
  actions?: readonly TransferAction[];
  /** @defaultValue false */
  oneWay?: boolean;
  /** It doesn't work with children, as in Ant Design. @defaultValue false */
  pagination?: TransferPagination;
  children?: TransferListRenderer<RecordType>;
  footer?: TransferFooterRenderer<RecordType>;
  disabled?: boolean;
  /** Empty string inherits FormItem; success/validating is saved as source classes. */
  status?: TransferStatus;
  selectionsIcon?: TransferContent;
  classNames?: TransferSemanticValue<string>;
  styles?: TransferSemanticValue<CSSStyle>;
  style?: CSSStyle;
  /** Local namespace Transfer; an empty line inherits ConfigProvider. */
  prefixCls?: string;
  rootClassName?: string;
  class?: string;
  /** Native root instead of React ref.nativeElement. Maintained bind:nativeElement. */
  nativeElement?: HTMLDivElement;
}
