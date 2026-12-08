import type { Snippet } from 'svelte';
import type {
  FocusEventHandler, HTMLAttributes, MouseEventHandler, TouchEventHandler
} from 'svelte/elements';
import type { ComponentSize, RenderEmptyContent } from '../types';
import type { TabsAnimatedConfig } from './tabs-motion.types';
import type { TabsRenderTabBar, TabsTabBarRenderer } from './tabs-nav.types';
import type { PopupOffset, PopupSourceAlign } from '../popup/popup-position.engine';
import type { PopupMaskOptions } from '../popup/popup-mask.types';
import type { CSSStyle } from '../style/inline-style.types';

export type TabsType = 'line' | 'card' | 'editable-card';
export type TabsPlacement = 'top' | 'bottom' | 'start' | 'end';
export type TabsPosition = 'top' | 'right' | 'bottom' | 'left';
export type TabsContent = RenderEmptyContent;
export type TabsExtraContent = TabsContent | { left?: TabsContent; right?: TabsContent; };
export type TabsIndicatorSize = number | ((origin: number) => number);

/** Size and logical alignment of the active title indicator. */
export interface TabsIndicator {
  /** Size in px or pure calculation from full width/height title. */
  size?: TabsIndicatorSize;
  /** @defaultValue 'center' */
  align?: 'start' | 'center' | 'end';
}

/** The physical direction of changing native scroll titles. */
export interface TabsScrollInfo {
  direction: 'left' | 'right' | 'top' | 'bottom';
}

export type TabsMoreTrigger = 'hover' | 'click' | 'contextMenu' | 'focus';
export type TabsMorePlacement = 'topLeft' | 'top' | 'topRight'
  | 'bottomLeft' | 'bottom' | 'bottomRight';
export type TabsMoreOffset = PopupOffset;
/** Source AlignType rc-trigger: physical points, numerical/interest offsets and overflow. */
export type TabsMoreAlign = PopupSourceAlign;
export type TabsMorePlacements = Readonly<Record<string, TabsMoreAlign>>;

export interface TabsMoreRenderInfo {
  restTabs: readonly TabsItem[];
  onClose: () => void;
}

