import type { HTMLAttributes } from 'svelte/elements';
import type { CSSStyle } from '../style/inline-style.types';
import type { ComponentSize } from '../types';
import type { TabsContent, TabsExtraContent, TabsItem, TabsProps } from '../tabs/tabs.types';

export type CardContent = TabsContent;
/** Card settings. An explicit nested record replaces the parent's record in full. */
export interface CardConfig {
  variant?: CardProps['variant'];
  class?: string;
  style?: CSSStyle;
  classNames?: CardSemantic;
  styles?: CardSemantic<CSSStyle>;
}
/** ConfigProvider.cardMeta settings are independent of Card and follow the same record replacement rule. */
export interface CardMetaConfig {
  class?: string;
  style?: CSSStyle;
  classNames?: CardMetaSemantic;
  styles?: CardMetaSemantic<CSSStyle>;
}
export type CardSlots<Value = string> = Partial<
  Record<'root' | 'header' | 'body' | 'extra' | 'title' | 'actions' | 'cover', Value>
>;
export type CardMetaSlots<Value = string> = Partial<
  Record<'root' | 'section' | 'avatar' | 'title' | 'description', Value>
>;
/** The Card callback receives resolved size and variant and the existing native defaults for other Props. */
export type CardSemantic<Value = string> = CardSlots<Value>
  | ((info: { props: CardProps; }) => CardSlots<Value>);
/** The Meta callback receives current Props. root is the outer CardMeta div. */
export type CardMetaSemantic<Value = string> = CardMetaSlots<Value>
  | ((info: { props: CardMetaProps; }) => CardMetaSlots<Value>);
export interface CardTabItem extends Omit<TabsItem, 'label'> {
  label?: TabsContent;
}
/** Card with title, extra, actions, and tabs. Loading replaces the body content. */
export interface CardProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'title' | 'class' | 'style'
> {
  children?: CardContent;
  /** A nonempty local prefix takes precedence. Otherwise uses ConfigProvider.prefixCls. */
  prefixCls?: string;
  title?: CardContent;
  extra?: CardContent;
  cover?: CardContent;
  actions?: readonly CardContent[];
  /** @defaultValue false */
  loading?: boolean;
  /** @defaultValue false */
  hoverable?: boolean;
  size?: ComponentSize;
  type?: 'inner';
  /** A local variant overrides Form and ConfigProvider. */
  variant?: 'outlined' | 'borderless';
  containGrid?: boolean;
  tabList?: readonly CardTabItem[];
  /** Controlled tab key, taking precedence over tabProps.activeKey. Supports bind:activeTabKey. */
  activeTabKey?: string;
  /** Initial local value. Later prop changes do not reinitialize state. */
  defaultActiveTabKey?: string;
  tabBarExtraContent?: TabsExtraContent;
  tabProps?: Partial<Omit<TabsProps, 'items'>>;
  onTabChange?: (key: string) => void;
  classNames?: CardSemantic;
  /** Root: context semantic → context style → local semantic → local style. */
  styles?: CardSemantic<CSSStyle>;
  class?: string;
  rootClassName?: string;
  style?: CSSStyle;
  /** The native ref is available after mount and cleared on unmount. */
  nativeElement?: HTMLDivElement;
}
/** Card grid cell with configurable hover and native HTML attributes. */
export interface CardGridProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'class' | 'style'
> {
  children?: CardContent;
  /** Base Card prefix. undefined inherits the owning Card's prefix. An empty string uses ConfigProvider. */
  prefixCls?: string;
  /** @defaultValue true */
  hoverable?: boolean;
  class?: string;
  style?: CSSStyle;
  /** The native ref is available after mount and cleared on unmount. */
  nativeElement?: HTMLDivElement;
}
/** Avatar, title, and description section inside Card. */
export interface CardMetaProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'title' | 'class' | 'style'
> {
  avatar?: CardContent;
  /** Base Card prefix. undefined inherits the owning Card's prefix. An empty string uses ConfigProvider. */
  prefixCls?: string;
  title?: CardContent;
  description?: CardContent;
  classNames?: CardMetaSemantic;
  /** Root: context semantic → context style → local semantic → local style. */
  styles?: CardMetaSemantic<CSSStyle>;
  class?: string;
  style?: CSSStyle;
  /** The native ref is available after mount and cleared on unmount. */
  nativeElement?: HTMLDivElement;
}
