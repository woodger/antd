// Reads the normal-flow clipping that a modal bypasses when it enters the browser's top layer.
import { getPopupBoxEdges } from '../popup/popup-geometry.dom';
import { getPopupPlaneProjection, type PopupPlanePoint } from '../popup/popup-plane.engine';
import {
  clipDrawerPolygon,
  drawerClipArea,
  drawerClipCorners,
  fitDrawerClipBox,
  projectDrawerClipPoint,
  roundedDrawerClipCorners,
  unprojectDrawerClipPoint,
  type DrawerClipAxes,
  type DrawerClipBox,
  type DrawerClipRadii
} from './drawer-overflow.engine';

type BrowserWindow = NonNullable<Document['defaultView']>;
const sampleUnit = 100;
const numericLength = /^(-?[\d.]+)(px|%)$/;

/** Reads the used border-box size without rounding fractional edges to offsetWidth. */
export function getDrawerBorderBox(node: HTMLElement, css: CSSStyleDeclaration) {
  const width = Number.parseFloat(css.width);
  const height = Number.parseFloat(css.height);
  return {
    width: Number.isFinite(width) ? width + boxEdges(css, 'width') : node.offsetWidth,
    height: Number.isFinite(height) ? height + boxEdges(css, 'height') : node.offsetHeight
  };
}

/** Resolves the effective sizing box for the computed width and height. */
function boxEdges(css: CSSStyleDeclaration, axis: 'width' | 'height') {
  return css.boxSizing === 'border-box' ? 0 : getPopupBoxEdges(css, axis);
}

/** Reads clipping planes in viewport coordinates and maps the intersection to the dialog. */
export function createDrawerOverflowReader(view: BrowserWindow, document: Document) {
  const markers = [
    createMarker(0, 0),
    createMarker(1, 0),
    createMarker(1, 1),
    createMarker(0, 1)
  ] as const;

  return read;

  /** Samples the containing plane without making an unpositioned scrollport positioned. */
  function createMarker(x: number, y: number) {
    const marker = document.createElement('i');
    marker.inert = true;
    marker.style.cssText = 'all:initial!important;position:absolute!important;'
      + 'width:0!important;height:0!important;visibility:hidden!important;pointer-events:none!important';
    return { marker, x, y };
  }

  /** Reads the clipper's actual axes, including ancestor rotation, skew and perspective. */
  function sample(node: HTMLElement) {
    const unit = Math.max(1, Math.min(sampleUnit, node.clientWidth, node.clientHeight));
    for (const { marker, x, y } of markers) {
      marker.style.setProperty('left', `${node.scrollLeft + x * unit}px`, 'important');
      marker.style.setProperty('top', `${node.scrollTop + y * unit}px`, 'important');
    }
    node.append(...markers.map(({ marker }) => marker));
    try {
      const [a, b, c, d] = markers.map(({ marker }) => {
        const { x, y } = marker.getBoundingClientRect();
        return { x, y };
      });
      if (!drawerClipArea([a, b, c, d])) return;

      return getPopupPlaneProjection([a, b, c, d], unit);
    }
    finally {
      for (const { marker } of markers) marker.remove();
    }
  }

  /** Measures a clipper in its own coordinate space before mapping its actual visible edge. */
  function readBoundary(node: HTMLElement, css: CSSStyleDeclaration, transformed: boolean) {
    const axes = activeAxes(css);
    if (!axes || css.display === 'contents') return;

    const bounds = node.getBoundingClientRect();
    const { width, height } = getDrawerBorderBox(node, css);
    if (!(width > 0 && height > 0)) return { points: [], axes };

    const box = overflowBox(node, css, width, height);
    if (box.left >= box.right || box.top >= box.bottom) return { points: [], axes };

    const corners = axes === 'both'
      ? roundedDrawerClipCorners(box, overflowRadii(view, css, box, width, height))
      : drawerClipCorners(box);
    if (!transformed) {
      const points = corners.map(({ x, y }) => ({
        x: bounds.left + x * bounds.width / width,
        y: bounds.top + y * bounds.height / height
      }));
      return { points, axes };
    }

    const matrix = sample(node);
    const origin = matrix && fitDrawerClipBox(matrix, bounds, width, height);
    if (!matrix || !origin) return;

    const points = corners.map(({ x, y }) =>
      projectDrawerClipPoint(matrix, { x: origin.x + x, y: origin.y + y }));
    if (points.every(point => point !== undefined)) return { points, axes };
  }

  /** Captures the full visible intersection, allowing author overflow and shadows inside it. */
  function read(
    probe: HTMLElement,
    css: CSSStyleDeclaration,
    plane: readonly number[],
    zoom: number,
    width: number,
    height: number
  ): readonly PopupPlanePoint[] | undefined {
    const clips = clipAncestors(view, probe, css.position === 'fixed');
    if (!clips.length) return;

    const screenPlane = plane.map((value, index) => index % 4 < 2 ? value * zoom : value);
    const border = drawerClipCorners({ left: 0, top: 0, right: width, bottom: height });
    const screen = border.map(point => projectDrawerClipPoint(screenPlane, point));
    if (!screen.every(point => point !== undefined)) return;

    const viewport = drawerClipCorners({
      left: 0,
      top: 0,
      right: document.documentElement.clientWidth,
      bottom: document.documentElement.clientHeight
    });
    let shape: readonly PopupPlanePoint[] = viewport;
    let visible: readonly PopupPlanePoint[] = screen;
    let hasClip = false;
    for (const { node, style, transformed } of clips) {
      const boundary = readBoundary(node, style, transformed);
      if (!boundary) continue;

      hasClip = true;
      shape = clipDrawerPolygon(shape, boundary.points, boundary.axes);
      visible = clipDrawerPolygon(visible, boundary.points, boundary.axes);
      if (!visible.length) return [];
    }
    if (!hasClip || visible === screen && !drawsOutsideBorder(css)) return;

    const visibleOnScreen = clipDrawerPolygon(visible, viewport);
    if (Math.abs(drawerClipArea(visibleOnScreen)) < 0.001) return [];

    // A perspective horizon can pass through the viewport outside the visible drawer.
    const extended = shape.map(point => unprojectDrawerClipPoint(screenPlane, point));
    if (extended.every(point => point !== undefined)) return extended;

    const withinBox = visibleOnScreen.map(point => unprojectDrawerClipPoint(screenPlane, point));
    if (withinBox.every(point => point !== undefined)) return withinBox;
  }
}