/** Hidden tab menu settings; popupRender gets the original listbox as snippet. */
export interface TabsMoreProps extends PopupMaskOptions {
  icon?: TabsContent;
  popupRender?: Snippet<[origin: Snippet, info: TabsMoreRenderInfo]> | {
    render: (origin: Snippet, info: TabsMoreRenderInfo) => TabsContent;
  };
  /** Names the popup shell and its states. Omitted uses the Tabs prefix, own undefined uses rc-dropdown. */
  prefixCls?: string;
  /** @defaultValue 'hover' */
  trigger?: TabsMoreTrigger | readonly TabsMoreTrigger[];
  /** Overlaps trigger actions only for opening; an empty array disables them. */
  showAction?: readonly TabsMoreTrigger[];
  /** Overlaps the closing actions; contextMenu default — ['click'], focus blur closes at the button. */
  hideAction?: readonly TabsMoreTrigger[];
  /** Own class of open More; undefined uses the popup shell prefix with the -open suffix. */
  openClassName?: string;
  /** Replaces the standard menu and popupRender; content is lazy. */
  overlay?: Snippet;
  /** Removes the popup and its state after the end of leave. @defaultValue false */
  autoDestroy?: boolean;
  /** Mounts the hidden popup on the client before it opens. @defaultValue false */
  forceRender?: boolean;
  /** Refreshes retained popup content while hidden. @defaultValue false */
  fresh?: boolean;
  /** Motion class prefix; default - total ConfigProvider prefix + slide-up; '' disables CSS motion. */
  transitionName?: string;
  /** A nonempty animation uses the popup shell prefix and takes precedence over transitionName. */
  animation?: string;
  /** @defaultValue 'bottomLeft' */
  placement?: TabsMorePlacement;
  /** Replaces the whole source table; undefined preserves six defaults rc-dropdown. */
  placements?: TabsMorePlacements;
  /** Overlaps placements, including the explicit undefined, which gives an empty Trigger table. */
  builtinPlacements?: TabsMorePlacements;
  /** Shallowly overlaps the selected placement, including the whole object overflow. */
  align?: TabsMoreAlign;
  /** Uses client coordinates of the last click/hover/contextMenu; without the dot - button. */
  alignPoint?: boolean;
  /** Receives popup and actual points after flip, before recording offsets in DOM. */
  onPopupAlign?: (popup: HTMLDivElement, align: TabsMoreAlign) => void;
  /** Returns popup classes from the initial or most recent resolved alignment. */
  getPopupClassNameFromAlign?: (align: TabsMoreAlign) => string;
  /** The original rc-dropdown adds div-arrow and show-arrow class without its own Tabs styles. */
  arrow?: boolean;
  /** Delays in seconds, as in the original Dropdown. @defaultValue 0.1 */
  mouseEnterDelay?: number;
  mouseLeaveDelay?: number;
  /** Delays the opening request after focus, in seconds. @defaultValue 0 */
  focusDelay?: number;
  /** Delays the closing request after blur, in seconds. @defaultValue 0 */
  blurDelay?: number;
  /**
   * Boolean overlaps the internal state, including onClose. The explicit undefined includes a
   * separate Trigger state: keyboard/onClose only changes open Tabs.
   */
  visible?: boolean;
  /** Initial Trigger visibility when visible is explicitly undefined. Ignored after mount. */
  defaultPopupVisible?: boolean;
  /** Like more in rc-tabs, replaces the internal pointer or dismiss callback. Supply visible for controlled operation. */
  onVisibleChange?: (visible: boolean) => void;
  /** Reports completed visibility changes, before removing content on close. */
  afterOpenChange?: (open: boolean) => void;
  /** Native events from the More button. Mouse entry and exit report its outer boundary. */
  onMouseEnter?: MouseEventHandler<HTMLButtonElement>;
  onMouseLeave?: MouseEventHandler<HTMLButtonElement>;
  onMouseDown?: MouseEventHandler<HTMLButtonElement>;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  onContextMenu?: MouseEventHandler<HTMLButtonElement>;
  onTouchStart?: TouchEventHandler<HTMLButtonElement>;
  onFocus?: FocusEventHandler<HTMLButtonElement>;
  onBlur?: FocusEventHandler<HTMLButtonElement>;
  overlayClassName?: string;
  overlayStyle?: CSSStyle;
  /** Inline layer for the popup and its mask. overlayStyle has priority on the popup. */
  zIndex?: number;
  /** Overrides the root or provider function, including with an own undefined value. */
  getPopupContainer?: (triggerNode: HTMLElement) => HTMLElement;
  autoFocus?: boolean;
  minOverlayWidthMatchTrigger?: boolean;
  onOverlayClick?: (event: MouseEvent) => void;
}

export interface TabsItem {
  key: string;
  label: TabsContent;
  children?: TabsContent;
  icon?: TabsContent;
  /** Detailed panel class after classNames.content; does not change tab title. */
  className?: string;
  /** Panel styles after styles.content and before motion styles. */
  style?: CSSStyle;
  disabled?: boolean;
  /** In editable-card prohibits deletion; disabled also hides the button. */
  closable?: boolean;
  /** Null and false hide the button when closable is omitted. closable=true keeps it. */
  closeIcon?: TabsContent;
  forceRender?: boolean;
  /** Configuration of the panel overlaps the root, including the explicit false. */
  destroyOnHidden?: boolean;
}

/** The original available names of the control buttons are Tabs. */
export interface TabsLocale {
  addAriaLabel?: string;
  removeAriaLabel?: string;
  /** Listbox name of hidden tabs; empty string is saved. */
  dropdownAriaLabel?: string;
}

/** Semantic slots with a string shorthand for popup.root. */
export interface TabsSlots<Value = string> {
  root?: Value;
  item?: Value;
  remove?: Value;
  indicator?: Value;
  body?: Value;
  content?: Value;
  header?: Value;
  popup?: string | { root?: Value; };
}

/** Props with source size (undefined without explicit size), physical placement and normalized items. */
export type TabsSemanticProps = Omit<TabsProps, 'items' | 'size' | 'tabPlacement' | 'nativeElement'> & {
  items: readonly TabsItem[];
  size: ComponentSize | 'medium' | undefined;
  tabPlacement?: TabsPosition;
};

