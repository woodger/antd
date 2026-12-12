// Tooltip resolves arrow, timing and placement from supplied options. The DOM owner measures
// trigger and popup geometry.

import {
  getPopupPlacements,
  getPopupPosition,
  type PopupArea,
  type PopupFlipCache,
  type PopupSourceAlign,
  type PopupSurfaceGeometry
} from '../popup/popup-position.engine';
import type {
  AdjustOverflow,
  TooltipArrow,
  TooltipPlacement,
  TooltipProps,
  TooltipTrigger
} from './tooltip.types';
import type { AliasToken } from '../theme/theme-token.types';

/** rc-trigger/useAction: independent kits and an implicit touch for hover without click. */
export function getTooltipActions(
  trigger: TooltipTrigger | readonly TooltipTrigger[],
  showAction?: readonly TooltipTrigger[],
  hideAction?: readonly TooltipTrigger[]
) {
  const defaults = typeof trigger === 'string' ? [trigger] : trigger;
  const show = new Set<TooltipTrigger | 'touch'>(showAction ?? defaults);
  const hide = new Set<TooltipTrigger | 'touch'>(hideAction ?? defaults);
  if (show.has('hover') && !show.has('click')) show.add('touch');
  if (hide.has('hover') && !hide.has('click')) hide.add('touch');

  return { show, hide };
}

/** Detects the direct Trigger option, including an explicit reset to the Trigger default. */
export function hasDirectTooltipAction(props?: Pick<TooltipProps, 'action'>): boolean {
  return Boolean(props && Object.hasOwn(props, 'action'));
}

/** Resolves the base actions before applying the separate opening and closing lists. */
export function resolveTooltipActions(
  trigger: NonNullable<TooltipProps['trigger']>,
  props?: Pick<TooltipProps, 'action' | 'showAction' | 'hideAction'>
) {
  const direct = hasDirectTooltipAction(props);
  const supplied = direct ? props?.action : trigger;
  const base = supplied === undefined ? 'hover' : supplied;
  const { showAction, hideAction } = props ?? {};
  const overrides = direct || showAction !== undefined || hideAction !== undefined;
  return { actions: getTooltipActions(base, showAction, hideAction), direct, overrides };
}

type TooltipCloseActions = ReadonlySet<TooltipTrigger | 'touch'>;

/** Maps the closing actions that use rc-trigger's outside mouse listener. */
function hasOutsideCloseAction(hide: TooltipCloseActions): boolean {
  return hide.has('click') || hide.has('contextMenu') || hide.has('touch');
}

/** Waits for an actual mouse event when an outside close action is configured. */
export function getTooltipOutsidePressEvents(
  hide: TooltipCloseActions, actionOverrides: boolean
): 'mouse' | undefined {
  return actionOverrides || hasOutsideCloseAction(hide) ? 'mouse' : undefined;
}

/** Keeps native dismissal for an empty trigger and checks the close actions for a press. */
export function canDismissTooltipOnOutsidePress(
  hide: TooltipCloseActions,
  maskOrActionOverrides: boolean
) {
  const nativeEmptyTrigger = hide.size === 0 && !maskOrActionOverrides;
  return nativeEmptyTrigger || hasOutsideCloseAction(hide);
}

/** Selects the override before evaluating the chosen producer. Direct title zero takes priority. */
export function getTooltipContent(
  title?: TooltipProps['title'],
  overlay?: TooltipProps['overlay']
): TooltipProps['title'] {
  return title === 0 ? title : overlay || title || '';
}

/** Tooltip availability comes from the authored value, including a producer with an empty result. */
export function hasTooltipContent(value: TooltipProps['title']): boolean {
  return typeof value === 'string' ? Boolean(value.trim()) : Boolean(value) || value === 0;
}

export interface TooltipRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TooltipPosition {
  left: number;
  top: number;
  arrowX: number;
  arrowY: number;
  placement: TooltipPlacement;
  /** History rc-trigger flips for the next calculation in the same discovery. */
  flips?: PopupFlipCache;
  sourceAlign?: PopupSourceAlign;
  alignedPlacement?: string;
}

export interface TooltipPositionContext {
  flips?: Readonly<PopupFlipCache>;
  scrollRegion?: TooltipRect;
  source?: TooltipSourcePlacement;
  /** A direct placement key. Null skips the placement entry and uses the alignment alone. */
  placementName?: string | null;
  align?: PopupSourceAlign;
  builtinPlacements?: Readonly<Record<string, PopupSourceAlign>>;
  alignPoint?: boolean;
}

export interface TooltipPositionOptions {
  placement: TooltipPlacement;
  autoAdjustOverflow: boolean | AdjustOverflow;
  align?: 'left' | 'right' | 'top' | 'bottom';
  gap?: number;
}

