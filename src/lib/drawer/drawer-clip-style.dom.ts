// Intersects clips in the dialog's coordinate space without adding wrappers around public content.
import type { PopupPlanePoint } from '../popup/popup-plane.engine';
import type { DrawerWindow } from './drawer-clip-plane.dom';
import { drawerReferenceBox, overflowRadii } from './drawer-overflow.dom';
import {
  roundedDrawerClipCorners,
  type DrawerClipBox,
  type DrawerClipOutline
} from './drawer-overflow.engine';

const svgNamespace = 'http://www.w3.org/2000/svg';
const geometryBox = /\b(?:border|padding|content|margin|fill|stroke|view)-box\b/;
let clipId = 0;

type Affine = readonly [number, number, number, number, number, number];
export type DrawerAuthoredClip = { url: string; } | { points: PopupPlanePoint[]; }
  | { shape: string; reference: DrawerClipBox; };

export type DrawerClipLayer = { points: readonly PopupPlanePoint[]; }
  | { outlines: readonly DrawerClipOutline[]; }
  | { value: string; extent: DrawerClipBox; viewBox?: string; transform?: string; };

export interface DrawerClipping {
  overflow?: readonly PopupPlanePoint[];
  layers: readonly DrawerClipLayer[];
}

/** Resolves a CSS clip in the source element's border coordinates. */
export function readDrawerAuthoredClip(
  view: DrawerWindow,
  css: CSSStyleDeclaration,
  width: number,
  height: number
): DrawerAuthoredClip | undefined {
  const value = css.clipPath;
  if (!value || value === 'none') return;
  if (value.startsWith('url(')) return { url: value };

  const box = value.match(geometryBox)?.[0] ?? 'border-box';
  const reference = drawerReferenceBox(css, width, height, box);
  const shape = value.replace(geometryBox, '').trim();
  if (shape) return { shape, reference };

  const radii = overflowRadii(view, css, reference, width, height);
  return { points: roundedDrawerClipCorners(reference, radii) };
}

/** Lets the browser resolve native shapes in their original reference box. */
export function drawerCSSClipLayer(
  clip: DrawerAuthoredClip,
  border: DrawerClipBox,
  coverage: DrawerClipBox,
  affine?: Affine
): DrawerClipLayer {
  if ('points' in clip) return clip;
  if ('url' in clip) {
    return {
      value: clip.url,
      extent: border,
      transform: affine && svgMatrix(affine, 0, 0)
    };
  }

  const { left, top, right, bottom } = clip.reference;
  return {
    value: `${clip.shape} view-box`,
    viewBox: `0 0 ${right - left} ${bottom - top}`,
    extent: {
      left: coverage.left - left,
      top: coverage.top - top,
      right: coverage.right - left,
      bottom: coverage.bottom - top
    },
    transform: affine ? svgMatrix(affine, left, top) : `translate(${left} ${top})`
  };
}

/** Translates the reference-box origin before transforming it into dialog coordinates. */
function svgMatrix([a, b, c, d, e, f]: Affine, left: number, top: number) {
  return `matrix(${[a, b, c, d, e + a * left + c * top, f + b * left + d * top].join(' ')})`;
}

/** Creates SVG clip definitions only when CSS on a single element cannot express the clip. */
export function createDrawerClipStyle(dialog: HTMLDialogElement) {
  const definitions: ReturnType<typeof createDefinition>[] = [];
  return { paint, clear };

  /** Sends a single polygon to CSS and intersects general shapes through chained clip paths. */
  function paint({ overflow, layers }: DrawerClipping) {
    const stack = overflow ? [{ points: overflow }, ...layers] : layers;
    const [first] = stack;
    if (!first || stack.length === 1 && 'points' in first) {
      clear();
      if (first) return `polygon(${first.points.map(cssPoint).join(',')})`;
      return;
    }

    let previous: string | undefined;
    for (const [index, layer] of stack.entries()) {
      const definition = definitions[index] ?? createDefinition(dialog.ownerDocument);
      definitions[index] = definition;
      paintDefinition(definition, layer, previous);
      if (definition.svg.parentNode !== dialog) dialog.append(definition.svg);
      previous = definition.url;
    }

    releaseAfter(stack.length);
    return previous;
  }

  /** Removes definitions when the Drawer is closed or returns to native CSS. */
  function clear() {
    releaseAfter(0);
  }

  /** Releases layers no longer resolved from the live ancestors. */
  function releaseAfter(index: number) {
    for (const { svg } of definitions.splice(index)) svg.remove();
  }
}

