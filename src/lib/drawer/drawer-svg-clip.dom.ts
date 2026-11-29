// Reads local SVG silhouettes in the ancestor's reference box before the Drawer projects them.
import type { PopupPlanePoint } from '../popup/popup-plane.engine';
import type { DrawerWindow } from './drawer-clip-plane.dom';
import {
  drawerClipCorners,
  sampleDrawerClipContours,
  type DrawerClipBox,
  type DrawerClipOutline
} from './drawer-overflow.engine';

interface ClipGeometry {
  node: SVGGeometryElement;
  matrix: DOMMatrix;
  evenOdd: boolean;
}

type ProjectPoint = (point: PopupPlanePoint) => PopupPlanePoint | undefined;

/** Resolves computed fragment URLs in the element's tree without loading external resources. */
export function findDrawerSVGClip(node: HTMLElement, view: DrawerWindow, value: string) {
  if (!value.startsWith('url("') || !value.endsWith('")')) return;

  const url = value.slice(5, -2).replace(/\\(["\\])/g, '$1');
  const hash = url.indexOf('#');
  if (hash === -1) return;

  const documentURL = node.ownerDocument.URL.split('#')[0];
  if (hash > 0 && url.slice(0, hash) !== documentURL) return;

  const root = node.getRootNode();
  if (!(root instanceof view.Document || root instanceof view.DocumentFragment)) return;

  const id = fragmentId(url.slice(hash + 1));
  const resource = root.getElementById(id);
  if (resource instanceof view.SVGClipPathElement) return resource;
}

/** Leaves malformed percent escapes available as literal characters in local SVG IDs. */
function fragmentId(fragment: string) {
  try {
    return decodeURIComponent(fragment);
  }
  catch {
    return fragment;
  }
}

/** Projects supported SVG geometries when the native affine clip cannot cover their full region. */
export function readDrawerSVGClipOutlines(
  view: DrawerWindow,
  resource: SVGClipPathElement,
  border: DrawerClipBox,
  project: ProjectPoint,
  affine: boolean
) {
  const shapes = readClipGeometry(view, resource);
  if (!shapes) return;

  const normalized = resource.clipPathUnits.baseVal
    === view.SVGUnitTypes.SVG_UNIT_TYPE_OBJECTBOUNDINGBOX;
  const scaleX = normalized ? border.right - border.left : 1;
  const scaleY = normalized ? border.bottom - border.top : 1;
  const outlines: DrawerClipOutline[] = [];
  if (affine && shapes.every(isWithinBorder)) return;

  for (const { node, matrix, evenOdd } of shapes) {
    const contours = readContours(view, node, point => toAncestor(matrix, point));
    if (!contours) return;

    const projected: PopupPlanePoint[][] = [];
    for (const contour of contours) {
      const points = contour.map(project);
      if (!points.every(point => point !== undefined)) return;

      projected.push(points);
    }
    outlines.push({ contours: projected, evenOdd });
  }
  return outlines;

  /** Applies objectBoundingBox after the clipPath and shape transforms. */
  function toAncestor(matrix: DOMMatrix, { x, y }: PopupPlanePoint) {
    return {
      x: (matrix.a * x + matrix.c * y + matrix.e) * scaleX,
      y: (matrix.b * x + matrix.d * y + matrix.f) * scaleY
    };
  }

  /** Keeps affine clips on the exact native path when their geometry fits the reference box. */
  function isWithinBorder({ node, matrix }: ClipGeometry) {
    const { x, y, width, height } = node.getBBox();
    const bounds = { left: x, top: y, right: x + width, bottom: y + height };
    return drawerClipCorners(bounds).map(point => toAncestor(matrix, point)).every(point =>
      point.x >= border.left && point.x <= border.right
      && point.y >= border.top && point.y <= border.bottom);
  }
}

/** Reads consecutive geometry without inheriting the definition's own SVG viewport or placement. */
function readClipGeometry(view: DrawerWindow, resource: SVGClipPathElement) {
  const resourceStyle = view.getComputedStyle(resource);
  if (resourceStyle.clipPath !== 'none') return;

  const owner = getDefinitionPlane(view, resource);
  if (!owner || !isInvertible(owner)) return;

  const inverse = owner.inverse();
  const shapes: ClipGeometry[] = [];
  for (const node of resource.children) {
    const style = view.getComputedStyle(node);
    if (style.display === 'none' || style.visibility !== 'visible') continue;

    if (!(node instanceof view.SVGGraphicsElement)) continue;
    // A child may be a text, a use, or a clip of its own. Preserve the native affine fallback.
    if (!(node instanceof view.SVGGeometryElement) || style.clipPath !== 'none') return;

    const matrix = node.getCTM();
    if (!matrix) return;
    if (!isInvertible(matrix)) continue;

    shapes.push({ node, matrix: inverse.multiply(matrix), evenOdd: style.clipRule === 'evenodd' });
  }
  return shapes;
}

/** Finds the plane before the clipPath's own transform is applied. */
function getDefinitionPlane(view: DrawerWindow, resource: SVGClipPathElement) {
  for (let parent = resource.parentElement; parent; parent = parent.parentElement) {
    if (parent instanceof view.SVGGraphicsElement) return parent.getCTM();
  }
}

/** Guards singular SVG coordinate systems before inverting them. */
function isInvertible({ a, b, c, d }: DOMMatrix) {
  const determinant = a * d - b * c;
  return Number.isFinite(determinant) && determinant !== 0;
}

/** Retains exact polygon vertices and samples native curves and compound paths. */
function readContours(
  view: DrawerWindow,
  node: SVGGeometryElement,
  transform: (point: PopupPlanePoint) => PopupPlanePoint
) {
  if (node instanceof view.SVGPolygonElement || node instanceof view.SVGPolylineElement) {
    const vertices = node.animatedPoints;
    if (vertices.numberOfItems < 3) return [];

    const points = Array.from({ length: vertices.numberOfItems }, (_, index) =>
      transform(vertices.getItem(index)));
    return [points];
  }

  try {
    const length = node.getTotalLength();
    if (!(length > 0)) return [];

    return sampleDrawerClipContours(progress => {
      const point = node.getPointAtLength(length * progress);
      return transform(point);
    });
  }
  catch (error) {
    // Browsers can expose a geometry node whose CSS path is currently non-renderable.
    if (!(error instanceof view.DOMException && error.name === 'InvalidStateError')) throw error;
  }
}
