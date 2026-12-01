// Owns Tabs More's geometry and paint. Alignment callbacks see the last live panel box.
import { connectInlineStyle } from '../style/inline-style.dom';
import { serializeInlineStyleLayers, type InlineStyleLayer } from '../style/inline-style.engine';
import type { PopupFlipCache, PopupRect } from '../popup/popup-position.engine';
import type { TooltipPosition } from '../tooltip/tooltip.engine';
import {
  createTabsMorePortalPosition,
  getTabsMoreArea,
  getTabsMorePosition,
  getTabsMoreSize,
  type TabsMorePlacementOptions
} from './tabs-more.dom';

type Placement = NonNullable<ReturnType<typeof getTabsMorePosition>>;

interface TabsMoreAlignmentOptions {
  placement: TabsMorePlacementOptions;
  point?: { left: number; top: number; };
  matchWidth: boolean;
  authorStyle?: string;
  getStyleLayers: () => readonly InlineStyleLayer[];
  getContainer: () => ParentNode | undefined;
  getFlips: () => PopupFlipCache;
  isVisible: () => boolean;
  getMotion: () => { className?: string; custom: boolean; slide?: 'up' | 'down'; };
  onAlign: (layout: Placement) => void;
}

/** Calculates positions and retains the CSS plane throughout the open session. */
export function createTabsMoreAlignment(surface: HTMLElement, options: TabsMoreAlignmentOptions) {
  const document = surface.ownerDocument;
  const root = document.documentElement;
  const reducedMotion = document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)');
  const author = document.createElement('span').style;
  author.cssText = options.authorStyle ?? '';
  const insets = document.createElement('span').style;
  const writeStyle = connectInlineStyle(surface, true);
  const measurePortal = createTabsMorePortalPosition(
    surface,
    options.getContainer,
    () => serializeInlineStyleLayers(options.getStyleLayers())
  );
  let layout: Placement | undefined;
  let projection: InlineStyleLayer;
  let painted: readonly InlineStyleLayer[] | undefined;
  let signature = '';
  let applied = '';
  let revision = 0;
  let viewportMinimum = '';

  return { measure, apply, clearProjection, invalidate };

  /** A container scroll or resize can require another alignment at the same coordinates. */
  function invalidate() {
    revision++;
  }

  /** Keeps precision in the selected CSS plane and skips updates during a motion. */
  function measure(anchor: DOMRect): TooltipPosition {
    const classes = surface.className;
    const moving = /-(?:appear|enter|leave)-(?:start|active)(?:\s|$)/.test(classes);
    if (!layout || options.isVisible() && !moving) {
      const canProject = !options.getMotion().custom || Boolean(reducedMotion?.matches);
      updateLayout(anchor, classes, canProject);
    }

    return {
      left: layout?.x ?? -root.clientWidth * 10,
      top: layout?.y ?? -root.clientHeight * 10,
      arrowX: layout?.arrowX ?? 0,
      arrowY: layout?.arrowY ?? 0,
      placement: 'bottom'
    };
  }

  /** A projected measurement already includes the portal's resize and transform. */
  function updateLayout(anchor: DOMRect, classes: string, canProject: boolean) {
    const target = options.point ? { ...options.point, width: 0, height: 0 } : anchor;
    const measurement = {
      target: [target.left, target.top, target.width, target.height],
      revision,
      prepare: /-(?:appear|enter)-prepare(?:\s|$)/.test(classes)
    };
    const width = options.matchWidth && !author.minWidth ? anchor.width : undefined;
    viewportMinimum = author.minWidth || (width === undefined ? '' : `${width}px`);
    if (canProject) {
      const portal = measurePortal(target, options.placement, options.getFlips(), width);
      if (portal) {
        const key = JSON.stringify([measurement, portal.areas, portal.layout]);
        publish(key, portal.layout?.alignment, portal.layout?.projection);
        return;
      }
    }

    const ordinary = measureViewport(target, measurement);
    if (!ordinary) return;

    if (ordinary.layout || projection) {
      publish(ordinary.key, ordinary.layout);
    }
    else {
      signature = ordinary.key;
    }
  }

  /** Measures the viewport path and restores the current paint before an alignment callback. */
  function measureViewport(target: PopupRect, measurement: object) {
    const previous = painted;
    if (previous) writeStyle(options.getStyleLayers());
    try {
      if (surface.style.minWidth !== viewportMinimum) surface.style.minWidth = viewportMinimum;
      const areas = getTabsMoreArea(surface);
      const key = JSON.stringify([measurement, areas, getTabsMoreSize(surface)]);
      if (key === signature) return;

      const layout = getTabsMorePosition(surface, target, options.placement, options.getFlips(), areas);
      return { key, layout };
    }
    finally {
      if (previous) writeStyle(previous);
    }
  }

  /** Records only changes, including changes to the plane that keep the same placement class. */
  function publish(key: string, result?: Placement, layer?: InlineStyleLayer) {
    if (key === signature) return;

    signature = key;
    layout = result;
    projection = layer;
    if (result) options.onAlign(result);
  }

  /** Releases projection properties and exposes the latest authored and motion styles. */
  function clearProjection() {
    if (!painted) return;

    writeStyle(options.getStyleLayers());
    painted = undefined;
    applied = '';
  }

  /** Keeps CSSMotion's public classes and composes the slide in the projected plane. */
  function slideStyle(): InlineStyleLayer {
    const { className, slide } = options.getMotion();
    const active = className?.match(/-(appear|enter|leave)-active(?:\s|$)/)?.[1];
    if (!slide || !active) return;

    const placement = layout?.placement;
    const above = placement === 'top' || placement === 'topLeft' || placement === 'topRight';
    const below = placement === 'bottom' || placement === 'bottomLeft' || placement === 'bottomRight';
    const origin = above || !below && slide === 'down' ? '100%' : '0px';
    return [
      ['animation-name', `ant-overlay-slide-y-${active === 'leave' ? 'out' : 'in'}`],
      ['--ant-overlay-motion-origin-x', origin],
      ['--ant-overlay-motion-origin-y', origin]
    ];
  }

  /** Paints the projected panel or the original viewport insets under authored CSS. */
  function apply(position: TooltipPosition) {
    const arrowX = `${position.arrowX || 0}px`;
    const arrowY = `${position.arrowY || 0}px`;
    if (projection) {
      const arrow: InlineStyleLayer = [['--arrow-x', arrowX], ['--arrow-y', arrowY]];
      painted = [arrow, ...options.getStyleLayers(), projection, slideStyle()];
      writeStyle(painted);
      return;
    }

    clearProjection();
    if (surface.style.minWidth !== viewportMinimum) surface.style.minWidth = viewportMinimum;
    const point = layout?.align.points?.[0];
    const inset = layout?.align.dynamicInset || layout?.align._experimental?.dynamicInset;
    const right = inset && point?.[1] === 'r';
    const bottom = inset && point?.[0] === 'b';
    const key = [position.left, position.top, arrowX, arrowY,
      right, bottom, layout?.right, layout?.bottom].join(':');
    if (applied === key) return;

    applied = key;
    insets.left = right ? 'auto' : `${position.left}px`;
    insets.right = right && layout ? `${layout.right}px` : 'auto';
    insets.top = bottom ? 'auto' : `${position.top}px`;
    insets.bottom = bottom && layout ? `${layout.bottom}px` : 'auto';
    insets.setProperty('--arrow-x', arrowX);
    insets.setProperty('--arrow-y', arrowY);
    for (const name of insets) {
      const layer = author.getPropertyValue(name) ? author : insets;
      surface.style.setProperty(name, layer.getPropertyValue(name), layer.getPropertyPriority(name));
    }
  }
}
