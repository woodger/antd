import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type { CSSStyle } from '../style/inline-style.types';
import type { ComponentSize } from '../types';

export type SpaceOrientation = 'horizontal' | 'vertical';
export type SpaceSize = ComponentSize | 'medium' | number;
export type SpaceContent = string | number | boolean | null | undefined | Snippet;
export interface SpaceItem {
  key: string | number;
  children?: SpaceContent;
}
export type SpaceSlots<Value = string> = Partial<Record<'root' | 'item' | 'separator', Value>>;
/** Size/orientation/align allowed; nodes and CSS save native Svelte contracts. */
export interface SpaceSemanticInfo {
  props: SpaceProps;
}
export type SpaceSemantic<Value = string> = SpaceSlots<Value>
  | ((info: SpaceSemanticInfo) => SpaceSlots<Value> | undefined);
/** Inherited Space settings; clear record completely replaces the parent space. */
export interface SpaceConfig {
  /** Used when local size is absent; componentSize is not involved. */
  size?: SpaceSize | readonly [SpaceSize, SpaceSize];
  class?: string;
  /** Between context styles.root and local styles.root/style. */
  style?: CSSStyle;
  classNames?: SpaceSemantic;
  styles?: SpaceSemantic<CSSStyle>;
}
/** Intervals, wrappers and separators between keyed items or one children snippet. */
export interface SpaceProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'class' | 'style'
> {
  /** Local CSS prefix. Empty and undefined values inherit ConfigProvider.prefixCls. */
  prefixCls?: string;
  items?: readonly (SpaceContent | SpaceItem)[];
  children?: Snippet;
  /** Local value → ConfigProvider.space.size → small. */
  size?: SpaceSize | readonly [SpaceSize, SpaceSize];
  orientation?: SpaceOrientation;
  vertical?: boolean;
  align?: 'start' | 'end' | 'center' | 'baseline';
  separator?: SpaceContent;
  wrap?: boolean;
  classNames?: SpaceSemantic;
  styles?: SpaceSemantic<CSSStyle>;
  class?: string;
  rootClassName?: string;
  style?: CSSStyle;
  /** The native ref is available after mount and cleared on unmount. */
  nativeElement?: HTMLDivElement;
}
