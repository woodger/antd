// Resolves local SVG clipping trees in their target coordinate spaces before projection.
import type { PopupPlanePoint } from '../popup/popup-plane.engine';
import type { DialogWindow } from './dialog-clip-plane.dom';
import { createDialogClipShapeReader } from './dialog-clip-shape.dom';
import { createInstanceProbe } from './dialog-svg-instance.dom';
import {
  dialogClipBounds,
  dialogClipCorners,
  roundedDialogClipCorners,
  sampleDialogClipContours,
  type DialogClipBox,
  type DialogClipOutline,
  type DialogClipOutlineGroup
} from './dialog-overflow.engine';

interface ClipSpace {
  box: DialogClipBox;
  matrix: DOMMatrix;
}

interface ClipTarget {
  element: SVGGraphicsElement;
  matrix: DOMMatrix;
}

interface ClipGeometry {
  node: SVGGeometryElement;
  matrix: DOMMatrix;
  instanceBox?: DialogClipBox;
  cornerRadius?: PopupPlanePoint;
  evenOdd: boolean;
  targets: readonly ClipTarget[];
}

type ProjectPoint = (point: PopupPlanePoint) => PopupPlanePoint | undefined;
const geometryBox = /\b(?:border|padding|content|margin|fill|stroke|view)-box\b/;

/** Resolves a computed SVG clip URL in the element's tree. */
export function findDialogSVGClip(node: Element, view: DialogWindow, value: string) {
  const reference = findFragment(node, view, clipURL(value));
  if (reference instanceof view.SVGClipPathElement) return reference;
  return reference === undefined ? undefined : null;
}

