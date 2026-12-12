// Переносит геометрию и отсечение панели и маски в top layer. Измерительные узлы не копируют
// содержимое пользователя и не меняют идентичность открытого диалога.
import {
  createDialogAncestorClipReader, findDialogAncestorClips, withAuthoredDialogClip
} from '../dialog/dialog-ancestor-clip.dom';
import {
  createDialogClipPlaneReader, dialogScreenPlane, getDialogBorderBox
} from '../dialog/dialog-clip-plane.dom';
import { createDialogClipStyle, type DialogClipping } from '../dialog/dialog-clip-style.dom';
import { createDialogOverflowReader } from '../dialog/dialog-overflow.dom';
import { dialogClipCorners, projectDialogClipPoint } from '../dialog/dialog-overflow.engine';
import { getPopupActiveElement } from '../popup/popup.dom';
import { getPopupBoxEdges, readPopupCSSZoom } from '../popup/popup-geometry.dom';
import { getPopupPlaneProjection } from '../popup/popup-plane.engine';
import { connectInlineStyle } from '../style/inline-style.dom';
import type { InlineStyleLayer } from '../style/inline-style.engine';
import { getModalPanel, getModalScrollport } from './modal-origin.dom';

interface LocalLayoutOptions {
  local: boolean;
  style?: string;
  width: string;
  height?: string;
}

interface LocalLayoutProjection {
  style: InlineStyleLayer;
  key: string;
  clipping: DialogClipping;
  scrolling: boolean;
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
  const clipStyle = createDialogClipStyle(dialog);
  const authoredStyle = dialog.ownerDocument.createElement('span').style;
  let measure: ReturnType<typeof createLocalLayoutReader> | undefined;
  let painted: LocalLayoutProjection | undefined;
  let authored: LocalLayoutOptions | undefined;
  let frame = 0;

  return { sync, reset, get projected() { return painted !== undefined; } };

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
    dialog.removeAttribute('data-ant-modal-local-content');
    if (!painted) return;

