import type { Snippet } from 'svelte';
import type { HTMLAttributes, SvelteHTMLElements } from 'svelte/elements';
import type { CSSStyle } from '../style/inline-style.types';
import type { CollapseItemEvents } from './collapse-events.engine';
export type { CollapseItemEvents } from './collapse-events.engine';
import type { ComponentSize } from '../types';

export type CollapseTrigger = 'header' | 'icon' | 'disabled';
export type CollapseActiveKey = string | number | readonly (string | number)[];
export type CollapseContent = string | number | boolean | null | Snippet
  | readonly (CollapseContent | undefined)[];
export interface CollapseItemSemanticSlots<Value = string> {
  header?: Value;
  title?: Value;
  body?: Value;
  icon?: Value;
}
export interface CollapseSemanticSlots<Value = string> extends CollapseItemSemanticSlots<Value> {
  root?: Value;
}
export interface CollapseSemanticInfo {
  props: CollapseProps & {
    size: ComponentSize;
    bordered: boolean;
    expandIconPlacement: 'start' | 'end';
  };
}
export type CollapseSemantic<Value = string> = CollapseSemanticSlots<Value>
  | ((info: CollapseSemanticInfo) => CollapseSemanticSlots<Value> | undefined);

/** Readonly item. The key defaults to the string index, and onChange always receives strings. */
export interface CollapseItem extends Omit<
  HTMLAttributes<HTMLDivElement>, 'children' | 'class' | 'style'
>, CollapseItemEvents {
  key?: string | number;
  /** Passive content of the native button. Put interactive controls in extra or children. */
  label?: CollapseContent;
  children?: CollapseContent;
  extra?: CollapseContent;
  collapsible?: CollapseTrigger;
  showArrow?: boolean;
  forceRender?: boolean;
  /** Overrides the root setting. Removes content after the leave animation unless forced. */
  destroyOnHidden?: boolean;
  id?: string;
  /** Additional class on the outer header wrapper, matching rc-collapse. */
  headerClass?: string;
  /** The callback ref receives a node after mount and null on ref replacement or unmount. SSR does not invoke it. */
  ref?: (node: HTMLDivElement | null) => void;
  class?: string;
  style?: CSSStyle;
  /** Item slots extend shared classes and override shared styles. */
  classNames?: CollapseItemSemanticSlots;
  styles?: CollapseItemSemanticSlots<CSSStyle>;
  /** Invoked after updating the binding and calling the shared onChange. Disabled items do not invoke it. */
  onItemClick?: (key: string) => void;
  [attribute: `aria-${string}`]: unknown;
  [attribute: `data-${string}`]: unknown;
}
/** Данные панели для expandIcon. Пользовательский значок управляет своим поворотом. */
export interface CollapseExpandIconInfo extends Omit<
  CollapseItem, 'key' | 'label' | 'ref' | 'style' | 'styles'
> {
  /** CSS text for the panel wrapper. */
  style?: string;
  /** Resolved slot styles as CSS text. */
  styles?: CollapseItemSemanticSlots;
  panelKey: string;
  header?: CollapseContent;
  isActive: boolean;
  accordion?: boolean;
  collapsible?: CollapseTrigger;
  showArrow?: boolean;
  prefixCls: string;
  /** Toggles an enabled panel, then calls onChange and item.onItemClick. */
  onItemClick: (key: string) => void;
}

type CollapseExpandIconTag = 'b' | 'bdi' | 'button' | 'code' | 'em' | 'i' | 'img'
  | 'mark' | 'small' | 'span' | 'strong' | 'svg';

/** Корень значка получает CSS-класс стрелки. button становится переключателем панели. */
export type CollapseExpandIconElement = {
  [Tag in CollapseExpandIconTag]: {
    tag: Tag;
    children?: Tag extends 'img' ? never : CollapseContent;
    attributes?: Omit<SvelteHTMLElements[Tag], 'children' | 'style'> & { style?: CSSStyle; };
  };
}[CollapseExpandIconTag];

/** Значение вычисляется для каждой панели, включая панели со скрытой стрелкой. */
export interface CollapseExpandIconRenderer {
  render: (info: CollapseExpandIconInfo) => CollapseContent | CollapseExpandIconElement | undefined;
}

export type CollapseExpandIcon = Snippet<[CollapseExpandIconInfo]> | CollapseExpandIconRenderer;

/** Inherited styling and arrow. An explicit record replaces the parent record. */
export interface CollapseConfig extends Pick<
  CollapseProps, 'class' | 'style' | 'expandIcon' | 'classNames' | 'styles'
> {}

/** Independent collapsible panels or an accordion controlled through activeKey. */
export interface CollapseProps {
  items?: readonly CollapseItem[];
  /** Controlled keys. Supports bind:activeKey. Numeric keys compare as strings. */
  activeKey?: CollapseActiveKey | undefined;
  /** Initial local value. Later prop changes do not reinitialize state. */
  defaultActiveKey?: CollapseActiveKey;
  onChange?: (activeKey: string[]) => void;
  /** @defaultValue false */
  accordion?: boolean;
  /** @defaultValue 'header' */
  collapsible?: CollapseTrigger;
  /** @defaultValue 'start' */
  expandIconPlacement?: 'start' | 'end';
  /** Локальный рендер переопределяет ConfigProvider.collapse.expandIcon. */
  expandIcon?: CollapseExpandIcon;
  size?: ComponentSize;
  /** @defaultValue true */
  bordered?: boolean;
  /** @defaultValue false */
  ghost?: boolean;
  /** Removes hidden content after the leave animation unless the item sets forceRender. */
  destroyOnHidden?: boolean;
  /** @defaultValue 3 */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  class?: string;
  style?: CSSStyle;
  /** Local CSS prefix. Omission and an empty string inherit ConfigProvider. */
  prefixCls?: string;
  rootClassName?: string;
  /** The header slot targets the native button and the body slot targets its panel content. */
  classNames?: CollapseSemantic;
  styles?: CollapseSemantic<CSSStyle>;
  /** bind:nativeElement and bind:ref receive an HTMLDivElement after mount and undefined on unmount. */
  nativeElement?: HTMLDivElement;
  ref?: HTMLDivElement;
  [attribute: `aria-${string}`]: unknown;
  [attribute: `data-${string}`]: unknown;
}
