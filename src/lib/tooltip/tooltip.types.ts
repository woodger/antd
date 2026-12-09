import type { Snippet } from 'svelte';
import type { PopupMaskOptions } from '../popup/popup-mask.types';
import type { PopupSurfaceOverrides } from '../popup/popup-surface.types';
import type { PopupTriggerEvents } from '../popup/popup-trigger.types';
import type { PopupSourceAlign } from '../popup/popup-position.engine';
import type { CSSStyle } from '../style/inline-style.types';
import type { PresetColorKey } from '../theme/theme-token.types';
import type { ContentRenderer, RenderEmptyContent } from '../types';

/** ReactNode is replaced by text, boolean, nested arrays and Svelte Snippet. */
export type TooltipContent = RenderEmptyContent;

/** bind:ref is available after mount and is cleaned at unmount; DOM getters reflect current nodes. */
export interface TooltipRef {
  /** Basic DOM trigger, including SVG; prior to permission anchor can be undefined. */
  readonly nativeElement: Element | undefined;
  /** Independent span is kept hidden; a common owner panel is available in the group. */
  readonly popupElement: HTMLSpanElement | undefined;
  /** Combines calls into microtask; closed or destroyed popup does not open. */
  forceAlign: () => void;
}

/** AlignType rc-trigger 3.10.1; offsets accept numbers, percentages and parseFloat strings. */
export type TooltipAlignConfig = PopupSourceAlign;

/** Physical directions; Left/Right in the name does not change at RTL. */
export type TooltipPlacement =
  | 'top' | 'bottom' | 'left' | 'right'
  | 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight'
  | 'leftTop' | 'leftBottom' | 'rightTop' | 'rightBottom';
export type TooltipTrigger = 'hover' | 'focus' | 'click' | 'contextMenu';
/** Preset names are scatter-sensitive; the remaining strings are transmitted CSS as one value. */
export type TooltipColor = PresetColorKey | `${PresetColorKey}-inverse` | (string & {});

/** Object shows the arrow; pointAtCenter by default false. */
export type TooltipArrow = boolean | { pointAtCenter?: boolean };

/** Semantics rc-trigger: numerical 0 and 1 allow flip; boolean false disables correction. */
export interface AdjustOverflow {
  adjustX?: 0 | 1;
  adjustY?: 0 | 1;
}

export interface TooltipSlots<Value = string> {
  root?: Value;
  container?: Value;
  arrow?: Value;
}

/** The callback receives props with resolved triggers, delays and placements. */
export type TooltipSemantic<Value = string> = TooltipSlots<Value> | ((info: {
  props: TooltipSemanticProps;
}) => TooltipSlots<Value>);

export interface TooltipSemanticProps extends Omit<TooltipProps, 'children' | 'getPopupContainer'> {
  /** The owner's input prop; the internal uncontrolled open does not replace it. */
  open?: boolean;
  /** Internal Tooltip native consumers do not have Svelte children snippet. */
  children?: Snippet;
  getPopupContainer?: (triggerNode: HTMLElement) => HTMLElement | ShadowRoot;
  trigger: TooltipTrigger | readonly TooltipTrigger[];
  mouseEnterDelay: number;
  mouseLeaveDelay: number;
  destroyOnHidden: boolean;
  builtinPlacements: Readonly<Record<string, PopupSourceAlign>>;
}

/** Popup settings; nested provider replaces the object entirely, undefined inherits the parent. */
export interface TooltipConfig {
  class?: string;
  /** CSS text or a CSS object on the popup root. */
  style?: CSSStyle;
  classNames?: TooltipSemantic;
  styles?: TooltipSemantic<CSSStyle>;
  arrow?: TooltipArrow;
  trigger?: TooltipTrigger | readonly TooltipTrigger[];
  mouseEnterDelay?: number;
  mouseLeaveDelay?: number;
  /** Creates a new shared tooltip group within this ConfigProvider. */
  unique?: boolean;
}

