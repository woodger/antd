// Maps and intersects the shapes that clip a projected Drawer.
import type { PopupPlanePoint } from '../popup/popup-plane.engine';

export interface DrawerClipBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type DrawerClipAxes = 'x' | 'y' | 'both';
export type DrawerClipRadii = readonly [PopupPlanePoint, PopupPlanePoint, PopupPlanePoint, PopupPlanePoint];

export interface DrawerClipOutline {
  contours: readonly (readonly PopupPlanePoint[])[];
  evenOdd: boolean;
  clips?: readonly DrawerClipOutlineGroup[];
}

export interface DrawerClipOutlineGroup {
  outlines: readonly DrawerClipOutline[];
  clips?: readonly DrawerClipOutlineGroup[];
}

interface Line {
  x: number;
  y: number;
  offset: number;
}

/** Returns the corners of a box in CSS border order. */
export function drawerClipCorners(box: DrawerClipBox) {
  const { left, top, right, bottom } = box;
  return [
    { x: left, y: top }, { x: right, y: top },
    { x: right, y: bottom }, { x: left, y: bottom }
  ] as const;
}

/** Bounds a visible polygon when an SVG shape needs a covering rectangle. */
export function drawerClipBounds(points: readonly PopupPlanePoint[]): DrawerClipBox | undefined {
  const [first] = points;
  if (!first) return;

  const box = { left: first.x, top: first.y, right: first.x, bottom: first.y };
  for (const { x, y } of points) {
    box.left = Math.min(box.left, x);
    box.top = Math.min(box.top, y);
    box.right = Math.max(box.right, x);
    box.bottom = Math.max(box.bottom, y);
  }
  return box;
}

/** Refines curved segments and retains separate contours at discontinuous move commands. */
export function sampleDrawerClipContours(readAt: (progress: number) => PopupPlanePoint, end = 1) {
  const sampleIntervals = 16;
  const maxRefinements = 10;
  const curveTolerance = 0.15;
  const first = readAt(0);
  let contour = [first];
  const contours = [contour];
  let start = { progress: 0, point: first };
  for (let index = 1; index <= sampleIntervals; index++) {
    const progress = Math.min(index / sampleIntervals, end);
    const next = { progress, point: readAt(progress) };
    append(start, next, maxRefinements);
    start = next;
  }

  return contours.filter(points => points.length >= 3);

  /** Stops refining when the arc midpoint stays within a fraction of a CSS pixel. */
  function append(
    from: { progress: number; point: PopupPlanePoint; },
    to: { progress: number; point: PopupPlanePoint; },
    refinements: number
  ) {
    const progress = (from.progress + to.progress) / 2;
    const point = readAt(progress);
    const centerX = (from.point.x + to.point.x) / 2;
    const centerY = (from.point.y + to.point.y) / 2;
    if (Math.hypot(point.x - centerX, point.y - centerY) <= curveTolerance) {
      contour.push(to.point);
      return;
    }

    if (refinements > 0) {
      append(from, { progress, point }, refinements - 1);
      append({ progress, point }, to, refinements - 1);
      return;
    }

    // A large jump after refinement cannot be a continuous part of an ordinary CSS outline.
    if (Math.hypot(to.point.x - from.point.x, to.point.y - from.point.y) > 1) {
      contour = [to.point];
      contours.push(contour);
    }
    else {
      contour.push(point, to.point);
    }
  }
}

/** Projects a point that lies in front of the plane's perspective horizon. */
export function projectDrawerClipPoint(matrix: readonly number[], point: PopupPlanePoint) {
  const { x, y } = point;
  const w = matrix[3] * x + matrix[7] * y + matrix[15];
  if (!(w > 0)) return;

  const projected = {
    x: (matrix[0] * x + matrix[4] * y + matrix[12]) / w,
    y: (matrix[1] * x + matrix[5] * y + matrix[13]) / w
  };
  if (Number.isFinite(projected.x) && Number.isFinite(projected.y)) return projected;
}

/** Brings the measured viewport polygon back into the dialog's local CSS coordinates. */
export function unprojectDrawerClipPoint(matrix: readonly number[], point: PopupPlanePoint) {
  const horizontal = projectionLine(matrix, 0, point.x, 1);
  const vertical = projectionLine(matrix, 1, point.y, 1);
  const result = intersectLines(horizontal, vertical);
  if (result && projectDrawerClipPoint(matrix, result)) return result;
}

