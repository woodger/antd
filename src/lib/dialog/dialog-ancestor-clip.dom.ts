// Reconstructs explicit clips on the CSS ancestors that the native top layer bypasses.
import type { PopupPlanePoint } from '../popup/popup-plane.engine';
import {
  dialogHasTransform,
  dialogLayoutParent,
  type createDialogClipPlaneReader,
  type DialogWindow
} from './dialog-clip-plane.dom';
import { createDialogClipShapeReader } from './dialog-clip-shape.dom';
import {
  dialogCSSClipLayer,
  readDialogAuthoredClip,
  type DialogClipLayer,
  type DialogClipping
} from './dialog-clip-style.dom';
import {
  dialogClipBounds,
  dialogClipCorners,
  projectDialogClipPoint,
  unprojectDialogClipPoint,
  type DialogClipBox
} from './dialog-overflow.engine';
import { createDialogSVGClipReader, findDialogSVGClip } from './dialog-svg-clip.dom';

interface AncestorClip {
  node: HTMLElement;
  style: CSSStyleDeclaration;
  transformed: boolean;
}

/** Finds clips on actual ancestors, including boxes outside the positioning chain. */
export function findDialogAncestorClips(dialog: HTMLElement, view: DialogWindow): AncestorClip[] {
  const parents: { node: Element; style: CSSStyleDeclaration; }[] = [];
  for (let node = dialogLayoutParent(dialog, view); node; node = dialogLayoutParent(node, view)) {
    const style = view.getComputedStyle(node);
    if (style.display !== 'contents') parents.push({ node, style });
    if (node.matches(':modal')) break;
  }

  const clips: AncestorClip[] = [];
  let transformed = false;
  for (const { node, style } of parents.reverse()) {
    transformed ||= dialogHasTransform(style);
    if (node instanceof view.HTMLElement && style.clipPath && style.clipPath !== 'none') {
      clips.push({ node, style, transformed });
    }
  }
  return clips;
}

/** Composes positioning planes while letting the browser resolve affine CSS and SVG shapes. */
export function createDialogAncestorClipReader(
  view: DialogWindow,
  readPlane: ReturnType<typeof createDialogClipPlaneReader>,
  dialog: HTMLDialogElement
) {
  const readSVGClip = createDialogSVGClipReader(view, dialog);
  let readShape: ReturnType<typeof createDialogClipShapeReader> | undefined;
  const outlines = new WeakMap<HTMLElement, {
    key: string;
    outline: ReturnType<ReturnType<typeof createDialogClipShapeReader>>;
  }>();
  return read;

  /** Returns each ancestor clip in dialog coordinates for intersection at paint time. */
  function read(ancestors: readonly AncestorClip[], dialogPlane: readonly number[]) {
    const layers: DialogClipLayer[] = [];
    for (const ancestor of ancestors) {
      const layer = readLayer(ancestor, dialogPlane);
      if (layer) layers.push(layer);
    }
    return layers;
  }

  /** Selects native affine clipping or projects the browser's basic-shape contour. */
  function readLayer(
    { node, style, transformed }: AncestorClip,
    dialogPlane: readonly number[]
  ): DialogClipLayer | undefined {
    const { width, height, plane } = readPlane(node, style, transformed);
    if (!plane) return;
    const sourcePlane = plane;

    const clip = readDialogAuthoredClip(view, style, width, height);
    if (!clip) return;

    if ('points' in clip) {
      const points = clip.points.map(project);
      if (points.every(point => point !== undefined)) return { points };
      return;
    }

    const border = { left: 0, top: 0, right: width, bottom: height };
    const affine = readAffine(border, project);
    if ('url' in clip) return readSVG(clip);

    if (affine) {
      const extent = getDialogClipCoverage(node.ownerDocument, sourcePlane) ?? border;
      return dialogCSSClipLayer(clip, border, extent, affine);
    }

    const { reference, shape } = clip;
    const outline = readOutline(node, shape, reference);
    if (!outline) return;

    const contours: PopupPlanePoint[][] = [];
    for (const contour of outline.contours) {
      const points = contour.map(({ x, y }) => project({
        x: x + reference.left,
        y: y + reference.top
      }));
      if (!points.every(point => point !== undefined)) return;

      contours.push(points);
    }
    return { outlines: [{ contours, evenOdd: outline.evenOdd }] };

    /** Maps a point from the ancestor's border through the screen into the dialog. */
    function project(point: PopupPlanePoint) {
      const screen = projectDialogClipPoint(sourcePlane, point);
      if (screen) return unprojectDialogClipPoint(dialogPlane, screen);
    }

    /** Keeps native SVG clipping where possible and maps local outlines across CSS planes. */
    function readSVG(clip: { url: string; }): DialogClipLayer | undefined {
      const resource = findDialogSVGClip(node, view, clip.url);
      if (affine && resource
        && resource.clipPathUnits.baseVal === view.SVGUnitTypes.SVG_UNIT_TYPE_USERSPACEONUSE) {
        const extent = getDialogClipCoverage(node.ownerDocument, sourcePlane) ?? border;
        return dialogCSSClipLayer(clip, extent, extent, affine);
      }

      const geometry = resource && readSVGClip(resource, clip.url, border, project, Boolean(affine));
      if (geometry) return geometry;

      // An opaque URL can be delegated to an affine SVG element in the browser.
      if (affine) return dialogCSSClipLayer(clip, border, border, affine);
    }
  }

  /** Reuses contours across container movements that do not change a shape's used size. */
  function readOutline(node: HTMLElement, shape: string, reference: DialogClipBox) {
    const width = reference.right - reference.left;
    const height = reference.bottom - reference.top;
    const key = `${width}:${height}:${shape}`;
    const previous = outlines.get(node);
    if (previous?.key === key) return previous.outline;

    readShape ??= createDialogClipShapeReader(node.ownerDocument);
    const outline = readShape(shape, width, height);
    outlines.set(node, { key, outline });
    return outline;
  }
}