/** Hint with configurable events, bind:open and an accessible description trigger. */
export interface TooltipProps extends PopupMaskOptions, PopupTriggerEvents, PopupSurfaceOverrides {
  /** A producer is evaluated with the owner. Its output follows the normal popup cache. */
  title?: TooltipContent | ContentRenderer;
  /** A truthy overlay takes precedence unless the title is the direct value zero. */
  overlay?: TooltipProps['title'];
  /**
   * Updates content and the semantic container while the popup is closed.
   * @defaultValue false
   * The cache retains the chosen Snippet while its captured Svelte state remains reactive.
   */
  fresh?: boolean;
  /** Preset or CSS background; the custom color selects the text by source luminance. */
  color?: TooltipColor;
  /** Local prefix popup; otherwise ConfigProvider. CSS variables and native wrappers are saved. */
  prefixCls?: string;
  /** DOM-class open after hydration; an empty string uses `${prefixCls}-open`. */
  openClassName?: string;
  children: Snippet;
  /** ID native popup; an empty string uses a stable fallback. Hidden ID follows fresh. */
  id?: string;
  /** Hide the popup by saving the raw open and the processing of trigger events. @defaultValue false */
  disabled?: boolean;
  /** Maintenances bind:open. */
  open?: boolean | undefined;
  /** Participates in the nearest Tooltip.UniqueProvider. false leaves its own panel. */
  unique?: boolean;
  /** @defaultValue false */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Receives a native click that bubbles to the standalone popup after the content handlers. */
  onPopupClick?: (event: MouseEvent) => void;
  /** Is called after the application of visibility and the completion of its CSS motion. */
  afterOpenChange?: (open: boolean) => void;
  /** Name CSSMotion; an empty string disables animation. By default zoom-big-fast. */
  motion?: { motionName?: string };
  /** Removes content after afterOpenChange(false). @defaultValue false */
  destroyOnHidden?: boolean;
  /**
   * Mounts the hidden content and portal after hydration, including with destroyOnHidden.
   * @defaultValue false
   */
  forceRender?: boolean;
  /** Clear z-index popup; semantic root styles take precedence. */
  zIndex?: number;
  /** Matches width, height, minWidth or minHeight to the standalone popup's trigger. */
  stretch?: string;
  /** @defaultValue 'top' */
  placement?: TooltipPlacement;
  /** Positions a separate popup at the click, context menu, or pointer-entry coordinates. */
  alignPoint?: boolean;
  /** Superimposed on top of the selected placements entry; nested overflow is replaced in its entirety. */
  align?: TooltipAlignConfig;
  /** Replaces the entire automatically prepared map, including an empty object. */
  builtinPlacements?: Readonly<Record<string, TooltipAlignConfig>>;
  /** Receives DOM popup and final align after flip, before new coordinates are applied. */
  onPopupAlign?: (popup: HTMLElement, align: TooltipAlignConfig) => void;
  /** Returns popup classes from the initial or most recent resolved alignment. */
  getPopupClassNameFromAlign?: (align: TooltipAlignConfig) => string;
  /** @defaultValue true */
  arrow?: TooltipArrow;
  /** @defaultValue true */
  autoAdjustOverflow?: boolean | AdjustOverflow;
  /** Basic events; [] disables them if showAction/hideAction is not specified separately. */
  trigger?: TooltipTrigger | readonly TooltipTrigger[];
  /** Replaces the base Trigger actions. An explicit undefined uses hover. */
  action?: TooltipProps['trigger'];
  /**
   * Replaces opening events. undefined follows the base actions and [] disables them.
   * Hover without click also includes touch.
   */
  showAction?: readonly TooltipTrigger[];
  /**
   * Replaces closing events. undefined follows the base actions. [] leaves only Escape dismissal.
   */
  hideAction?: readonly TooltipTrigger[];
  /** Focus delay in seconds; default 0, does not inherit mouseEnterDelay. */
  focusDelay?: number;
  /** Latency blur in seconds; default 0, does not inherit mouseLeaveDelay. */
  blurDelay?: number;
  /** Delayed opening in seconds. */
  mouseEnterDelay?: number;
  /** Closure delay in seconds. */
  mouseLeaveDelay?: number;
  /** Takes precedence over getTooltipContainer and ConfigProvider. */
  getPopupContainer?: (triggerNode: HTMLElement) => HTMLElement;
  /** Selects the portal when getPopupContainer is absent, before ConfigProvider. */
  getTooltipContainer?: (triggerNode: HTMLElement) => HTMLElement;
  class?: string;
  style?: string;
  /** Applied to popup; class/style save native wrapper contract. */
  rootClassName?: string;
  classNames?: TooltipSemantic;
  styles?: TooltipSemantic<CSSStyle>;
}

