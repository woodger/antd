// Projects the ordinary fixed panel and mask into the native dialog's top layer. The measuring
// boxes contain no authored content, so projection leaves the mounted panel and focus alone.
import { getPopupBoxEdges, readPopupCSSZoom } from '../popup/popup-geometry.dom';
import { getPopupPlaneProjection, type PopupPlanePoint } from '../popup/popup-plane.engine';
import { connectInlineStyle } from '../style/inline-style.dom';
import type { InlineStyleLayer } from '../style/inline-style.engine';

interface LocalLayoutOptions {
  local: boolean;
  style?: string;
  width: string;
  height?: string;
}

interface LocalLayoutProjection {
  style: InlineStyleLayer;
  key: string;
  clip: string;
  maskBox: readonly PopupPlanePoint[];
  panelBox: readonly PopupPlanePoint[];
}

type ModalWindow = NonNullable<Document['defaultView']>;
const probeUnit = 100;

/** Tracks the geometry of the selected host without switching the dialog out of modal mode. */
export function connectModalLocalLayout(
  dialog: HTMLDialogElement, getOptions: () => LocalLayoutOptions
) {
  const documentView = dialog.ownerDocument.defaultView;
  if (!documentView) throw new Error('Modal layout requires an active document');

  const view = documentView;
  const write = connectInlineStyle(dialog, true);
  const authoredStyle = dialog.ownerDocument.createElement('span').style;
  let measure: ReturnType<typeof createLocalLayoutReader> | undefined;
  let painted: LocalLayoutProjection | undefined;
  let authored: LocalLayoutOptions | undefined;
  let frame = 0;

  return { sync, reset, backdropAt };

  /** A native outside click dismisses only within the ordinary wrapper's area. */
  function backdropAt(x: number, y: number) {
    if (!painted) return undefined;

    return containsPoint(painted.maskBox, x, y) && !containsPoint(painted.panelBox, x, y);
  }

  /** Releases both the scheduled read and the geometry applied to the current dialog. */
  function reset() {
    if (frame) {
      view.cancelAnimationFrame(frame);
      frame = 0;
    }
    restore(getOptions());
  }

  /** Returns to ordinary dialog styling, including the current width and height props. */
  function restore(options: LocalLayoutOptions) {
    if (!painted) return;

    painted = undefined;
    authored = undefined;
    applyAuthoredLayout(authoredStyle, options);
    write([authoredStyle.cssText]);
    dialog.removeAttribute('data-ant-modal-projected');
  }

  /** Measures geometry before opening motion and resamples moving ancestors while visible. */
  function sync() {
    const options = getOptions();
    if (!options.local || !dialog.isConnected || !inTopLayer()) {
      reset();
      return;
    }

    measure ??= createLocalLayoutReader(dialog, view);
    const next = measure(options);
    if (next) {
      const mask = dialog.style.getPropertyValue('--ant-svelte-modal-local-clip');
      const changed = options.style !== authored?.style || options.width !== authored?.width
        || options.height !== authored?.height;
      if (next.key !== painted?.key || changed || mask !== next.clip) {
        applyAuthoredLayout(authoredStyle, options);
        write([authoredStyle.cssText, next.style]);
        dialog.setAttribute('data-ant-modal-projected', '');
        painted = next;
        authored = options;
      }
    }
    else {
      restore(options);
    }

    if (!frame) frame = view.requestAnimationFrame(nextFrame);
  }

  /** A named mask can stay in the top layer as a popover after the panel closes. */
  function inTopLayer() {
    return dialog.matches(':modal')
      || typeof dialog.showPopover === 'function' && dialog.matches(':popover-open');
  }

  /** Reuses the same callback until the panel and its mask leave the top layer. */
  function nextFrame() {
    frame = 0;
    sync();
  }
}

/** Keeps prop dimensions after the authored wrapper styles, just as the Svelte directives do. */
function applyAuthoredLayout(style: CSSStyleDeclaration, options: LocalLayoutOptions) {
  style.cssText = options.style ?? '';
  style.width = options.width;
  style.height = options.height ?? '';
}