/** Keeps ink outside the root box when it is still inside the ancestor's clip. */
function drawsOutsideBorder(css: CSSStyleDeclaration) {
  return css.overflowX === 'visible' || css.overflowY === 'visible' || css.boxShadow !== 'none'
    || css.outlineStyle !== 'none' || css.filter !== 'none';
}

/** Follows slotted and shadow-owned boxes to their actual layout parent. */
function layoutParent(node: Element, view: BrowserWindow) {
  if (node.assignedSlot || node.parentElement) return node.assignedSlot ?? node.parentElement;

  const root = node.getRootNode();
  return root instanceof view.ShadowRoot ? root.host : null;
}

/** CSS transforms and paint containment can establish a fixed containing block on static boxes. */
function containsPositionedBox(style: CSSStyleDeclaration, fixed: boolean) {
  if (!fixed && style.position !== 'static') return true;
  const containment = style.contain.split(' ');
  const pending = style.willChange.split(',').map(value => value.trim());
  return hasTransform(style) || style.translate !== 'none' || style.filter !== 'none'
    || style.backdropFilter !== 'none' || style.contentVisibility !== 'visible'
    || style.transformStyle === 'preserve-3d' || style.containerType !== 'normal'
    || containment.some(value => ['paint', 'layout', 'strict', 'content'].includes(value))
    || pending.some(value => [
      'transform', 'translate', 'scale', 'rotate', 'perspective', 'filter', 'backdrop-filter',
      'contain', 'content-visibility', 'transform-style'
    ].includes(value));
}