/** Tooltip options for Slider handles. A null formatter disables the tooltip. */
export interface SliderTooltipConfig
  extends PopupMaskOptions, PopupTriggerEvents, PopupSurfaceOverrides {
  open?: boolean;
  /** Requests a change to the Tooltip. Slider or its owner supplies the displayed state. */
  onOpenChange?: TooltipProps['onOpenChange'];
  onPopupClick?: TooltipProps['onPopupClick'];
  /** Runs for each separate tooltip after its actual enter or leave finishes. */
  afterOpenChange?: TooltipProps['afterOpenChange'];
  motion?: TooltipProps['motion'];
  trigger?: TooltipProps['trigger'];
  action?: TooltipProps['action'];
  showAction?: TooltipProps['showAction'];
  hideAction?: TooltipProps['hideAction'];
  mouseEnterDelay?: TooltipProps['mouseEnterDelay'];
  mouseLeaveDelay?: TooltipProps['mouseLeaveDelay'];
  focusDelay?: TooltipProps['focusDelay'];
  blurDelay?: TooltipProps['blurDelay'];
  /** Disables the participation of handle prompts in Tooltip.UniqueProvider. */
  unique?: TooltipProps['unique'];
  /** Forwarded to each Slider tooltip. The hidden ID follows fresh. */
  id?: TooltipProps['id'];
  /** Hides clues without disabling Slider or changing its meaning. */
  disabled?: TooltipProps['disabled'];
  /** Mounts hidden content after hydration, including destroyOnHidden. */
  forceRender?: TooltipProps['forceRender'];
  /** A clear layer of each clue. Without it, a level from a context or theme is used. */
  zIndex?: TooltipProps['zIndex'];
  /** Updates the contents of the hidden hint; default cache preserves the last open frame. */
  fresh?: boolean;
  /** Removes the contents of each hidden hint; by default preserves. */
  destroyOnHidden?: boolean;
  color?: TooltipColor;
  /** Local prefix Tooltip; otherwise ConfigProvider. Applied to all single/range hints. */
  prefixCls?: string;
  /** Adds a class to the popup surface alongside the Slider's tooltip class. */
  rootClassName?: TooltipProps['rootClassName'];
  /** Uses the dimensions of the handle's tooltip anchor. */
  stretch?: TooltipProps['stretch'];
  /** Styles the root, container, and arrow of each handle's tooltip. */
  styles?: TooltipProps['styles'];
  /** DOM-class open handle after hydration; default - `${prefixCls}-open`. */
  openClassName?: string;
  placement?: TooltipPlacement;
  /** Uses the pointer entry for single and pinned range tooltips. Active range follows the thumb. */
  alignPoint?: TooltipProps['alignPoint'];
  align?: TooltipAlignConfig;
  builtinPlacements?: Readonly<Record<string, TooltipAlignConfig>>;
  onPopupAlign?: TooltipProps['onPopupAlign'];
  getPopupClassNameFromAlign?: TooltipProps['getPopupClassNameFromAlign'];
  arrow?: TooltipArrow;
  /** Matches Tooltip. Boolean defaults retain native viewport behavior. */
  autoAdjustOverflow?: boolean | AdjustOverflow;
  /** Receives the handle value and returns the same content as a Tooltip title. */
  formatter?: ((value: number) => TooltipContent) | null;
  /** A truthy overlay overrides the formatted title unless that title is the number zero. */
  overlay?: TooltipProps['overlay'];
  /** Has priority over ConfigProvider; Slider does not have root getPopupContainer. */
  getPopupContainer?: (triggerNode: HTMLElement) => HTMLElement;
  /** Used when neither tooltip.getPopupContainer nor ConfigProvider supplies a getter. */
  getTooltipContainer?: TooltipProps['getTooltipContainer'];
}