export interface TooltipSourcePlacement {
  pointAtCenter?: boolean;
  arrowWidth: number;
  offset: number;
  radius: number;
}

// Resolve local and provider arrow options, including explicit disabling.
export function getTooltipArrow(arrow?: TooltipArrow, contextArrow?: TooltipArrow) {
  // Normalize boolean arrow settings before merging object options.
  const toConfig = (value: TooltipArrow | undefined): { show?: boolean; pointAtCenter?: boolean } =>
    typeof value === 'boolean' ? { show: value } : value || {};
  const config = toConfig(arrow);
  const context = toConfig(contextArrow);

  return { ...context, ...config, show: config.show ?? context.show ?? true };
}

export type TooltipPlacementTokens = Pick<AliasToken, 'sizePopupArrow' | 'marginXXS' | 'borderRadius'>;

/** Placements use global tokens; component aliases refers to CSS arrows. */
export function getTooltipPlacementConfig(
  arrow: TooltipArrow,
  token: TooltipPlacementTokens
): TooltipSourcePlacement {
  const config = getTooltipArrow(arrow);
  return {
    pointAtCenter: config.pointAtCenter,
    arrowWidth: config.show ? token.sizePopupArrow : 0,
    offset: token.marginXXS,
    radius: token.borderRadius
  };
}

/** Builds the placement table shared by alignment and semantic callbacks. */
export function getTooltipDefaultPlacements(
  source: TooltipSourcePlacement | undefined,
  autoAdjustOverflow: boolean | AdjustOverflow = true,
  gap = 8
) {
  const placements = getPopupPlacements(
    source?.pointAtCenter ?? false,
    source?.arrowWidth ?? 0,
    source?.offset ?? gap,
    source?.radius ?? 6,
    autoAdjustOverflow
  );
  for (const align of Object.values(placements)) {
    align.htmlRegion = 'visibleFirst';
  }
  return placements;
}

type TooltipCornerPlacement = Exclude<TooltipPlacement, 'top' | 'bottom' | 'left' | 'right'>;

// Identify compound placements that align the tooltip to a corner.
export function isTooltipCorner(placement: TooltipPlacement): placement is TooltipCornerPlacement {
  return placement.length > 6;
}

/** These configuration entries select the Source placement engine for the four sides. */
export function usesConfiguredTooltipGeometry(
  autoAdjustOverflow: TooltipPositionOptions['autoAdjustOverflow'],
  context?: TooltipPositionContext
) {
  return context?.placementName !== undefined
    || Boolean(context?.source || context?.align || context?.builtinPlacements)
    || typeof autoAdjustOverflow === 'object';
}

/** Resolves the Source alignment using boxes and clipping areas supplied by the caller. */
export function getTooltipSourceAlignment(
  anchor: TooltipRect,
  geometry: PopupSurfaceGeometry & { visible: PopupArea; scroll: PopupArea; },
  options: TooltipPositionOptions,
  context: TooltipPositionContext
) {
  const { placement, autoAdjustOverflow, gap = 8 } = options;
  const placements = context.builtinPlacements
    || getTooltipDefaultPlacements(context.source, autoAdjustOverflow, gap);
  const placementName = context.placementName === undefined ? placement : context.placementName;
  const preset = placementName === null ? undefined : placements[placementName];

  return getPopupPosition({
    ...geometry,
    target: { left: anchor.x, top: anchor.y, width: anchor.width, height: anchor.height },
    placements,
    align: { ...preset, ...context.align },
    alignPoint: context.alignPoint,
    flips: context.flips
  });
}

/** Converts the chosen edge insets back to painted viewport coordinates. */
export function getTooltipViewportInsets(
  result: ReturnType<typeof getPopupPosition>,
  geometry: PopupSurfaceGeometry
) {
  const { popup, mirror, scaleX, scaleY } = geometry;
  const point = result.align.points[0];
  const dynamicInset = result.align.dynamicInset || result.align._experimental?.dynamicInset;

  return {
    left: dynamicInset && point?.[1] === 'r'
      ? mirror.right - result.right * scaleX - popup.width : popup.left + result.x * scaleX,
    top: dynamicInset && point?.[0] === 'b'
      ? mirror.bottom - result.bottom * scaleY - popup.height : popup.top + result.y * scaleY
  };
}

/** Publishes placement and arrow offsets with the existing public callback metadata. */
export function getTooltipAlignedPosition(
  result: ReturnType<typeof getPopupPosition>,
  insets: Pick<TooltipPosition, 'left' | 'top'>,
  placement: TooltipPlacement,
  context: TooltipPositionContext
): TooltipPosition {
  const exposeAlignment = context.placementName !== undefined
    || Boolean(context.align || context.builtinPlacements);
  return {
    ...insets,
    placement: (exposeAlignment ? result.placement || placement : result.placement) as TooltipPlacement,
    arrowX: result.arrowX,
    arrowY: result.arrowY,
    flips: result.flips,
    ...(exposeAlignment ? {
      sourceAlign: result.align,
      alignedPlacement: result.placement
    } : {})
  };
}

