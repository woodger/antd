import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type { CSSStyle } from '../style/inline-style.types';
import type { RenderEmptyContent } from '../types';

export type ListyKey = string | number | bigint;
export type ScrollAlign = 'top' | 'bottom' | 'auto';
export type ListyScrollAlign = ScrollAlign;
export type ListySemanticName = 'root' | 'item' | 'groupHeader';
type ListySlots<Value> = Partial<Record<ListySemanticName, Value>>;
export type ListyClassNames = ListySlots<string>;
/** A slot accepts CSS text or an object with optional property clears. */
export type ListyStyles = ListySlots<CSSStyle>;

/** RAW props prior to defaults and ConfigProvider; generic callbacks remain unknown. */
export interface ListySemanticProps {
  items?: readonly unknown[];
  sticky?: boolean;
  height?: number;
  virtual?: boolean;
  prefixCls?: string;
  class?: string;
  rootClassName?: string;
  style?: CSSStyle;
  [name: string]: unknown;
}

export type ListySemantic<Value = string> = ListySlots<Value> | ((info: {
  props: ListySemanticProps;
}) => ListySlots<Value>);

/** Computes row content from the original record and index in items. */
export interface ListyItemRenderer<T> {
  render: (item: T, index: number) => RenderEmptyContent;
}

/** Computes a heading from the group key and all of its original records. */
export interface ListyGroupTitleRenderer<T, K extends ListyKey = ListyKey> {
  render: (groupKey: K, items: T[]) => RenderEmptyContent;
}

/** Groups all items in order of each key's first appearance. */
export interface ListyGroup<T, K extends ListyKey = ListyKey> {
  key: (item: T) => K;
  /** Receives the original key and all items in the group. */
  title: Snippet<[groupKey: K, items: T[]]> | ListyGroupTitleRenderer<T, K>;
}

/** Align by default auto; group target - section in raw mode, header row in virtual mode. */
export type ListyScrollToConfig = number | null | {
  key: ListyKey;
  align?: ListyScrollAlign;
  offset?: number;
} | {
  groupKey: ListyKey;
  align?: ListyScrollAlign;
  offset?: number;
} | {
  top?: number;
  left?: number;
};

/** Available via bind:ref after mount; when unmount binding is cleaned. */
export interface ListyRef {
  /** No argument: no-op in raw mode, show scrollbar in virtual mode. */
  scrollTo: (config?: ListyScrollToConfig) => void;
}

/** Listy settings; local class/styles complement and overlap inherited. */
export interface ListyConfig {
  class?: string;
  style?: CSSStyle;
  classNames?: ListySemantic;
  styles?: ListySemantic<CSSStyle>;
}

/** List of Ant Design with grouping, sticky headers and measured virtual lines. */
export interface ListyProps<T = unknown, K extends ListyKey = ListyKey> {
  items?: readonly T[];
  /** Required stable key; fallback on index is missing. */
  rowKey: keyof T | ((item: T) => ListyKey);
  /** Renders a row using its index in the original items array. */
  itemRender: Snippet<[item: T, index: number]> | ListyItemRenderer<T>;
  group?: ListyGroup<T, K>;
  /** @defaultValue false */
  sticky?: boolean;
  height?: number;
  /** local ?? ConfigProvider.virtual ?? false. Virtualization also requires a nonzero height. */
  virtual?: boolean;
  /** Native scroll event: currentTarget – root in raw mode, holder in virtual mode. */
  onScroll?: HTMLAttributes<HTMLDivElement>['onscroll'];
  onscroll?: HTMLAttributes<HTMLDivElement>['onscroll'];
  classNames?: ListySemantic;
  styles?: ListySemantic<CSSStyle>;
  /** Local CSS prefix; empty/undefined inherited ConfigProvider. */
  prefixCls?: string;
  class?: string;
  rootClassName?: string;
  style?: CSSStyle;
  /** Maintains bind:ref; the object contains only scrollTo. */
  ref?: ListyRef;
  /** Root div; supports bind:nativeElement and is cleaned at unmount. */
  nativeElement?: HTMLDivElement;
  id?: string;
  role?: HTMLAttributes<HTMLDivElement>['role'];
  tabindex?: number;
  [attribute: `aria-${string}`]: unknown;
  [attribute: `data-${string}`]: unknown;
}

export interface ListyViewProps<T, K extends ListyKey> {
  items: readonly T[];
  rowKey: ListyProps<T, K>['rowKey'];
  itemRender: ListyProps<T, K>['itemRender'];
  group?: ListyGroup<T, K>;
  sticky?: boolean;
  height?: number;
  itemHeight: number;
  prefixCls: string;
  direction: 'ltr' | 'rtl';
  classNames: ListyClassNames;
  styles: ListyStyles;
  onScroll?: ListyProps<T, K>['onScroll'];
  ref?: ListyRef;
  nativeElement?: HTMLDivElement;
  attributes: Record<string, unknown>;
}