/** Tests the projected quad without treating areas outside a rotated edge as part of the mask. */
function containsPoint(points: readonly PopupPlanePoint[], x: number, y: number) {
  const edges = points.map((point, index) => {
    const end = points[(index + 1) % points.length];
    return (end.x - point.x) * (y - point.y) - (end.y - point.y) * (x - point.x);
  });
  return edges.every(value => value >= 0) || edges.every(value => value <= 0);
}

/** Samples CSS axes with zero-area markers, including rotations and perspective. */
function createPlaneProbe(element: HTMLElement) {
  const coordinates = [[0, 0], [probeUnit, 0], [probeUnit, probeUnit], [0, probeUnit]] as const;
  const markers = coordinates.map(() => {
    const node = element.ownerDocument.createElement('i');
    node.style.cssText = `
      all: initial !important;
      position: absolute !important;
      visibility: hidden !important;
      width: 0 !important;
      height: 0 !important;
    `;
    return node;
  });
  element.append(...markers);
  return read;

  /** Measures the border origin and axes in the CSS pixel units of the top-layer dialog. */
  function read(view: ModalWindow, css: CSSStyleDeclaration, zoom: number) {
    const borderLeft = Number.parseFloat(css.borderLeftWidth);
    const borderTop = Number.parseFloat(css.borderTopWidth);
    for (const [index, marker] of markers.entries()) {
      const [x, y] = coordinates[index];
      marker.style.setProperty('left', `${x - borderLeft}px`, 'important');
      marker.style.setProperty('top', `${y - borderTop}px`, 'important');
    }

    /** Reads the marker's position after applying all four offsets. */
    function point(index: number) {
      const bounds = markers[index].getBoundingClientRect();
      return { x: bounds.x / zoom, y: bounds.y / zoom };
    }

    const points = [point(0), point(1), point(2), point(3)] as const;
    const matrix = getPopupPlaneProjection(points, probeUnit);
    const transform = new view.DOMMatrixReadOnly(matrix);
    return transform;
  }
}

/** Copies only the styling of the live dialog to an inert ordinary dialog of the same content size. */
function createLocalLayoutReader(dialog: HTMLDialogElement, view: ModalWindow) {
  const document = dialog.ownerDocument;
  const viewport = document.createElement('div');
  viewport.inert = true;
  viewport.style.cssText = `
    all: initial !important;
    position: fixed !important;
    inset: 0 !important;
    visibility: hidden !important;
    pointer-events: none !important;
  `;
  const readViewport = createPlaneProbe(viewport);
  const probe = document.createElement('dialog');
  probe.inert = true;
  probe.open = true;
  const contentBox = document.createElement('div');
  probe.append(contentBox);
  const readPanel = createPlaneProbe(probe);

  return read;

  /** Applies the authored variables and copies dimensions without duplicating IDs or controls. */
  function prepare(options: LocalLayoutOptions) {
    probe.className = dialog.className;
    probe.dir = dialog.dir;
    for (const name of probe.getAttributeNames()) {
      if (name.startsWith('data-')) probe.removeAttribute(name);
    }
    for (const { name, value } of dialog.attributes) {
      if (name.startsWith('data-') && name !== 'data-ant-modal-projected') {
        probe.setAttribute(name, value);
      }
    }
    // Force the normal fixed-dialog rules and keep the size probe out of scroll-lock selectors.
    probe.setAttribute('data-ant-modal-managed', '');
    probe.setAttribute('data-ant-dialog-unlocked', '');
    applyAuthoredLayout(probe.style, options);
    probe.style.setProperty('visibility', 'hidden', 'important');
    probe.style.setProperty('pointer-events', 'none', 'important');
    probe.style.setProperty('transition', 'none', 'important');
    probe.style.setProperty('animation', 'none', 'important');
    for (const name of dialog.style) {
      if (name.startsWith('--') && !probe.style.getPropertyValue(name)) {
        probe.style.setProperty(name, dialog.style.getPropertyValue(name));
      }
    }

    const live = view.getComputedStyle(dialog);
    const size = borderSize(live);
    const width = Math.max(0, size.width - getPopupBoxEdges(live, 'width'));
    const height = Math.max(0, size.height - getPopupBoxEdges(live, 'height'));
    contentBox.style.cssText = `
      all: initial;
      display: block;
      width: ${width}px;
      height: ${height}px;
    `;
  }

  /** Reads both fixed boxes under the selected host, with all temporary nodes removed in this frame. */
  function read(options: LocalLayoutOptions): LocalLayoutProjection | undefined {
    dialog.before(viewport);
    try {
      if (!viewport.offsetParent) return;

      prepare(options);
      dialog.before(probe);
      const viewportCss = view.getComputedStyle(viewport);
      const viewportSize = borderSize(viewportCss);
      if (!(viewportSize.width > 0 && viewportSize.height > 0)) return;

      const css = view.getComputedStyle(probe);
      const zoom = readPopupCSSZoom(dialog, view.getComputedStyle(dialog), view);
      const panel = readPanel(view, css, zoom);
      const mask = readViewport(view, viewportCss, zoom);
      const relative = panel.inverse().multiply(mask);
      if (!relative.toFloat64Array().every(Number.isFinite)) return;

      const maskBox = projectBox(mask, viewportSize, zoom);
      const panelBox = projectBox(panel, borderSize(css), zoom);
      if (!maskBox || !panelBox) return;

      // The native pseudo-element uses the dialog's zoomed CSS pixels as well.
      const clip = `polygon(${maskBox.map(({ x, y }) => `${x / zoom}px ${y / zoom}px`).join(',')})`;
      const intrinsic = probe.computedStyleMap?.().get('width')?.toString() ?? options.width;
      const width = /^(auto|fit-content|min-content|max-content)/.test(intrinsic) ? undefined : css.width;
      const style = projectLayout(panel, relative, css, width, options.height, viewportSize, clip);
      const key = JSON.stringify([style, panelBox]);
      return { style, key, clip, maskBox, panelBox };
    }
    finally {
      probe.remove();
      viewport.remove();
    }
  }
}

