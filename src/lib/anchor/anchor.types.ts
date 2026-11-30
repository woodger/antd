import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type { AffixProps } from '../affix/affix.types';
import type { CSSStyle } from '../style/inline-style.types';
export type AnchorContainer = HTMLElement | Window;
export type AnchorContent = string | number | boolean | null | undefined | Snippet;
export type AnchorDirection = 'vertical' | 'horizontal';
export type AnchorSlots<Value = string> = Partial<
  Record<'root' | 'item' | 'itemTitle' | 'indicator', Value>
>;
/** Semantic callbacks receive current Props with resolved direction. */
export type AnchorSemantic<Value = string> = AnchorSlots<Value>
  | ((info: { props: AnchorProps; }) => AnchorSlots<Value>);
/** Shared Anchor styles. An explicit nested record replaces the parent's record in full. */
export interface AnchorConfig {
  class?: string;
  style?: CSSStyle;
  classNames?: AnchorSemantic;
  styles?: AnchorSemantic<CSSStyle>;
}
export interface AnchorItem {
  /** undefined inherits the Anchor prefix. An explicit empty string uses the provider's shared prefix. */
  prefixCls?: string;
  key: string | number;
  href: string;
  title?: AnchorContent;
  target?: string;
  class?: string;
  replace?: boolean;
  targetOffset?: number;
  children?: readonly AnchorItem[];
}
/** Section navigation with scroll tracking, nested items, and Affix. */
export interface AnchorProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'class' | 'style' | 'onchange' | 'onclick'
> {
  /** Local CSS prefix. Empty and undefined values inherit ConfigProvider.prefixCls. */
  prefixCls?: string;
  items?: readonly AnchorItem[];
  offsetTop?: number;
  bounds?: number;
  /** @defaultValue true */
  affix?: boolean | Omit<AffixProps, 'offsetTop' | 'target' | 'children'>;
  /** @defaultValue false */
  showInkInFixed?: boolean;
  getContainer?: () => AnchorContainer;
  getCurrentAnchor?: (activeLink: string) => string;
  onClick?: (event: MouseEvent, link: { title?: AnchorContent; href: string; }) => void;
  onChange?: (activeLink: string) => void;
  targetOffset?: number;
  /** @defaultValue 'vertical' */
  direction?: AnchorDirection;
  replace?: boolean;
  classNames?: AnchorSemantic;
  /** Root: context semantic → context style → local semantic → local style. */
  styles?: AnchorSemantic<CSSStyle>;
  class?: string;
  rootClassName?: string;
  style?: CSSStyle;
  /** The native ref is available after mount and cleared on unmount. */
  nativeElement?: HTMLDivElement;
}
