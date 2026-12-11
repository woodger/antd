// Measures the ordinary portal box and paints it in the native modal's viewport coordinate space.
// The real dialog stays in the top layer, including during measurements and mode changes.
import { readPopupCSSZoom } from '../popup/popup-geometry.dom';
import { getPopupPlaneProjection } from '../popup/popup-plane.engine';
import { connectInlineStyle } from '../style/inline-style.dom';
import type { InlineStyleLayer } from '../style/inline-style.engine';
import {
  createDialogAncestorClipReader,
  findDialogAncestorClips,
  getDialogClipCoverage
} from '../dialog/dialog-ancestor-clip.dom';
import {
  createDialogClipPlaneReader,
  dialogScreenPlane,
  getDialogBorderBox
} from '../dialog/dialog-clip-plane.dom';
import {
  createDialogClipStyle,
  dialogCSSClipLayer,
  readDialogAuthoredClip,
  type DialogClipping
} from '../dialog/dialog-clip-style.dom';
import { createDialogOverflowReader } from '../dialog/dialog-overflow.dom';
import { dialogClipBounds } from '../dialog/dialog-overflow.engine';

const sampleUnit = 100;

/** Keeps the panel and mask in their CSS containing block while the dialog is modal. */
export function connectDrawerLayout(
  dialog: HTMLDialogElement,
  view: NonNullable<Document['defaultView']>,
  getAuthoredStyle: () => string | undefined
) {
  const write = connectInlineStyle(dialog, true);
  const clipStyle = createDialogClipStyle(dialog);
  let measure: ReturnType<typeof createDrawerLayoutProbe> | undefined;
  let frame = 0;
  let painted: { key: string; authoredStyle: string | undefined; } | undefined;

  return {
    sync,
    reset,
    get projected() { return painted !== undefined; }
  };

  /** Applies geometry before the motion controller samples the opening panel. */
  function sync() {
    update(true);
  }

  /** Releases viewport coordinates and restores the authored styles when the dialog closes. */
  function reset() {
    if (frame) {
      view.cancelAnimationFrame(frame);
      frame = 0;
    }
    if (painted) restore(getAuthoredStyle());
  }

  /** Restores the native style when projection is unnecessary or cannot be drawn. */
  function restore(authoredStyle: string | undefined) {
    if (painted) {
      painted = undefined;
      write([authoredStyle]);
      clipStyle.clear();
    }
  }

  /** Tracks movement that can occur without resizing the container, including CSS transforms. */
  function update(force = false) {
    if (!dialog.isConnected || !dialog.matches(':modal')
      || !dialog.hasAttribute('data-ant-drawer-local')) {
      reset();
      return;
    }

    measure ??= createDrawerLayoutProbe(dialog, view);
    const authoredStyle = getAuthoredStyle();
    const geometry = measure(authoredStyle, painted !== undefined);
    if (geometry) {
      const { width, height, transform, clipping } = geometry;
      const key = `${width}:${height}:${transform}:${JSON.stringify(clipping)}`;
      if (force || key !== painted?.key || authoredStyle !== painted?.authoredStyle) {
        const clipPath = clipStyle.paint(clipping);
        write([authoredStyle, projectedStyle(width, height, transform, clipPath)]);
        painted = { key, authoredStyle };
      }
    }
    else {
      restore(authoredStyle);
    }
    if (!frame) frame = view.requestAnimationFrame(nextFrame);
  }

  /** Keeps a single scheduled read for this open dialog. */
  function nextFrame() {
    frame = 0;
    update();
  }
}

/** The measured plane includes the author's insets, margin, and transform. */
function projectedStyle(
  width: string,
  height: string,
  transform: string,
  clipPath: string | undefined
): InlineStyleLayer {
  const declarations = [
    ['position', 'fixed'],
    ['inset', '0px auto auto 0px'],
    ['margin', '0px'],
    ['width', width],
    ['height', height],
    ['min-width', '0px'],
    ['min-height', '0px'],
    ['max-width', 'none'],
    ['max-height', 'none'],
    ['translate', 'none'],
    ['rotate', 'none'],
    ['scale', 'none'],
    ['offset-path', 'none'],
    ['transform-origin', '0px 0px'],
    ['transform', transform]
  ];
  if (clipPath) declarations.push(['clip-path', clipPath]);
  return declarations.map(([name, value]) => [name, value, 'important'] as const);
}