/** Returns the untransformed border size without rounding fractional CSS lengths. */
function borderSize(css: CSSStyleDeclaration) {
  const width = Number.parseFloat(css.width);
  const height = Number.parseFloat(css.height);
  return css.boxSizing === 'border-box' ? { width, height } : {
    width: width + getPopupBoxEdges(css, 'width'), height: height + getPopupBoxEdges(css, 'height')
  };
}

/** Maps the corners of the fixed box to client coordinates, dividing out perspective. */
function projectBox(
  matrix: DOMMatrixReadOnly, { width, height }: ReturnType<typeof borderSize>, zoom: number
) {
  const points: PopupPlanePoint[] = [];
  for (const [x, y] of [[0, 0], [width, 0], [width, height], [0, height]]) {
    const point = matrix.transformPoint({ x, y });
    if (!(point.w > 0) || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return;

    points.push({ x: point.x * zoom / point.w, y: point.y * zoom / point.w });
  }
  return points;
}

/** Keeps panel and mask on separate planes, so either mask surface retains its own motion. */
function projectLayout(
  panel: DOMMatrixReadOnly, relative: DOMMatrixReadOnly, css: CSSStyleDeclaration,
  width: string | undefined, height: string | undefined, viewport: ReturnType<typeof borderSize>,
  clip: string
): InlineStyleLayer {
  const geometry: [string, string][] = [
    ['position', 'fixed'],
    ['inset', '0px auto auto 0px'],
    ['margin', '0px'],
    ['translate', 'none'],
    ['rotate', 'none'],
    ['scale', 'none'],
    ['offset-path', 'none'],
    ['transform-origin', '0px 0px'],
    ['transform', panel.toString()],
    ['--ant-svelte-modal-local-clip', clip],
    ['--ant-svelte-modal-local-mask-transform', relative.toString()],
    ['--ant-svelte-modal-local-mask-width', `${viewport.width}px`],
    ['--ant-svelte-modal-local-mask-height', `${viewport.height}px`],
    ['--ant-svelte-modal-local-mask-left', `${-Number.parseFloat(css.borderLeftWidth)}px`],
    ['--ant-svelte-modal-local-mask-top', `${-Number.parseFloat(css.borderTopWidth)}px`]
  ];
  if (width !== undefined) {
    geometry.push(['width', width], ['min-width', '0px'], ['max-width', 'none']);
  }
  if (height !== undefined) {
    geometry.push(['height', css.height], ['min-height', '0px'], ['max-height', 'none']);
  }
  return geometry.map(([name, value]) => [name, value, 'important'] as const);
}