/** Marks the planes that need four points rather than an axis-aligned bounding box. */
function hasTransform(css: CSSStyleDeclaration) {
  return [css.transform, css.rotate, css.scale, css.perspective, css.offsetPath]
    .some(value => value && value !== 'none');
}

/** Includes overflow at and above the containing block. The viewport handles the page overflow. */
function clipAncestors(view: BrowserWindow, probe: HTMLElement, fixed: boolean) {
  const document = probe.ownerDocument;
  const ancestors: { node: HTMLElement; style: CSSStyleDeclaration; }[] = [];
  let reachesBlock = false;
  for (let node = probe.offsetParent; node; node = layoutParent(node, view)) {
    const style = view.getComputedStyle(node);
    if (style.display === 'contents') continue;
    // offsetParent can stop early at a zoom boundary even when the CSS containing block is farther.
    reachesBlock ||= containsPositionedBox(style, fixed);
    if (node instanceof view.HTMLElement && reachesBlock) ancestors.push({ node, style });
    if (node.matches(':modal')) break;
  }

  let transformed = false;
  return ancestors.reverse().flatMap(({ node, style }) => {
    transformed ||= hasTransform(style);
    if (node !== document.body && node !== document.documentElement && activeAxes(style)) {
      return [{ node, style, transformed }];
    }
    return [];
  });
}

/** Treats paint containment as a clip on both axes even when overflow computes to visible. */
function activeAxes(css: CSSStyleDeclaration): DrawerClipAxes | undefined {
  const paint = css.contain.split(' ').some(value => ['paint', 'strict', 'content'].includes(value));
  const x = paint || css.overflowX !== 'visible';
  const y = paint || css.overflowY !== 'visible';
  if (x && y) return 'both';
  if (x) return 'x';
  if (y) return 'y';
}

/** Reads the scrollport including the correct side of an RTL scrollbar or gutter. */
function overflowBox(
  node: HTMLElement,
  css: CSSStyleDeclaration,
  width: number,
  height: number
): DrawerClipBox {
  const padding = drawerReferenceBox(css, width, height, 'padding-box');
  const leftGutter = Math.max(0, node.clientLeft - Math.round(padding.left));
  const topGutter = Math.max(0, node.clientTop - Math.round(padding.top));
  const widthGutter = Math.max(0, node.offsetWidth - node.clientWidth
    - Math.round(width - padding.right + padding.left));
  const heightGutter = Math.max(0, node.offsetHeight - node.clientHeight
    - Math.round(height - padding.bottom + padding.top));
  const scrollport = {
    left: padding.left + leftGutter,
    top: padding.top + topGutter,
    right: padding.right - Math.max(0, widthGutter - leftGutter),
    bottom: padding.bottom - Math.max(0, heightGutter - topGutter)
  };

  const margin = css.overflowClipMargin;
  const offset = Number.parseFloat(margin.match(/-?[\d.]+px/)?.[0] ?? '0');
  const reference = margin.match(/(?:content|padding|border)-box/)?.[0] ?? 'padding-box';
  const from = reference === 'padding-box' ? padding : drawerReferenceBox(css, width, height, reference);
  return {
    left: css.overflowX === 'clip' ? from.left - offset : Math.max(scrollport.left, from.left - offset),
    top: css.overflowY === 'clip' ? from.top - offset : Math.max(scrollport.top, from.top - offset),
    right: css.overflowX === 'clip' ? from.right + offset : Math.min(scrollport.right, from.right + offset),
    bottom: css.overflowY === 'clip' ? from.bottom + offset : Math.min(scrollport.bottom, from.bottom + offset)
  };
}

