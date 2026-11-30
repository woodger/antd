import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type { ComponentSize } from '../types';
import type { GridResponsive } from '../grid/grid.types';
import type { CSSStyle } from '../style/inline-style.types';

export type DescriptionsContent = string | number | boolean | null | Snippet;
export type DescriptionsCellSlots<Value = string> = Partial<Record<'label' | 'content', Value>>;
export type DescriptionsSlots<Value = string> = Partial<
  Record<'root' | 'header' | 'title' | 'extra' | 'label' | 'content', Value>
>;
/** The callback receives resolved column, items, and size along with the existing native defaults for other props. */
export type DescriptionsSemantic<Value = string> = DescriptionsSlots<Value>
  | ((info: { props: DescriptionsProps; }) => DescriptionsSlots<Value>);
/** Shared Descriptions styling. An explicit nested record replaces the whole parent record. */
export interface DescriptionsConfig {
  class?: string;
  style?: CSSStyle;
  classNames?: DescriptionsSemantic;
  styles?: DescriptionsSemantic<CSSStyle>;
}
export interface DescriptionsItem {
  key?: string | number;
  label?: DescriptionsContent;
  children?: DescriptionsContent;
  span?: number | 'filled' | GridResponsive<number>;
  class?: string;
  style?: CSSStyle;
  classNames?: DescriptionsCellSlots;
  styles?: DescriptionsCellSlots<CSSStyle>;
}
/** Description table with responsive columns, spans, and semantic cell styles. */
export interface DescriptionsProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'title' | 'class' | 'style'
> {
  items?: readonly DescriptionsItem[];
  title?: DescriptionsContent;
  extra?: DescriptionsContent;
  column?: number | GridResponsive<number>;
  /** @defaultValue 'horizontal' */
  layout?: 'horizontal' | 'vertical';
  /** @defaultValue false */
  bordered?: boolean;
  /** @defaultValue true */
  colon?: boolean;
  size?: ComponentSize;
  /** A nonempty local prefix takes precedence. Otherwise uses ConfigProvider.prefixCls. */
  prefixCls?: string;
  classNames?: DescriptionsSemantic;
  /** Root: context semantic → context style → local semantic → local style. */
  styles?: DescriptionsSemantic<CSSStyle>;
  class?: string;
  rootClassName?: string;
  style?: CSSStyle;
  /** The native ref is available after mount and cleared on unmount. */
  nativeElement?: HTMLDivElement;
}