/** Samples an inert box under the same CSS and parent as the open drawer. */
function createDrawerLayoutProbe(
  dialog: HTMLDialogElement,
  view: NonNullable<Document['defaultView']>
) {
  const document = dialog.ownerDocument;
  const readClipPlane = createDialogClipPlaneReader(document);
  const readOverflow = createDialogOverflowReader(view, readClipPlane);
  const readAncestorClips = createDialogAncestorClipReader(view, readClipPlane);
  const fixedMarker = document.createElement('i');
  fixedMarker.inert = true;
  fixedMarker.style.cssText = 'all:initial!important;position:fixed!important;'
    + 'width:0!important;height:0!important;visibility:hidden!important;pointer-events:none!important';
  const probe = document.createElement('dialog');
  probe.inert = true;
  probe.open = true;
  probe.setAttribute('aria-hidden', 'true');
  const corners = [
    createMarker(0, 0),
    createMarker(sampleUnit, 0),
    createMarker(sampleUnit, sampleUnit),
    createMarker(0, sampleUnit)
  ] as const;
  probe.append(...corners.map(corner => corner.node));

  return read;

  /** Uses zero-size children to sample the positioned box, including CSS perspective. */
  function createMarker(x: number, y: number) {
    const node = document.createElement('i');
    node.style.cssText = 'all:initial!important;position:absolute!important;'
      + 'width:0!important;height:0!important;visibility:hidden!important';
    return { node, x, y };
  }

  /** Mirrors layout rules and portal theme variables without copying any consumer DOM. */
  function prepare(authoredStyle: string | undefined) {
    probe.className = dialog.className;
    probe.dir = dialog.dir;
    for (const name of probe.getAttributeNames()) {
      if (name.startsWith('data-') && !dialog.hasAttribute(name)) {
        probe.removeAttribute(name);
      }
    }
    for (const attribute of dialog.attributes) {
      if (attribute.name.startsWith('data-')) {
        probe.setAttribute(attribute.name, attribute.value);
      }
    }
    probe.setAttribute('data-ant-dialog-unlocked', '');
    probe.style.cssText = authoredStyle ?? '';
    for (const name of dialog.style) {
      if (name.startsWith('--') && !probe.style.getPropertyValue(name)) {
        probe.style.setProperty(name, dialog.style.getPropertyValue(name));
      }
    }
    probe.style.setProperty('visibility', 'hidden', 'important');
    probe.style.setProperty('pointer-events', 'none', 'important');
    probe.style.setProperty('transition', 'none', 'important');
    probe.style.setProperty('animation', 'none', 'important');
  }

  /** Detects a viewport-fixed box without copying the dialog's theme into the layout probe. */
  function usesViewport(projected: boolean) {
    if (projected || dialog.hasAttribute('data-ant-drawer-inline')
      || view.getComputedStyle(dialog).position !== 'fixed') {
      return false;
    }

    dialog.before(fixedMarker);
    try {
      return fixedMarker.offsetParent === null;
    }
    finally {
      fixedMarker.remove();
    }
  }

  /** Reads the CSS box and projects its local axes into the top-layer viewport. */
  function read(authoredStyle: string | undefined, projected: boolean) {
    const ancestors = findDialogAncestorClips(dialog, view);
    if (!ancestors.length && usesViewport(projected)) {
      return;
    }

    prepare(authoredStyle);
    dialog.before(probe);
    try {
      const css = view.getComputedStyle(probe);
      const viewportFixed = css.position === 'fixed' && !probe.offsetParent;
      if (css.position !== 'absolute' && css.position !== 'fixed') {
        return;
      }
      if (viewportFixed && !ancestors.length) return;
      if (!probe.offsetWidth || !probe.offsetHeight) {
        return;
      }

      const borderLeft = Number.parseFloat(css.borderLeftWidth);
      const borderTop = Number.parseFloat(css.borderTopWidth);
      const zoom = readPopupCSSZoom(probe, css, view);
      for (const { node, x, y } of corners) {
        node.style.setProperty('left', `${x - borderLeft}px`, 'important');
        node.style.setProperty('top', `${y - borderTop}px`, 'important');
      }
      const [a, b, c, d] = corners.map(({ node }) => {
        const { x, y } = node.getBoundingClientRect();
        return { x: x / zoom, y: y / zoom };
      });
      const area = (b.x - a.x) * (d.y - a.y) - (d.x - a.x) * (b.y - a.y);
      if (!area || !Number.isFinite(area)) {
        // A collapsed plane cannot hold the native modal's focusable controls.
        return;
      }

      const matrix = getPopupPlaneProjection([a, b, c, d], sampleUnit);
      if (!matrix.every(Number.isFinite)) return;

      const { width, height } = getDialogBorderBox(probe, css);
      const screen = dialogScreenPlane(matrix, zoom);
      const overflow = viewportFixed ? undefined : readOverflow(probe, css, screen, width, height);
      // A modal outside its entire scrollport uses the viewport so its controls remain reachable.
      if (overflow?.length === 0) return;

      const layers = readAncestorClips(ancestors, screen);
      if (viewportFixed && !layers.length) return;

      return {
        width: css.width,
        height: css.height,
        transform: `matrix3d(${matrix.join(',')})`,
        clipping: collectClipping(overflow, layers, css, screen, width, height)
      };
    }
    finally {
      probe.remove();
    }
  }

  /** Includes the root clip when an ancestor clip replaces the authored CSS declaration. */
  function collectClipping(
    overflow: DialogClipping['overflow'],
    layers: ReturnType<typeof readAncestorClips>,
    css: CSSStyleDeclaration,
    screen: readonly number[],
    width: number,
    height: number
  ): DialogClipping {
    if (!overflow && !layers.length) return { layers };

    const authored = readDialogAuthoredClip(view, css, width, height);
    if (authored) {
      const border = { left: 0, top: 0, right: width, bottom: height };
      const extent = overflow
        ? dialogClipBounds(overflow)
        : getDialogClipCoverage(document, screen);
      layers.push(dialogCSSClipLayer(authored, border, extent ?? border));
    }
    return { overflow, layers };
  }
}
