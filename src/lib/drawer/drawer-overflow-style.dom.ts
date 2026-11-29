// Paints a viewport clip on the native dialog while keeping any clip authored on the root.
import type { PopupPlanePoint } from '../popup/popup-plane.engine';
import { drawerReferenceBox, overflowRadii } from './drawer-overflow.dom';
import { roundedDrawerClipCorners, type DrawerClipBox } from './drawer-overflow.engine';

const svgNamespace = 'http://www.w3.org/2000/svg';
const geometryBox = /\b(?:border|padding|content|margin|fill|stroke|view)-box\b/;
let clipId = 0;

type AuthoredClip = { url: string; } | { outline: PopupPlanePoint[]; }
  | { shape: string; reference: DrawerClipBox; };

export interface DrawerOverflowStyle {
  points: readonly PopupPlanePoint[];
  authored: AuthoredClip | undefined;
  width: number;
  height: number;
}

/** Resolves the author's clip against the HTML root before painting it on an SVG shape. */
export function readDrawerAuthoredClip(
  view: NonNullable<Document['defaultView']>,
  css: CSSStyleDeclaration,
  width: number,
  height: number
): AuthoredClip | undefined {
  const value = css.clipPath;
  if (!value || value === 'none') return;
  if (value.startsWith('url(')) return { url: value };

  const box = value.match(geometryBox)?.[0] ?? 'border-box';
  const reference = drawerReferenceBox(css, width, height, box);
  const shape = value.replace(geometryBox, '').trim();
  if (shape) return { shape, reference };

  const radii = overflowRadii(view, css, reference, width, height);
  return { outline: roundedDrawerClipCorners(reference, radii) };
}

/** Creates SVG clip definitions only when the author's root clip must also be applied. */
export function createDrawerOverflowStyle(dialog: HTMLDialogElement) {
  let definition: ReturnType<typeof createDefinition> | undefined;
  return { paint, clear };

  /** Writes an ordinary polygon, or combines the polygon and the original root clip in SVG. */
  function paint(clip: DrawerOverflowStyle | undefined) {
    if (!clip?.authored) {
      clear();
      if (clip) return `polygon(${clip.points.map(cssPoint).join(',')})`;
      return;
    }

    definition ??= createDefinition(dialog.ownerDocument);
    const { svg, boundary, url } = definition;
    boundary.setAttribute('points', clip.points.map(svgPoint).join(' '));
    paintAuthor(definition, clip, clip.authored);
    if (svg.parentNode !== dialog) dialog.append(svg);
    return url;
  }

  /** Removes the resource from the live dialog when it stops projecting a combined clip. */
  function clear() {
    definition?.svg.remove();
  }
}

/** Keeps shape percentages relative to the author's box while allowing the outline to extend. */
function paintAuthor(
  definition: ReturnType<typeof createDefinition>,
  clip: DrawerOverflowStyle,
  authored: AuthoredClip
) {
  const { combined, rect, outline, svg } = definition;
  if ('outline' in authored) {
    outline.setAttribute('points', authored.outline.map(svgPoint).join(' '));
    combined.replaceChildren(outline);
    return;
  }

  combined.replaceChildren(rect);
  if ('url' in authored) {
    svg.removeAttribute('viewBox');
    rect.removeAttribute('transform');
    setRect(rect, { left: 0, top: 0, right: clip.width, bottom: clip.height });
    rect.style.clipPath = authored.url;
    return;
  }

  const { left, top, right, bottom } = authored.reference;
  svg.setAttribute('viewBox', `0 0 ${right - left} ${bottom - top}`);
  rect.setAttribute('transform', `translate(${left} ${top})`);
  const xs = clip.points.map(point => point.x);
  const ys = clip.points.map(point => point.y);
  setRect(rect, {
    left: Math.min(...xs) - left, top: Math.min(...ys) - top,
    right: Math.max(...xs) - left, bottom: Math.max(...ys) - top
  });
  rect.style.clipPath = `${authored.shape} view-box`;
}

/** Sets the SVG rectangle in the same geometric units as the author clip. */
function setRect(rect: SVGRectElement, box: DrawerClipBox) {
  rect.setAttribute('x', String(box.left));
  rect.setAttribute('y', String(box.top));
  rect.setAttribute('width', String(box.right - box.left));
  rect.setAttribute('height', String(box.bottom - box.top));
}

/** References two nested clip paths to intersect the author shape with the projected scrollport. */
function createDefinition(document: Document) {
  const id = `ant-drawer-overflow-${++clipId}`;
  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  svg.style.pointerEvents = 'none';

  const defs = document.createElementNS(svgNamespace, 'defs');
  const overflow = document.createElementNS(svgNamespace, 'clipPath');
  const combined = document.createElementNS(svgNamespace, 'clipPath');
  const boundary = document.createElementNS(svgNamespace, 'polygon');
  const outline = document.createElementNS(svgNamespace, 'polygon');
  const rect = document.createElementNS(svgNamespace, 'rect');
  overflow.id = `${id}-boundary`;
  combined.id = id;
  combined.setAttribute('clip-path', `url(#${overflow.id})`);
  overflow.append(boundary);
  defs.append(overflow, combined);
  svg.append(defs);
  return { svg, boundary, combined, outline, rect, url: `url(#${id})` };
}

/** Builds a stable coordinate for the CSS polygon, also used to detect geometry changes. */
export function cssPoint({ x, y }: PopupPlanePoint) {
  return `${Number(x.toFixed(4))}px ${Number(y.toFixed(4))}px`;
}

/** Serializes a point in the dialog's unscaled SVG user coordinate system. */
function svgPoint({ x, y }: PopupPlanePoint) {
  return `${Number(x.toFixed(4))},${Number(y.toFixed(4))}`;
}