/** Preserves each basic shape's reference viewport while intersecting it with previous layers. */
function paintDefinition(
  definition: ReturnType<typeof createDefinition>,
  layer: DrawerClipLayer,
  previous: string | undefined
) {
  const { svg, clip, rect } = definition;
  if (previous) clip.setAttribute('clip-path', previous);
  else clip.removeAttribute('clip-path');

  if ('value' in layer) {
    if (layer.viewBox) svg.setAttribute('viewBox', layer.viewBox);
    else svg.removeAttribute('viewBox');
    if (layer.transform) rect.setAttribute('transform', layer.transform);
    else rect.removeAttribute('transform');

    setRect(rect, layer.extent);
    rect.style.clipPath = layer.value;
    if (rect.parentNode !== clip) clip.replaceChildren(rect);
    return;
  }

  svg.removeAttribute('viewBox');
  const outlines = 'points' in layer
    ? [{ contours: [layer.points], evenOdd: false }]
    : layer.outlines;
  paintOutlines(definition, outlines);
}

/** Preserves each shape's winding rule and lets SVG union the child silhouettes. */
function paintOutlines(
  { clip, paths }: ReturnType<typeof createDefinition>,
  outlines: readonly DrawerClipOutline[]
) {
  for (const [index, outline] of outlines.entries()) {
    const path = paths[index] ?? clip.ownerDocument.createElementNS(svgNamespace, 'path');
    paths[index] = path;
    path.setAttribute('clip-rule', outline.evenOdd ? 'evenodd' : 'nonzero');
    path.setAttribute('d', outline.contours.map(svgContour).join(' '));
  }
  paths.length = outlines.length;
  if (clip.childElementCount !== paths.length || paths[0]?.parentNode !== clip) {
    clip.replaceChildren(...paths);
  }
}

/** Sets the rectangle in the source reference box's units. */
function setRect(rect: SVGRectElement, box: DrawerClipBox) {
  rect.setAttribute('x', String(box.left));
  rect.setAttribute('y', String(box.top));
  rect.setAttribute('width', String(box.right - box.left));
  rect.setAttribute('height', String(box.bottom - box.top));
}

/** Allocates one scoped clipping resource with an independent percentage reference box. */
function createDefinition(document: Document) {
  const id = `ant-drawer-clip-${++clipId}`;
  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  svg.style.pointerEvents = 'none';

  const defs = document.createElementNS(svgNamespace, 'defs');
  const clip = document.createElementNS(svgNamespace, 'clipPath');
  const paths: SVGPathElement[] = [];
  const rect = document.createElementNS(svgNamespace, 'rect');
  clip.id = id;
  defs.append(clip);
  svg.append(defs);
  return { svg, clip, paths, rect, url: `url(#${id})` };
}

/** Formats a polygon point in CSS pixel units. */
function cssPoint({ x, y }: PopupPlanePoint) {
  return `${Number(x.toFixed(4))}px ${Number(y.toFixed(4))}px`;
}

/** Keeps each contour closed so an even-odd path can retain holes. */
function svgContour(points: readonly PopupPlanePoint[]) {
  const pairs = points.map(({ x, y }) => `${Number(x.toFixed(4))},${Number(y.toFixed(4))}`);
  return `M${pairs.join(' L')} Z`;
}
