import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type { AriaAttributes, AriaTextAttributes } from '../aria.types';
import type { CSSStyle } from '../style/inline-style.types';
import type { RenderEmptyContent } from '../types';
import type {
  DropdownClickInfo, DropdownMenuEntry, DropdownMenuProps, DropdownProps
} from '../dropdown/dropdown.types';

export type BreadcrumbContent = RenderEmptyContent;
export type BreadcrumbSlots<Value = string> = Partial<Record<'root' | 'item' | 'separator', Value>>;
export type BreadcrumbSemantic<
  Params extends Record<string, unknown> = Record<string, unknown>,
  Value = string
> = BreadcrumbSlots<Value> | ((info: { props: BreadcrumbProps<Params>; }) => BreadcrumbSlots<Value>);

/** Shared defaults with the same semantic callbacks as local Props. */
export interface BreadcrumbConfig<
  Params extends Record<string, unknown> = Record<string, unknown>
> {
  class?: string;
  style?: CSSStyle;
  classNames?: BreadcrumbSemantic<Params>;
  styles?: BreadcrumbSemantic<Params, CSSStyle>;
  separator?: BreadcrumbContent;
  dropdownIcon?: BreadcrumbContent;
}
/** A top-level command. A relative path is resolved against the current breadcrumb link. */
export interface BreadcrumbMenuItem extends Omit<
  Extract<DropdownMenuEntry, { type?: 'item'; }>,
  'key' | 'title' | 'label' | 'onClick'
> {
  key?: string | number;
  title?: BreadcrumbContent;
  label?: BreadcrumbContent;
  path?: string;
  onClick?: (info: DropdownClickInfo) => void;
}

type BreadcrumbSubmenu = Omit<
  Extract<DropdownMenuEntry, { type?: 'submenu'; }>,
  'key' | 'title' | 'onClick'
> & Pick<BreadcrumbMenuItem, 'key' | 'title' | 'onClick'>;

type BreadcrumbGroup = Extract<DropdownMenuEntry, { type: 'group'; }>
  & Pick<BreadcrumbMenuItem, 'title'>;

export type BreadcrumbMenuEntry = BreadcrumbMenuItem | BreadcrumbSubmenu | BreadcrumbGroup
  | Extract<DropdownMenuEntry, { type: 'divider'; }>;

/** Dropdown menu settings and commands relative to a breadcrumb item. */
export interface BreadcrumbMenuProps extends Omit<DropdownMenuProps, 'items' | 'onClick'> {
  items?: readonly BreadcrumbMenuEntry[];
  onClick?: (info: DropdownClickInfo) => void;
}

export interface BreadcrumbItem extends AriaAttributes {
  /** Passed to the link, button or text span created by the default renderer. */
  role?: HTMLAttributes<HTMLElement>['role'];
  key?: string | number;
  href?: string;
  path?: string;
  title?: BreadcrumbContent;
  menu?: BreadcrumbMenuProps;
  dropdownProps?: Partial<Omit<DropdownProps, 'children' | 'menu'>>;
  class?: string;
  /** Accepted by the upstream item type. The item renders its semantic style. */
  style?: CSSStyle;
  onClick?: (event: MouseEvent) => void;
  type?: 'separator';
  separator?: BreadcrumbContent;
  [key: `data-${string}`]: string | undefined;
}

type BreadcrumbItemRenderArgs<Params extends Record<string, unknown>> = [
  item: BreadcrumbItem,
  params: Params,
  items: readonly BreadcrumbItem[],
  paths: readonly string[]
];

/** Produces the item contents with its original route data and cumulative paths. */
export interface BreadcrumbItemRenderer<
  Params extends Record<string, unknown> = Record<string, unknown>
> {
  render(...args: BreadcrumbItemRenderArgs<Params>): BreadcrumbContent;
}

/** Breadcrumb navigation with native links, separators, and item menus. */
export interface BreadcrumbProps<
  Params extends Record<string, unknown> = Record<string, unknown>
> extends AriaTextAttributes, Omit<
  HTMLAttributes<HTMLElement>,
  'children' | 'class' | 'style'
> {
  /** Local CSS prefix. Empty and undefined values inherit ConfigProvider.prefixCls. */
  prefixCls?: string;
  items?: readonly BreadcrumbItem[];
  params?: Params;
  separator?: BreadcrumbContent;
  dropdownIcon?: BreadcrumbContent;
  itemRender?: Snippet<BreadcrumbItemRenderArgs<Params>> | BreadcrumbItemRenderer<Params>;
  classNames?: BreadcrumbSemantic<Params>;
  /** Root: context semantic → context style → local semantic → local style. */
  styles?: BreadcrumbSemantic<Params, CSSStyle>;
  class?: string;
  rootClassName?: string;
  style?: CSSStyle;
  /** The native ref is available after mount and cleared on unmount. */
  nativeElement?: HTMLElement;
}