export type TabsSemantic<Value = string> = TabsSlots<Value>
  | ((info: { props: TabsSemanticProps; }) => TabsSlots<Value>);

/** Settings ConfigProvider.tabs; nested provider replaces the entire record. */
export interface TabsConfig {
  class?: string;
  style?: CSSStyle;
  classNames?: TabsSemantic;
  styles?: TabsSemantic<CSSStyle>;
  indicator?: TabsIndicator;
  addIcon?: TabsContent;
  removeIcon?: TabsContent;
  moreIcon?: TabsContent;
  /** As in 6.6.8, the global uses more only; the rest of the fields do not change the trigger. */
  more?: Omit<TabsMoreProps, 'popupRender'>;
}

/** A set of keyed panels with bind:activeKey, manual keyboard activation and overflow. */
export interface TabsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class' | 'style'> {
  /** A nonempty local prefix takes precedence. Otherwise uses ConfigProvider.prefixCls. */
  prefixCls?: string;
  /** Navigation direction. Omitted inherits the provider; an explicit undefined uses LTR. */
  direction?: 'ltr' | 'rtl';
  /** The tab and panel records. An omitted or undefined value starts with an empty set. */
  items?: readonly TabsItem[];
  /** Controlled key. Use bind:activeKey to receive selection requests through a binding. */
  activeKey?: string | undefined;
  /** Initial local value. Later prop changes do not reinitialize state. */
  defaultActiveKey?: string;
  onChange?: (activeKey: string) => void;
  onTabClick?: (key: string, event: MouseEvent) => void;
  /**
   * Only when changing scroll on the current axis; neighboring native events can be combined by the
   * browser.
   */
  onTabScroll?: (info: TabsScrollInfo) => void;
  indicator?: TabsIndicator;
  type?: TabsType;
  /** The starting default: inkBar = true, tabPane = false; true includes both animations. */
  animated?: boolean | TabsAnimatedConfig;
  /** Requests to change items from the owner; add receives the event, remove - key. */
  onEdit?: (target: MouseEvent | KeyboardEvent | string, action: 'add' | 'remove') => void;
  /** Hides the addition only to the editable card. @defaultValue false */
  hideAdd?: boolean;
  /** Falsy value uses the original icon PlusOutlined. */
  addIcon?: TabsContent;
  /** Nullish value uses CloseOutlined; falsy fallback when deleted – “×”. */
  removeIcon?: TabsContent;
  /** By default, the original Add tab/remove; does not replace the available name tablist. */
  locale?: TabsLocale;
  more?: TabsMoreProps;
  /**
   * More icon precedence: global tabs.more.icon ?? tabs.moreIcon. An explicit local more.icon
   * overrides them, including null, false, and undefined.
   */
  moreIcon?: TabsContent;
  /** Absence inherits ConfigProvider; own undefined shuts down inheritance. */
  getPopupContainer?: (triggerNode: HTMLElement) => HTMLElement;
  /** @defaultValue 'top' */
  tabPlacement?: TabsPlacement;
  /**
   * Centers horizontal headers. The vertical list stretches as in upstream.
   * @defaultValue false
   */
  centered?: boolean;
  /** Space in px before every header except the first and before the add button. */
  tabBarGutter?: number;
  /** Header styles. The style prop applies to the Tabs root. */
  tabBarStyle?: CSSStyle;
  /** In the absence, ConfigProvider.componentSize is used. */
  size?: ComponentSize | 'medium';
  /** @defaultValue false */
  destroyOnHidden?: boolean;
  tabBarExtraContent?: TabsExtraContent;
  /** Renders or replaces the navigation with resolved props and the default bar. */
  renderTabBar?: TabsRenderTabBar | TabsTabBarRenderer;
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  class?: string;
  rootClassName?: string;
  style?: CSSStyle;
  /** Provider and local classes accumulate; callback receives the allowed props. */
  classNames?: TabsSemantic;
  /** Root style follows styles.root. TabBarStyle follows styles.header. */
  styles?: TabsSemantic<CSSStyle>;
  /** bind:nativeElement provides root HTMLDivElement after mount; SSR refs are not filled. */
  nativeElement?: HTMLDivElement;
}