/** Reads the CSSOM serialization rather than interpreting the author's CSS string. */
function clipURL(value: string) {
  if (value.startsWith('url("') && value.endsWith('")')) {
    return value.slice(5, -2).replace(/\\(["\\])/g, '$1');
  }
}

/** Keeps missing local references distinct from resources that require browser resolution. */
function findFragment(node: Element, view: DialogWindow, reference: string | undefined) {
  if (!reference) return;
  const id = readFragment(node, view, reference);
  if (id === undefined) return;

  const root = node.getRootNode();
  if (!(root instanceof view.Document || root instanceof view.DocumentFragment)) return;

  return root.getElementById(id);
}

/** Resolves SVG href values under the applicable base without loading a resource. */
function readFragment(node: Element, view: DialogWindow, reference: string) {
  let fragment = reference;
  if (!fragment.startsWith('#')) {
    const source = parseURL(view, reference, node.baseURI);
    if (!source) return;
    const hash = source.hash;
    source.hash = '';
    if (!hash || source.href !== node.ownerDocument.URL.split('#')[0]) return;
    fragment = hash;
  }

  const id = fragment.slice(1);
  try {
    return decodeURIComponent(id);
  }
  catch {
    return id;
  }
}

/** Handles invalid or opaque SVG URL values at the reference boundary. */
function parseURL(view: DialogWindow, reference: string, base: string) {
  try {
    const url = new view.URL(reference, base);
    return url;
  }
  catch {
    return undefined;
  }
}

/** Projects local geometry while retaining each nested clip's reference box and scope. */
export function createDialogSVGClipReader(view: DialogWindow, dialog: HTMLDialogElement) {
  let measureInstance: ReturnType<typeof createInstanceProbe>;
  const identity = new view.DOMMatrix();
  let readShape: ReturnType<typeof createDialogClipShapeReader> | undefined;
  const measuredShapes = new WeakMap<Element, {
    key: string;
    outline: ReturnType<ReturnType<typeof createDialogClipShapeReader>>;
  }>();
  return read;

  /** Keeps native affine clipping when every SVG silhouette fits the ancestor's border box. */
  function read(
    resource: SVGClipPathElement,
    url: string,
    border: DialogClipBox,
    project: ProjectPoint,
    affine: boolean
  ) {
    const active = new Set<SVGClipPathElement>();
    return readGroup(resource, { box: border, matrix: identity }, affine) ?? undefined;

    /** A cyclic local reference discards that link, preserving the acyclic part of the clip. */
    function readGroup(
      clip: SVGClipPathElement,
      space: ClipSpace,
      keepNative = false
    ): DialogClipOutlineGroup | null | undefined {
      if (active.has(clip)) return null;

      const matrix = definitionMapping(view, clip, space);
      if (!matrix) return;
      const shapes = readClipGeometry(view, clip, matrix);
      if (!shapes) return;
      if (keepNative && shapes.every(shape => isWithinBorder(shape, border))) return;

      active.add(clip);
      try {
        const nested = readNestedClip(clip, view.getComputedStyle(clip).clipPath, space);
        if (nested === undefined) return;

        // Only an isolated shape exposes its own outline through the complete resource.
        if (clip === resource && !nested && shapes.length === 1 && !affine) {
          measureSingleInstance(shapes[0]);
        }

        const outlines: DialogClipOutline[] = [];
        for (const shape of shapes) {
          const outline = readOutline(shape);
          if (!outline) return;
          outlines.push(outline);
        }
        return nested ? { outlines, clips: [nested] } : { outlines };
      }
      finally {
        active.delete(clip);
      }
    }

    /** Resolve ambiguous sides and CSS corner expressions in the browser's actual use tree. */
    function measureSingleInstance(shape: ClipGeometry) {
      const rectangle = shape.node instanceof view.SVGRectElement;
      const ambiguousEllipse = shape.node instanceof view.SVGEllipseElement && !shape.instanceBox;
      if (!rectangle && !ambiguousEllipse) return;

      const use = shape.targets.find(({ element }) => element instanceof view.SVGUseElement);
      if (!use || !isInvertible(shape.matrix)) return;
      if (shape.targets.some(({ element }) => view.getComputedStyle(element).clipPath !== 'none')) {
        return;
      }

      // The probe has the ancestor's border box. Any truncation would bias the measured radii.
      const corners = dialogClipCorners(geometryBounds(use.element));
      const envelope = corners.map(point => mapPoint(use.matrix, point));
      if (envelope.some(({ x, y }) => x < 0 || y < 0 || x > border.right || y > border.bottom)) {
        return;
      }

      const inverse = shape.matrix.inverse();
      const bounds = shape.instanceBox ?? dialogClipBounds(
        envelope.map(point => mapPoint(inverse, point))
      );
      if (!bounds) return;

      measureInstance ??= createInstanceProbe(view, dialog);
      const measured = measureInstance?.({
        url,
        border,
        inverse,
        bounds,
        rectangle,
        knownBox: shape.instanceBox
      });
      if (measured) {
        shape.instanceBox = measured.instanceBox;
        shape.cornerRadius = measured.cornerRadius;
      }
    }

    /** Projects the raw shape and intersects clips on both the source geometry and its use. */
    function readOutline(shape: ClipGeometry): DialogClipOutline | undefined {
      const contours = readContours(view, shape);
      if (!contours) return;

      const projected = projectContours(contours, project);
      if (!projected) return;

      const clips: DialogClipOutlineGroup[] = [];
      for (const { element, matrix } of shape.targets) {
        const value = view.getComputedStyle(element).clipPath;
        if (value === 'none') continue;

        const box = element === shape.node && shape.instanceBox
          ? shape.instanceBox : geometryBounds(element);
        const nested = readNestedClip(element, value, { box, matrix });
        if (nested === undefined) return;
        if (nested) clips.push(nested);
      }
      return clips.length
        ? { contours: projected, evenOdd: shape.evenOdd, clips }
        : { contours: projected, evenOdd: shape.evenOdd };
    }

    /** Local SVG links keep their caller's coordinate space; CSS shapes use its reference box. */
    function readNestedClip(
      owner: SVGElement,
      value: string,
      space: ClipSpace
    ): DialogClipOutlineGroup | null | undefined {
      if (value === 'none') return null;
      if (value.startsWith('url(')) {
        const resource = findDialogSVGClip(owner, view, value);
        if (!resource) return resource;
        return readGroup(resource, space);
      }

      const shape = value.replace(geometryBox, '').trim();
      const boxName = value.match(geometryBox)?.[0];
      const bounds = cssReferenceBox(view, owner, boxName, space.box);
      if (!bounds) return;

      const outline = shape
        ? measureShape(owner, shape, bounds, space.matrix)
        : { contours: [dialogClipCorners(bounds)], evenOdd: false };
      if (!outline) return;

      const mapped = outline.contours.map(contour =>
        contour.map(point => mapPoint(space.matrix, point)));
      const contours = projectContours(mapped, project);
      if (contours) return { outlines: [{ contours, evenOdd: outline.evenOdd }] };
    }
  }

  /** Samples normalized SVG lengths at their CSS pixel scale and reuses the local contour. */
  function measureShape(owner: SVGElement, shape: string, box: DialogClipBox, matrix: DOMMatrix) {
    const { left, top, right, bottom } = box;
    const width = right - left;
    const height = bottom - top;
    const scale = Math.max(1, Math.min(4096,
      Math.max(Math.hypot(matrix.a, matrix.b), Math.hypot(matrix.c, matrix.d))));
    const key = `${width}:${height}:${scale}:${shape}`;
    let measurement = measuredShapes.get(owner);
    if (measurement?.key !== key) {
      readShape ??= createDialogClipShapeReader(view.document);
      measurement = { key, outline: readShape(shape, width, height, scale) };
      measuredShapes.set(owner, measurement);
    }

    const outline = measurement.outline;
    if (!outline) return;
    const contours = outline.contours.map(contour =>
      contour.map(({ x, y }) => ({ x: x + left, y: y + top })));
    return { contours, evenOdd: outline.evenOdd };
  }
}

/** Rejects a contour that crosses the projection's perspective horizon. */
function projectContours(contours: readonly (readonly PopupPlanePoint[])[], project: ProjectPoint) {
  const result: PopupPlanePoint[][] = [];
  for (const contour of contours) {
    const points = contour.map(project);
    if (!points.every(point => point !== undefined)) return;
    result.push(points);
  }
  return result;
}

/** Preserves browser clipping for a silhouette contained in the native affine rectangle. */
function isWithinBorder({ node, matrix, instanceBox }: ClipGeometry, border: DialogClipBox) {
  const corners = dialogClipCorners(instanceBox ?? geometryBounds(node));
  return corners.map(point => mapPoint(matrix, point)).every(point =>
    point.x >= border.left && point.x <= border.right
    && point.y >= border.top && point.y <= border.bottom);
}

/** Reads the local fill box that SVG URL clips use for objectBoundingBox. */
function geometryBounds(node: SVGGraphicsElement): DialogClipBox {
  const { x, y, width, height } = node.getBBox();
  return { left: x, top: y, right: x + width, bottom: y + height };
}

/** Resolves basic-shape boxes that have an available SVG fill or viewport geometry. */
function cssReferenceBox(
  view: DialogWindow,
  owner: SVGElement,
  name: string | undefined,
  bounds: DialogClipBox
) {
  if (name === 'view-box') return viewportBox(view, owner);
  if ((name === 'stroke-box' || name === 'border-box' || name === 'margin-box')
    && view.getComputedStyle(owner).stroke !== 'none') return;
  return bounds;
}

/** Resolves child coordinates in the box before applying the clipPath transform. */
function definitionMapping(view: DialogWindow, clip: SVGClipPathElement, space: ClipSpace) {
  const owner = getDefinitionPlane(view, clip);
  if (!owner || !isInvertible(owner)) return;

  const inverse = owner.inverse();
  if (clip.clipPathUnits.baseVal !== view.SVGUnitTypes.SVG_UNIT_TYPE_OBJECTBOUNDINGBOX) {
    return space.matrix.multiply(inverse);
  }

  const { left, top, right, bottom } = space.box;
  const box = new view.DOMMatrix([right - left, 0, 0, bottom - top, left, top]);
  const transform = readResourceTransform(view, clip);
  if (!transform || !isInvertible(transform)) {
    // A motion path can hide the resource's local transform from CSSOM. Keep the measured CTM.
    return space.matrix.multiply(box).multiply(inverse);
  }
  return space.matrix.multiply(transform).multiply(box).multiply(transform.inverse()).multiply(inverse);
}

/** Reads the resource transform needed to separate it from the child's measured CTM. */
function readResourceTransform(view: DialogWindow, clip: SVGClipPathElement) {
  const style = view.getComputedStyle(clip);
  if (style.offsetPath && style.offsetPath !== 'none') return;

  const authored = new view.DOMMatrix(style.transform === 'none' ? undefined : style.transform);
  if (!authored.is2D) return;
  const box = style.transformBox === 'view-box' ? viewportBox(view, clip) : undefined;
  const individual = readIndividualTransform(view, style, box);
  if (!individual) return;

  const matrix = individual.multiply(authored);
  if (matrix.isIdentity) return matrix;

  const origin = style.transformOrigin.split(' ');
  const x = readSVGLength(origin[0], box && box.right - box.left);
  const y = readSVGLength(origin[1], box && box.bottom - box.top);
  if (x === undefined || y === undefined) return;

  const translate = new view.DOMMatrix([1, 0, 0, 1, x, y]);
  return translate.multiply(matrix).translate(-x, -y);
}

/** Composes the CSS individual transforms in their specified translation, rotation, scale order. */
function readIndividualTransform(view: DialogWindow, style: CSSStyleDeclaration, box?: DialogClipBox) {
  const [tx = '0px', ty = '0px', tz = '0px'] = transformValues(style.translate);
  const x = readSVGLength(tx, box && box.right - box.left);
  const y = readSVGLength(ty, box && box.bottom - box.top);
  if (x === undefined || y === undefined || readSVGLength(tz) !== 0) return;

  const rotation = transformValues(style.rotate);
  if (rotation[0] === 'z') rotation.shift();
  if (rotation.length > 1) return;
  const angle = rotation[0] ?? '0deg';

  const [sx = '1', sy = sx, sz = '1'] = transformValues(style.scale);
  if (Number(sz) !== 1) return;

  const matrix = new view.DOMMatrix(
    `translate(${x}px,${y}px) rotate(${angle}) scale(${sx},${sy})`
  );
  return matrix;
}

/** Removes the computed identity keyword before reading CSS transform components. */
function transformValues(value: string) {
  return value && value !== 'none' ? value.split(' ') : [];
}

/** Reads all visible shapes; opaque SVG children leave the resource to the native fallback. */
function readClipGeometry(view: DialogWindow, resource: SVGClipPathElement, map: DOMMatrix) {
  const shapes: ClipGeometry[] = [];
  for (const element of resource.children) {
    if (!(element instanceof view.SVGGraphicsElement)) continue;
    const style = view.getComputedStyle(element);
    if (style.display === 'none') continue;

    const raw = element.getCTM();
    if (!raw) return;
    if (!isInvertible(raw)) continue;

    const matrix = map.multiply(raw);
    if (element instanceof view.SVGUseElement) {
      const reused = readUseGeometry(view, element, style, matrix);
      if (reused === undefined) return;
      if (reused) shapes.push(reused);
    }
    else if (style.visibility === 'visible') {
      if (!(element instanceof view.SVGGeometryElement)) return;
      shapes.push({
        node: element, matrix, evenOdd: style.clipRule === 'evenodd', targets: [{ element, matrix }]
      });
    }
  }
  return shapes;
}

/** Resolves a directly reused shape without inheriting the original definition's placement. */
function readUseGeometry(
  view: DialogWindow,
  use: SVGUseElement,
  style: CSSStyleDeclaration,
  matrix: DOMMatrix
): ClipGeometry | null | undefined {
  const source = findFragment(use, view, use.href.animVal);
  if (!source) return source;
  if (!(source instanceof view.SVGGeometryElement)) return;

  const sourceStyle = view.getComputedStyle(source);
  const parentStyle = source.parentElement && view.getComputedStyle(source.parentElement);
  const visibility = instanceStyle(source, sourceStyle, parentStyle, style, 'visibility');
  if (sourceStyle.display === 'none' || visibility !== 'visible') return null;

  const owner = getDefinitionPlane(view, source);
  const measured = source.getCTM();
  if (!owner || !measured || !isInvertible(owner)) return;

  const viewport = viewportBox(view, use);
  const x = readSVGLength(style.getPropertyValue('x'), viewport && viewport.right - viewport.left);
  const y = readSVGLength(style.getPropertyValue('y'), viewport && viewport.bottom - viewport.top);
  if (x === undefined || y === undefined) return;

  const useOffset = new view.DOMMatrix([1, 0, 0, 1, x, y]);
  const sourceToUse = useOffset.multiply(owner.inverse()).multiply(measured);
  const instance = matrix.multiply(sourceToUse);
  const instanceBox = readInstanceFillBox(view, use, source, sourceToUse);
  const cornerRadius = source instanceof view.SVGRectElement && instanceBox
    ? readInstanceRadius(source, sourceStyle, style, instanceBox, viewport) : undefined;
  const rule = instanceStyle(source, sourceStyle, parentStyle, style, 'clip-rule');
  return {
    node: source,
    matrix: instance,
    instanceBox,
    cornerRadius,
    evenOdd: rule === 'evenodd',
    targets: [{ element: source, matrix: instance }, { element: use, matrix }]
  };
}

/** Recovers the actual fill box of a rectangle, circle or ellipse from the bounds of its use. */
function readInstanceFillBox(
  view: DialogWindow,
  use: SVGUseElement,
  source: SVGGeometryElement,
  sourceToUse: DOMMatrix
) {
  const circular = source instanceof view.SVGCircleElement;
  const oval = circular || source instanceof view.SVGEllipseElement;
  if (!isInvertible(sourceToUse)) return;
  if (!oval && !(source instanceof view.SVGRectElement)) return;

  const bounds = use.getBBox();
  const size = recoverInstanceSize(sourceToUse, bounds, circular);
  if (!size) return;

  const { width, height } = size;
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 0 || height < 0) return;

  const center = mapPoint(sourceToUse.inverse(), {
    x: bounds.x + bounds.width / 2,
    y: bounds.y + bounds.height / 2
  });
  return {
    left: center.x - width / 2,
    top: center.y - height / 2,
    right: center.x + width / 2,
    bottom: center.y + height / 2
  };
}

/** SVG pairs an omitted radius with the other axis before clamping each to half its side. */
function readInstanceRadius(
  source: SVGRectElement,
  definition: CSSStyleDeclaration,
  use: CSSStyleDeclaration,
  box: DialogClipBox,
  viewport: DialogClipBox | undefined
) {
  const rx = readRadius('rx', viewport && viewport.right - viewport.left);
  const ry = readRadius('ry', viewport && viewport.bottom - viewport.top);
  const x = Math.min(rx ?? ry ?? 0, (box.right - box.left) / 2);
  const y = Math.min(ry ?? rx ?? 0, (box.bottom - box.top) / 2);
  if (x > 0 && y > 0) return { x, y };

  /** Bounds omit corner geometry. Direct variable references inherit from the use. */
  function readRadius(name: 'rx' | 'ry', basis?: number) {
    const declared = source.style.getPropertyValue(name);
    const variable = /^var\(\s*(--[\w-]+)\s*\)$/.exec(declared)?.[1];
    if (variable && !source.style.getPropertyValue(variable)) {
      const value = use.getPropertyValue(variable).trim();
      if (value === 'auto') return;
      const length = readSVGLength(value, basis);
      if (Number.isFinite(length)) return length;
    }

    return readSVGLength(definition.getPropertyValue(name), basis);
  }
}

/** Recovers the sides of the fill box from its transformed axis-aligned envelope. */
function recoverInstanceSize(sourceToUse: DOMMatrix, bounds: DOMRect, circular: boolean) {
  const a = Math.abs(sourceToUse.a);
  const b = Math.abs(sourceToUse.b);
  const c = Math.abs(sourceToUse.c);
  const d = Math.abs(sourceToUse.d);
  if (circular) {
    // Equal sides determine a circle even when both transformed axes see the same sum.
    const horizontalScale = a + c;
    const verticalScale = b + d;
    const diameter = horizontalScale >= verticalScale
      ? bounds.width / horizontalScale : bounds.height / verticalScale;
    return { width: diameter, height: diameter };
  }

  const determinant = a * d - b * c;
  // A bounding box cannot distinguish the two sides when their absolute projections coincide.
  if (Math.abs(determinant) <= Math.max(a * d, b * c) * 1e-7) {
    return;
  }

  const width = (d * bounds.width - c * bounds.height) / determinant;
  const height = (a * bounds.height - b * bounds.width) / determinant;
  return { width, height };
}

/** Retains explicit shape styles and takes inherited values from the use's context. */
function instanceStyle(
  source: SVGElement,
  own: CSSStyleDeclaration,
  parent: CSSStyleDeclaration | null,
  use: CSSStyleDeclaration,
  property: string
) {
  const value = own.getPropertyValue(property);
  if (source.hasAttribute(property) || source.style.getPropertyValue(property)
    || value !== parent?.getPropertyValue(property)) return value;
  return use.getPropertyValue(property);
}

/** Returns the nearest SVG viewport's lengths in its user coordinate system. */
function viewportBox(view: DialogWindow, node: SVGElement) {
  const svg = node.ownerSVGElement;
  if (!svg) return;
  const { x, y, width, height } = svg.viewBox.animVal;
  if (width > 0 && height > 0) return { left: x, top: y, right: x + width, bottom: y + height };

  const css = view.getComputedStyle(svg);
  const outerWidth = readSVGLength(css.width) ?? svg.width.animVal.value;
  const outerHeight = readSVGLength(css.height) ?? svg.height.animVal.value;
  return { left: 0, top: 0, right: outerWidth, bottom: outerHeight };
}

/** Reads a resolved SVG length or a percentage relative to the active viewport. */
function readSVGLength(value: string, basis?: number) {
  if (value === '0') return 0;
  if (value?.endsWith('px')) return Number.parseFloat(value);
  if (basis !== undefined && value?.endsWith('%')) return Number.parseFloat(value) * basis / 100;
}

/** Finds the preceding SVG plane for a clip definition or a reused shape. */
function getDefinitionPlane(view: DialogWindow, node: SVGElement) {
  for (let parent = node.parentElement; parent; parent = parent.parentElement) {
    if (parent instanceof view.SVGGraphicsElement) return parent.getCTM();
  }
}

/** Guards singular SVG coordinate systems before inverting them. */
function isInvertible({ a, b, c, d }: DOMMatrix) {
  const determinant = a * d - b * c;
  return Number.isFinite(determinant) && determinant !== 0;
}

/** Applies a native affine SVG transform in ancestor coordinates. */
function mapPoint({ a, b, c, d, e, f }: DOMMatrix, { x, y }: PopupPlanePoint) {
  return { x: a * x + c * y + e, y: b * x + d * y + f };
}

/** Retains exact polygon vertices and samples native curves and compound paths. */
function readContours(view: DialogWindow, shape: ClipGeometry) {
  const { node, matrix, instanceBox } = shape;
  const transform = (point: PopupPlanePoint) => mapPoint(matrix, point);
  if (instanceBox) {
    if (instanceBox.right <= instanceBox.left || instanceBox.bottom <= instanceBox.top) return [];
    if (node instanceof view.SVGRectElement) {
      const radius = shape.cornerRadius;
      const points = radius
        ? roundedDialogClipCorners(instanceBox, [radius, radius, radius, radius])
        : dialogClipCorners(instanceBox);
      return [points.map(transform)];
    }

    return readInstanceOval(instanceBox, matrix);
  }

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

    return sampleDialogClipContours(progress => {
      const point = node.getPointAtLength(length * progress);
      return transform(point);
    });
  }
  catch (error) {
    // Browsers can expose a geometry node whose CSS path is currently non-renderable.
    if (!(error instanceof view.DOMException && error.name === 'InvalidStateError')) throw error;
  }
}

/** Samples the curve in ancestor pixels using the instance's center and radii. */
function readInstanceOval({ left, top, right, bottom }: DialogClipBox, matrix: DOMMatrix) {
  const radiusX = (right - left) / 2;
  const radiusY = (bottom - top) / 2;
  const centerX = left + radiusX;
  const centerY = top + radiusY;

  // A rotated ellipse can put a physical hit less than 0.03 CSS pixels inside its edge.
  return sampleDialogClipContours(pointAt, 1, 0.01);

  /** Maps a point on the used fill outline before applying perspective clipping. */
  function pointAt(progress: number) {
    const angle = progress * Math.PI * 2;
    const x = centerX + Math.cos(angle) * radiusX;
    const y = centerY + Math.sin(angle) * radiusY;
    return mapPoint(matrix, { x, y });
  }
}