    setScrolling(false);
    painted = undefined;
    authored = undefined;
    applyAuthoredLayout(authoredStyle, options);
    write([authoredStyle.cssText]);
    clipStyle.clear();
    dialog.removeAttribute('data-ant-modal-projected');
  }

  /** Switches the live scroll viewport while preserving focus and resetting a retired offset. */
  function setScrolling(active: boolean) {
    if (active === dialog.hasAttribute('data-ant-modal-scrolling')) return;

    const scrollport = getModalScrollport(dialog);
    if (!active && scrollport) {
      scrollport.scrollLeft = 0;
      scrollport.scrollTop = 0;
    }
    dialog.toggleAttribute('data-ant-modal-scrolling', active);
    if (!active || !scrollport) return;

    // Native autofocus can run before the panel moves into the new scroll viewport.
    const focused = getPopupActiveElement(dialog);
    if (focused && scrollport.contains(focused)) {
      focused.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    }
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
      const mask = dialog.style.getPropertyValue('--ant-svelte-modal-local-mask-transform');
      const changed = options.style !== authored?.style || options.width !== authored?.width
        || options.height !== authored?.height;
      if (next.key !== painted?.key || changed || !mask) {
        applyAuthoredLayout(authoredStyle, options);
        const clipPath = clipStyle.paint(next.clipping);
        const clipLayer: InlineStyleLayer = clipPath ? [['clip-path', clipPath, 'important']] : undefined;
        write([authoredStyle.cssText, next.style, clipLayer]);
        setScrolling(next.scrolling);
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
  const readClipPlane = createDialogClipPlaneReader(document);
  const readOverflow = createDialogOverflowReader(view, readClipPlane);
  const readAncestorClips = createDialogAncestorClipReader(view, readClipPlane, dialog);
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

    const scrollport = getModalScrollport(dialog);
    const content = dialog.hasAttribute('data-ant-modal-scrolling')
      ? scrollport?.querySelector<HTMLElement>(':scope > [data-ant-modal-scroll-content]') : undefined;
    const source = content ?? dialog;
    const live = view.getComputedStyle(source);
    const size = getDialogBorderBox(source, live);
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
      const localViewport = viewport.offsetParent !== null;
      dialog.toggleAttribute('data-ant-modal-local-content', localViewport);
      const ancestors = findDialogAncestorClips(dialog, view);
      if (!localViewport && !ancestors.length) return;

      prepare(options);
      dialog.before(probe);
      const viewportCss = view.getComputedStyle(viewport);
      const viewportSize = getDialogBorderBox(viewport, viewportCss);
      if (!(viewportSize.width > 0 && viewportSize.height > 0)) return;

      const css = view.getComputedStyle(probe);
      const zoom = readPopupCSSZoom(dialog, view.getComputedStyle(dialog), view);
      const panel = readPanel(view, css, zoom);
      const mask = readViewport(view, viewportCss, zoom);
      const relative = panel.inverse().multiply(mask);
      const maskToPanel = Array.from(relative.toFloat64Array());
      if (!maskToPanel.every(Number.isFinite)) return;

      const panelSize = getDialogBorderBox(probe, css);
      const panelScreen = dialogScreenPlane(Array.from(panel.toFloat64Array()), zoom);
      const maskScreen = dialogScreenPlane(Array.from(mask.toFloat64Array()), zoom);
      if (!canProjectBox(maskScreen, viewportSize) || !canProjectBox(panelScreen, panelSize)) return;

      const maskOverflow = localViewport
        ? readOverflow(viewport, viewportCss, maskScreen, viewportSize.width, viewportSize.height)
        : undefined;
      // При полностью скрытом scrollport сохраняем доступ к нативному диалогу.
      if (maskOverflow?.length === 0) return;

      const overflow = maskOverflow?.map(point => projectDialogClipPoint(maskToPanel, point));
      if (overflow && !overflow.every(point => point !== undefined)) return;

      const layers = readAncestorClips(ancestors, panelScreen);
      if (!localViewport && !layers.length) return;

      const intrinsic = probe.computedStyleMap?.().get('width')?.toString() ?? options.width;
      const surface = localViewport ? getModalPanel(dialog) : undefined;
      const scroll = surface && readScrollLayout(
        relative.inverse(), view, css, panelSize, viewportSize.height, surface.scrollHeight,
        options.height !== undefined && options.height !== 'auto', intrinsic
      );
      if (scroll) {
        const corners = projectBox(maskToPanel, viewportSize);
        if (!corners) return;

        layers.unshift({ points: corners });
      }

      const clipping = withAuthoredDialogClip({ overflow, layers }, view, css, panelSize, panelScreen);
      const naturalWidth = /^(auto|fit-content|min-content|max-content)/.test(intrinsic);
      const width = naturalWidth && !scroll ? undefined : css.width;
      const height = options.height !== undefined || scroll ? css.height : undefined;
      const style = projectLayout(panel, relative, css, width, height, viewportSize, scroll);
      const key = JSON.stringify([style, clipping]);
      return { style, key, clipping, scrolling: scroll !== undefined };
    }
    finally {
      probe.remove();
      viewport.remove();
    }
  }
}

/** Checks that the box stays on the visible side of the projection plane. */
function canProjectBox(plane: readonly number[], { width, height }: ReturnType<typeof getDialogBorderBox>) {
  return projectBox(plane, { width, height }) !== undefined;
}

/** Projects the box corners for clipping in the supplied coordinate space. */
function projectBox(plane: readonly number[], { width, height }: ReturnType<typeof getDialogBorderBox>) {
  const corners = dialogClipCorners({ left: 0, top: 0, right: width, bottom: height });
  const points = corners.map(point => projectDialogClipPoint(plane, point));
  if (points.every(point => point !== undefined)) return points;
}

