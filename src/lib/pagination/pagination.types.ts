import type { Snippet } from 'svelte';
import type { ComponentSize, PaginationLocale, RenderEmptyContent, SelectOption } from '../types';
import type { SelectProps } from '../select/select.types';
import type { CSSStyle } from '../style/inline-style.types';

export type PaginationItemType = 'page' | 'prev' | 'next' | 'jump-prev' | 'jump-next';
export type PaginationContent = Exclude<RenderEmptyContent, undefined>;

type PaginationRenderer<Args extends unknown[]> = Snippet<Args>
  | { render(...args: Args): RenderEmptyContent; };

export interface PaginationItemInfo {
  disabled: boolean;
  active: boolean;
  label: string;
  title?: string;
  /** Link to native control if you do not use originalElement. */
  onClick: (event: MouseEvent) => void;
}

export interface PaginationSizeChangerInfo {
  value: number;
  disabled: boolean;
  class: string;
  prefixCls: string;
  options: readonly SelectOption<number>[];
  onChange: (value: number) => void;
}

/** Selectors accept numeric strings and records with custom field names. */
export type PaginationSizeChangerOption = SelectOption<number | string>
  | (Partial<SelectOption<number | string>> & Record<string, unknown>);

type PaginationSizeCallbacks = Pick<
  SelectProps<number, undefined, PaginationSizeChangerOption>,
  'onValueChange' | 'onSelect' | 'onDeselect'
>;

/** The built-in Select can use labeled values while the pager reports numeric sizes. */
export interface PaginationSizeChangerProps extends Omit<
  Partial<SelectProps<number, undefined, PaginationSizeChangerOption, boolean>>,
  keyof PaginationSizeCallbacks | 'onChange'
>, PaginationSizeCallbacks {
  onChange?: (value: number, option: PaginationSizeChangerOption | undefined) => void;
}

export interface PaginationSlots<Value = string> {
  root?: Value;
  item?: Value;
}

export type PaginationSemantic<Value = string> = PaginationSlots<Value>
  | ((info: { props: PaginationProps; }) => PaginationSlots<Value> | undefined);

/** General Pagination settings; local props take precedence. */
export interface PaginationComponentConfig {
  class?: string;
  style?: CSSStyle;
  classNames?: PaginationSemantic;
  styles?: PaginationSemantic<CSSStyle>;
  showSizeChanger?: boolean | PaginationSizeChangerProps;
  /** @defaultValue 50 */
  totalBoundaryShowSizeChanger?: number;
}

/** Pagination preserves bind:current/pageSize and the normalization of the numbers of the former API. */
export interface PaginationProps {
  /** @defaultValue 0 */
  total?: number;
  /** Maintenances bind:current. */
  current?: number;
  /** It's read once. @defaultValue 1 */
  defaultCurrent?: number;
  /** Maintenances bind:pageSize. */
  pageSize?: number;
  /** It's read once. @defaultValue 10 */
  defaultPageSize?: number;
  pageSizeOptions?: readonly (number | string)[];
  showSizeChanger?: boolean | PaginationSizeChangerProps;
  /** Threshold automatic size changer. @defaultValue 50 */
  totalBoundaryShowSizeChanger?: number;
  /** @defaultValue false */
  hideOnSinglePage?: boolean;
  showTotal?: PaginationRenderer<[total: number, range: [number, number]]>;
  /** By default buffer 2; true sets buffer 1 and jump to 3. @defaultValue false */
  showLessItems?: boolean;
  /** @defaultValue true */
  showPrevNextJumpers?: boolean;
  /** Input accepts digits; goButton=true adds a standard button. @defaultValue false */
  showQuickJumper?: boolean | { goButton?: PaginationContent; };
  /** @defaultValue true */
  showTitle?: boolean;
  /** Objection includes simple mode; readOnly hides editing. @defaultValue false */
  simple?: boolean | { readOnly?: boolean; };
  align?: 'start' | 'center' | 'end';
  /** XS includes a mini without an obvious size; CSS 6.6.8 changes the height only at size=small. */
  responsive?: boolean;
  disabled?: boolean;
  size?: ComponentSize;
  /** Snake_case aliases; locale.page – suffix, config.locale.pagination.page – former label. */
  locale?: Partial<PaginationLocale>;
  onChange?: (page: number, pageSize: number) => void;
  onShowSizeChange?: (current: number, pageSize: number) => void;
  /** OriginalElement – finished native button; info replaces cloneElement/LI click. */
  itemRender?: PaginationRenderer<[
    page: number, type: PaginationItemType, originalElement: Snippet, info: PaginationItemInfo
  ]>;
  prevIcon?: PaginationContent;
  nextIcon?: PaginationContent;
  jumpPrevIcon?: PaginationContent;
  jumpNextIcon?: PaginationContent;
  components?: { sizeChanger?: PaginationRenderer<[PaginationSizeChangerInfo]>; };
  classNames?: PaginationSemantic;
  styles?: PaginationSemantic<CSSStyle>;
  rootClassName?: string;
  /** Pagination parts local prefix; empty string inherits ConfigProvider. */
  prefixCls?: string;
  /** Prefix for a custom size changer. The built-in Select retains its own classes. */
  selectPrefixCls?: string;
  id?: string;
  role?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  /** The former class applies to ul; semantic root corresponds to native nav. */
  class?: string;
  style?: CSSStyle;
  [attribute: `data-${string}`]: unknown;
  [attribute: `aria-${string}`]: unknown;
}