/** Resolves a CSS reference box in the untransformed dialog or scrollport. */
export function drawerReferenceBox(
  css: CSSStyleDeclaration,
  width: number,
  height: number,
  reference: string
): DrawerClipBox {
  const pixels = (value: string) => Number.parseFloat(value) || 0;
  if (reference === 'margin-box') {
    return {
      left: -pixels(css.marginLeft), top: -pixels(css.marginTop),
      right: width + pixels(css.marginRight), bottom: height + pixels(css.marginBottom)
    };
  }
  if (reference === 'content-box' || reference === 'fill-box') {
    return {
      left: pixels(css.borderLeftWidth) + pixels(css.paddingLeft),
      top: pixels(css.borderTopWidth) + pixels(css.paddingTop),
      right: width - pixels(css.borderRightWidth) - pixels(css.paddingRight),
      bottom: height - pixels(css.borderBottomWidth) - pixels(css.paddingBottom)
    };
  }
  if (reference === 'padding-box') {
    return {
      left: pixels(css.borderLeftWidth), top: pixels(css.borderTopWidth),
      right: width - pixels(css.borderRightWidth), bottom: height - pixels(css.borderBottomWidth)
    };
  }
  return { left: 0, top: 0, right: width, bottom: height };
}

/** Splits the two radii at the outer CSS level, keeping spaces inside calc(). */
function radiusParts(value: string) {
  let depth = 0;
  for (let index = 0; index < value.length; index++) {
    const character = value[index];
    if (character === '(') depth++;
    if (character === ')') depth--;
    if (character === ' ' && depth === 0) {
      return [value.slice(0, index), value.slice(index + 1).trim()] as const;
    }
  }
  return [value, value] as const;
}

/** Resolves percentage and calculated radii against the used border-box dimension. */
function radiusLength(view: BrowserWindow, value: string, dimension: number) {
  const length = numericLength.exec(value);
  if (length) {
    const number = Number(length[1]);
    return length[2] === '%' ? number * dimension / 100 : number;
  }
  try {
    const sum = view.CSSNumericValue?.parse(value).toSum('px', 'percent');
    if (!sum) return 0;

    let pixels = 0;
    for (const term of Array.from(sum.values)) {
      if (term instanceof view.CSSUnitValue) {
        pixels += term.unit === 'percent' ? term.value * dimension / 100 : term.value;
      }
    }
    return Math.max(0, pixels);
  }
  catch {
    return 0;
  }
}

/** Normalizes overlapping radii using the dimensions of the box they round. */
function fitRadii(radii: DrawerClipRadii, width: number, height: number): DrawerClipRadii {
  const [a, b, c, d] = radii;
  const factor = Math.min(
    1,
    width / (a.x + b.x || width), width / (d.x + c.x || width),
    height / (a.y + d.y || height), height / (b.y + c.y || height)
  );
  /** Applies the same CSS corner scale to both axes. */
  const fit = ({ x, y }: PopupPlanePoint) => ({ x: x * factor, y: y * factor });
  return [fit(a), fit(b), fit(c), fit(d)];
}

/** Shapes the overflow edge using the rounded border and its inward or outward offset. */
export function overflowRadii(
  view: BrowserWindow,
  css: CSSStyleDeclaration,
  box: DrawerClipBox,
  width: number,
  height: number
): DrawerClipRadii {
  const radii = fitRadii([
    read(css.borderTopLeftRadius), read(css.borderTopRightRadius),
    read(css.borderBottomRightRadius), read(css.borderBottomLeftRadius)
  ], width, height);
  const [a, b, c, d] = radii;
  return fitRadii([
    adjust(a, -box.left, -box.top), adjust(b, box.right - width, -box.top),
    adjust(c, box.right - width, box.bottom - height), adjust(d, -box.left, box.bottom - height)
  ], box.right - box.left, box.bottom - box.top);

  /** Converts one CSS corner to horizontal and vertical radii. */
  function read(value: string) {
    const [x, y] = radiusParts(value);
    return { x: radiusLength(view, x, width), y: radiusLength(view, y, height) };
  }

  /** Offsets the edge while keeping small corners from becoming disproportionately rounded. */
  function adjust(radius: PopupPlanePoint, dx: number, dy: number) {
    return { x: spread(radius.x, dx), y: spread(radius.y, dy) };
  }

  /** Applies the CSS outer-shadow spread curve when the overflow edge is outside the border. */
  function spread(radius: number, offset: number) {
    if (offset <= 0 || radius >= offset) return Math.max(0, radius + offset);

    return radius + offset * (1 + (radius / offset - 1) ** 3);
  }
}
