import type { Snippet } from 'svelte';
import type { CSSStyle } from '../style/inline-style.types';

export type EmptyContent = string | number | boolean | null | Snippet;
/** default/simple – previous aliases of built-in images; other lines – URL. */
export type EmptyImage = EmptyContent;
export type EmptyDescription = EmptyContent;
export interface EmptySemanticSlots<Value = string> {
  root?: Value;
  image?: Value;
  description?: Value;
  footer?: Value;
}
export interface EmptySemanticInfo {
  props: EmptyProps;
}
export type EmptySemantic<Value = string> = EmptySemanticSlots<Value>
  | ((info: EmptySemanticInfo) => EmptySemanticSlots<Value> | undefined);
export interface EmptyRef {
  readonly nativeElement: HTMLDivElement;
}
export type EmptyConfig = Pick<EmptyProps, 'image' | 'class' | 'style' | 'classNames' | 'styles'>;

/** Empty state with illustration, description and additional action. */
export interface EmptyProps {
  /** @defaultValue 'default' */
  image?: EmptyImage;
  description?: EmptyDescription;
  children?: EmptyContent;
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  class?: string;
  style?: CSSStyle;
  /** Local CSS prefix. Omission and an empty string inherit ConfigProvider. */
  prefixCls?: string;
  rootClassName?: string;
  classNames?: EmptySemantic;
  styles?: EmptySemantic<CSSStyle>;
  /** Assigned after mount and cleaned at unmount. */
  nativeElement?: HTMLDivElement;
  ref?: EmptyRef;
}
