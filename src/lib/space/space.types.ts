import type { HTMLAttributes } from 'svelte/elements';
import type { CSSStyle } from '../style/inline-style.types';
import type { ComponentSize, RenderEmptyContent } from '../types';

export type SpaceOrientation = 'horizontal' | 'vertical';
export type SpaceSize = ComponentSize | 'medium' | number;
export type SpaceContent = RenderEmptyContent;
export interface SpaceItem {
  key: string | number;
  /** Content of one keyed position, including structured content. */
  children?: SpaceContent;
}
type SpaceEntry = SpaceContent | SpaceItem | readonly SpaceEntry[];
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
/** Spacing and separators between authored or keyed items. */
export interface SpaceProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'class' | 'style'
> {
  /** Local CSS prefix. Empty and undefined values inherit ConfigProvider.prefixCls. */
  prefixCls?: string;
  items?: readonly SpaceEntry[];
  children?: SpaceContent;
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