/** Prepares viewport-space geometry for the standard, unprojected solver. */
function getSourcePosition(
  anchor: TooltipRect,
  popup: { width: number; height: number; },
  viewport: TooltipRect,
  options: TooltipPositionOptions,
  context: TooltipPositionContext = {}
) {
  const right = viewport.x + viewport.width;
  const bottom = viewport.y + viewport.height;
  // The dimension of useAlign in (0, 0) extends the scroll region to popup sizes.
  const region = context.scrollRegion ?? {
    ...viewport,
    width: Math.max(viewport.width, popup.width),
    height: Math.max(viewport.height, popup.height)
  };
  const geometry = {
    popup: { left: 0, top: 0, width: popup.width, height: popup.height },
    mirror: { right, bottom },
    visible: { left: viewport.x, top: viewport.y, right, bottom },
    scroll: {
      left: region.x,
      top: region.y,
      right: region.x + region.width,
      bottom: region.y + region.height
    },
    scaleX: 1,
    scaleY: 1
  };
  const result = getTooltipSourceAlignment(anchor, geometry, options, context);
  const insets = getTooltipViewportInsets(result, geometry);
  return getTooltipAlignedPosition(result, insets, options.placement, context);
}

// Convert the requested delay to a nonnegative browser timer interval.
export function getTooltipDelay(seconds: number | undefined, fallback = 0.1): number {
  return Math.min(
    2_147_483_647,
    Math.max(0, typeof seconds === 'number' && Number.isFinite(seconds) ? seconds : fallback) * 1000
  );
}

// Use source-compatible geometry for corner placements and configured overflow behavior.
export function getTooltipPosition(
  anchor: TooltipRect,
  popup: { width: number; height: number; },
  viewport: TooltipRect,
  placement: TooltipPlacement,
  autoAdjustOverflow: boolean | AdjustOverflow = true,
  align?: 'left' | 'right' | 'top' | 'bottom',
  gap = 8,
  context?: TooltipPositionContext
): TooltipPosition {
  if (isTooltipCorner(placement) || usesConfiguredTooltipGeometry(autoAdjustOverflow, context)) {
    const options = { placement, autoAdjustOverflow, gap };
    return getSourcePosition(anchor, popup, viewport, options, context);
  }

  const padding = 8;
  const opposite = {
    top: 'bottom',
    bottom: 'top',
    left: 'right',
    right: 'left'
  } as const;
  const space = {
    top: anchor.y - viewport.y - gap - padding,
    bottom: viewport.y + viewport.height - anchor.y - anchor.height - gap - padding,
    left: anchor.x - viewport.x - gap - padding,
    right: viewport.x + viewport.width - anchor.x - anchor.width - gap - padding
  };
  const required = placement === 'top' || placement === 'bottom' ? popup.height : popup.width;

  if (autoAdjustOverflow
    && space[placement] < required
    && space[opposite[placement]] > space[placement]) {
    placement = opposite[placement];
  }

  const centerX = anchor.x + anchor.width / 2;
  const centerY = anchor.y + anchor.height / 2;
  let left = placement === 'left'
    ? anchor.x - popup.width - gap
    : placement === 'right' ? anchor.x + anchor.width + gap : centerX - popup.width / 2;
  let top = placement === 'top'
    ? anchor.y - popup.height - gap
    : placement === 'bottom' ? anchor.y + anchor.height + gap : centerY - popup.height / 2;

  if ((placement === 'top' || placement === 'bottom') && (align === 'left' || align === 'right'))
    left = align === 'left' ? anchor.x : anchor.x + anchor.width - popup.width;
  if ((placement === 'left' || placement === 'right') && (align === 'top' || align === 'bottom'))
    top = align === 'top' ? anchor.y : anchor.y + anchor.height - popup.height;

  if (autoAdjustOverflow) {
    left = Math.max(
      viewport.x + padding,
      Math.min(left, viewport.x + viewport.width - padding - popup.width)
    );
    top = Math.max(
      viewport.y + padding,
      Math.min(top, viewport.y + viewport.height - padding - popup.height)
    );
  }

  const insetX = Math.min(16, popup.width / 2);
  const insetY = Math.min(16, popup.height / 2);

  return {
    left,
    top,
    placement,
    arrowX: Math.max(insetX, Math.min(centerX - left, popup.width - insetX)),
    arrowY: Math.max(insetY, Math.min(centerY - top, popup.height - insetY))
  };
}