/** Tests whether both CSS planes share an affine mapping across the original reference box. */
function readAffine(
  box: DialogClipBox,
  project: (point: PopupPlanePoint) => PopupPlanePoint | undefined
) {
  const [a, b, c, d] = dialogClipCorners(box).map(project);
  if (!a || !b || !c || !d) return;

  // Ignore the fractional-pixel noise of CSS layout markers on the same plane.
  const difference = Math.hypot(a.x + c.x - b.x - d.x, a.y + c.y - b.y - d.y);
  if (difference > 0.04) return;

  return [
    (b.x - a.x) / box.right,
    (b.y - a.y) / box.right,
    (d.x - a.x) / box.bottom,
    (d.y - a.y) / box.bottom,
    a.x,
    a.y
  ] as const;
}

/** Bounds the viewport in the source plane so native shapes can extend beyond their box. */
export function getDialogClipCoverage(document: Document, plane: readonly number[]) {
  const corners = dialogClipCorners({
    left: 0,
    top: 0,
    right: document.documentElement.clientWidth,
    bottom: document.documentElement.clientHeight
  });
  const local = corners.map(point => unprojectDialogClipPoint(plane, point));
  if (local.every(point => point !== undefined)) return dialogClipBounds(local);
}

/** Сохраняет clip-path самого диалога при добавлении отсечения от предков. */
export function withAuthoredDialogClip(
  clipping: DialogClipping, view: DialogWindow, css: CSSStyleDeclaration,
  { width, height }: { width: number; height: number }, screen: readonly number[]
): DialogClipping {
  const { overflow, layers } = clipping;
  if (!overflow && !layers.length) return clipping;

  const authored = readDialogAuthoredClip(view, css, width, height);
  if (!authored) return clipping;

  const border = { left: 0, top: 0, right: width, bottom: height };
  const extent = overflow ? dialogClipBounds(overflow) : getDialogClipCoverage(view.document, screen);
  const layer = dialogCSSClipLayer(authored, border, extent ?? border);
  return { overflow, layers: [...layers, layer] };
}