/** Finds the border origin from its screen bounds, even inside an unpositioned ancestor. */
export function fitDrawerClipBox(
  matrix: readonly number[],
  bounds: DrawerClipBox,
  width: number,
  height: number
) {
  const edges = [
    projectionLine(matrix, 0, bounds.left, 1),
    projectionLine(matrix, 0, bounds.right, -1),
    projectionLine(matrix, 1, bounds.top, 1),
    projectionLine(matrix, 1, bounds.bottom, -1)
  ];
  // Each viewport edge touches the local corner that minimizes its linear expression.
  for (const edge of edges) {
    edge.offset += Math.min(0, edge.x * width) + Math.min(0, edge.y * height);
  }

  let best = 0;
  let origin: PopupPlanePoint | undefined;
  for (let index = 0; index < edges.length; index++) {
    const first = edges[index];
    for (const second of edges.slice(index + 1)) {
      const determinant = Math.abs(first.x * second.y - second.x * first.y);
      if (determinant <= best) continue;

      best = determinant;
      origin = intersectLines(first, second);
    }
  }
  return origin;
}

/** Converts a screen coordinate into a line on the specified source plane. */
function projectionLine(
  matrix: readonly number[],
  axis: 0 | 1,
  distance: number,
  direction: -1 | 1
): Line {
  return {
    x: direction * (matrix[axis] - distance * matrix[3]),
    y: direction * (matrix[axis + 4] - distance * matrix[7]),
    offset: direction * (matrix[axis + 12] - distance * matrix[15])
  };
}

/** Solves two perpendicular or oblique planes, guarding collapsed transformations. */
function intersectLines(first: Line, second: Line) {
  const determinant = first.x * second.y - second.x * first.y;
  if (!determinant) return;

  const point = {
    x: (first.y * second.offset - second.y * first.offset) / determinant,
    y: (second.x * first.offset - first.x * second.offset) / determinant
  };
  if (Number.isFinite(point.x) && Number.isFinite(point.y)) return point;
}

/** Samples the four elliptical corners of the overflow edge in border order. */
export function roundedDrawerClipCorners(box: DrawerClipBox, radii: DrawerClipRadii) {
  const corners = drawerClipCorners(box);
  const points: PopupPlanePoint[] = [];
  const quarter = Math.PI / 2;
  for (const [index, corner] of corners.entries()) {
    const radius = radii[index];
    if (!(radius.x && radius.y)) {
      points.push(corner);
      continue;
    }

    const center = {
      x: corner.x + (index === 0 || index === 3 ? radius.x : -radius.x),
      y: corner.y + (index < 2 ? radius.y : -radius.y)
    };
    const start = (index + 2) * quarter;
    const segments = Math.min(32, Math.max(8, Math.ceil(Math.sqrt(Math.max(radius.x, radius.y)))));
    for (let step = 0; step <= segments; step++) {
      const angle = start + quarter * step / segments;
      points.push({
        x: center.x + radius.x * Math.cos(angle),
        y: center.y + radius.y * Math.sin(angle)
      });
    }
  }
  return points;
}

/** Returns the signed area so reflected portals retain the correct inside edge. */
export function drawerClipArea(points: readonly PopupPlanePoint[]) {
  let area = 0;
  for (const [index, point] of points.entries()) {
    const next = points[(index + 1) % points.length];
    area += point.x * next.y - point.y * next.x;
  }
  return area / 2;
}

/** Intersects a polygon with the overflow edge in one or both axes. */
export function clipDrawerPolygon(
  subject: readonly PopupPlanePoint[],
  boundary: readonly PopupPlanePoint[],
  axes: DrawerClipAxes = 'both'
): readonly PopupPlanePoint[] {
  const direction = Math.sign(drawerClipArea(boundary));
  if (!direction) return [];

  let clipped = subject;
  for (const [index, point] of boundary.entries()) {
    if (axes === 'x' && index % 2 === 0 || axes === 'y' && index % 2 !== 0) continue;

    const next = boundary[(index + 1) % boundary.length];
    clipped = clipAgainstEdge(clipped, point, next, direction);
    if (!clipped.length) break;
  }
  return clipped;
}

/** Clips one half-plane and leaves contained subjects intact for the no-clip path. */
function clipAgainstEdge(
  points: readonly PopupPlanePoint[],
  start: PopupPlanePoint,
  end: PopupPlanePoint,
  direction: number
) {
  const edgeX = end.x - start.x;
  const edgeY = end.y - start.y;
  const tolerance = Math.hypot(edgeX, edgeY) * 0.002;
  const distances = points.map(point =>
    direction * (edgeX * (point.y - start.y) - edgeY * (point.x - start.x)));
  if (distances.every(distance => distance >= -tolerance)) return points;

  const clipped: PopupPlanePoint[] = [];
  for (const [index, point] of points.entries()) {
    const previous = (index + points.length - 1) % points.length;
    const before = distances[previous];
    const after = distances[index];
    if ((before >= -tolerance) !== (after >= -tolerance)) {
      const from = points[previous];
      const t = Math.max(0, Math.min(1, before / (before - after)));
      clipped.push({ x: from.x + (point.x - from.x) * t, y: from.y + (point.y - from.y) * t });
    }
    if (after >= -tolerance) clipped.push(point);
  }
  return clipped;
}