/** Preserves the panel axes and puts the top of an overflowing centered panel within reach. */
function readScrollLayout(
  panel: DOMMatrixReadOnly, view: ModalWindow, css: CSSStyleDeclaration,
  size: ReturnType<typeof getDialogBorderBox>, viewportHeight: number, contentHeight: number,
  fixedHeight: boolean, authoredWidth: string
): [string, string][] | undefined {
  const origin = panel.transformPoint();
  const top = origin.y / origin.w;
  if (!Number.isFinite(top) || !(origin.w > 0)) return;

  const innerTop = Number.parseFloat(css.borderTopWidth) + Number.parseFloat(css.paddingTop);
  const innerLeft = Number.parseFloat(css.borderLeftWidth) + Number.parseFloat(css.paddingLeft);
  const outerHeight = Math.max(size.height, innerTop + contentHeight);
  if (Math.max(0, top) + outerHeight <= viewportHeight + 0.01) return;

  const content = panel.translate(innerLeft, innerTop);
  const anchor = content.transformPoint();
  const x = anchor.x / anchor.w;
  const y = anchor.y / anchor.w;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !(anchor.w > 0)) return;

  const translate = new view.DOMMatrixReadOnly();
  const axes = translate.translate(-x, -y).multiply(content);
  const height = Math.max(0, size.height - getPopupBoxEdges(css, 'height'));
  const bottom = Number.parseFloat(css.borderBottomWidth) + Number.parseFloat(css.paddingBottom);
  return [
    ...scrollContentWidth(view, css, size.width, authoredWidth, x),
    ['--ant-svelte-modal-scroll-left', `${x}px`],
    ['--ant-svelte-modal-scroll-top', `${y + Math.max(0, -top)}px`],
    ['--ant-svelte-modal-scroll-bottom', `${bottom}px`],
    ['--ant-svelte-modal-scroll-height', fixedHeight ? `${height}px` : 'auto'],
    ['--ant-svelte-modal-scroll-transform', axes.toString()]
  ];
}

/** Lets intrinsic panels resize with live content while keeping the shell's width constraints. */
function scrollContentWidth(
  view: ModalWindow, css: CSSStyleDeclaration, panelWidth: number, width: string, left: number
): [string, string][] {
  const edges = getPopupBoxEdges(css, 'width');
  if (!/^(fit-content|min-content|max-content)$/.test(width)) {
    const contentWidth = Math.max(0, panelWidth - edges);
    return [['--ant-svelte-modal-scroll-width', `${contentWidth}px`]];
  }

  const inset = css.boxSizing === 'border-box' ? edges : 0;

  /** Converts lengths from the shell's border box to the content frame's available width. */
  function contentConstraint(value: string) {
    if (inset === 0) return value;

    const adjusted = `max(0px, ${value} - ${inset}px)`;
    return view.CSS.supports('width', adjusted) ? adjusted : value;
  }

  // Fit-content evaluates its available width from the host edges instead of the panel's left offset.
  const trailingMargin = width === 'fit-content' ? edges - left : 0;
  return [
    ['--ant-svelte-modal-scroll-width', width],
    ['--ant-svelte-modal-scroll-min-width', contentConstraint(css.minWidth)],
    ['--ant-svelte-modal-scroll-max-width', contentConstraint(css.maxWidth)],
    ['--ant-svelte-modal-scroll-right-margin', `${trailingMargin}px`]
  ];
}

/** Keeps panel and mask on separate planes, so either mask surface retains its own motion. */
function projectLayout(
  panel: DOMMatrixReadOnly, relative: DOMMatrixReadOnly, css: CSSStyleDeclaration,
  width: string | undefined, height: string | undefined, viewport: ReturnType<typeof getDialogBorderBox>,
  scroll: [string, string][] | undefined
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
    ['--ant-svelte-modal-local-mask-transform', relative.toString()],
    ['--ant-svelte-modal-local-mask-width', `${viewport.width}px`],
    ['--ant-svelte-modal-local-mask-height', `${viewport.height}px`],
    ['--ant-svelte-modal-local-mask-left', `${-Number.parseFloat(css.borderLeftWidth)}px`],
    ['--ant-svelte-modal-local-mask-top', `${-Number.parseFloat(css.borderTopWidth)}px`],
    ...(scroll ?? [])
  ];
  if (width !== undefined) {
    geometry.push(['width', width], ['min-width', '0px'], ['max-width', 'none']);
  }
  if (height !== undefined) {
    geometry.push(['height', height], ['min-height', '0px'], ['max-height', 'none']);
  }
  return geometry.map(([name, value]) => [name, value, 'important'] as const);
}
