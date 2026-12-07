import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type { GridBreakpoint } from '../grid/grid.types';
import type { RenderEmptyContent } from '../types';
import type { CSSStyle } from '../style/inline-style.types';

/** Native Layout section with additional HTML attributes. */
export interface LayoutSectionProps extends Omit<
  HTMLAttributes<HTMLElement>,
  'children' | 'class' | 'style'
> {
  /** Local CSS prefix; the empty string uses prefix of the nearest ConfigProvider. */
  prefixCls?: string;
  /** Class suffix for Header, Content, and Footer. An own empty or undefined suffix uses the base class. */
  suffixCls?: string | undefined;
  children?: Snippet;
  class?: string;
  rootClassName?: string;
  style?: CSSStyle;
  /** The native ref is available after mount and cleared on unmount. */
  nativeElement?: HTMLElement;
}
/** Layout Container; hasSider allows you to clearly specify the structure at SSR. */
export interface LayoutProps extends LayoutSectionProps {
  hasSider?: boolean;
}
/** The total class/style applies only to Layout containers, without its sections and Sider. */
export type LayoutConfig = Pick<LayoutProps, 'class' | 'style'>;

export type LayoutCollapseType = 'clickTrigger' | 'responsive';
export type LayoutSiderSemanticSlots<Value = string> = Partial<Record<'root' | 'body', Value>>;
/** Side section Layout with collapse, chopping breakpoint and trigger. */
export interface LayoutSiderProps extends Omit<LayoutSectionProps, 'suffixCls'> {
  /** Maintenances bind:collapsed. */
  collapsed?: boolean;
  /** @defaultValue false */
  defaultCollapsed?: boolean;
  /** @defaultValue false */
  collapsible?: boolean;
  /** @defaultValue false */
  reverseArrow?: boolean;
  /** @defaultValue 200 */
  width?: number | string;
  /** @defaultValue 80 */
  collapsedWidth?: number | string;
  breakpoint?: GridBreakpoint;
  /** @defaultValue 'dark' */
  theme?: 'light' | 'dark';
  /** Passive button content. `null` hides the trigger. */
  trigger?: RenderEmptyContent;
  zeroWidthTriggerStyle?: CSSStyle;
  expandLabel?: string;
  collapseLabel?: string;
  onCollapse?: (collapsed: boolean, type: LayoutCollapseType) => void;
  onBreakpoint?: (broken: boolean) => void;
  classNames?:
  LayoutSiderSemanticSlots
  | ((info: { props: LayoutSiderProps; }) => LayoutSiderSemanticSlots);
  styles?:
  LayoutSiderSemanticSlots<CSSStyle>
  | ((info: { props: LayoutSiderProps; }) => LayoutSiderSemanticSlots<CSSStyle>);
}
