// Initializes native TextArea values and manages autoSize. One hidden textarea per document
// serves connected fields in turn and is removed after the last owner.
import type { TextAreaProps } from './textarea.types';

const sizing = [
  'letter-spacing',
  'line-height',
  'padding-top',
  'padding-bottom',
  'font-family',
  'font-weight',
  'font-size',
  'font-variant',
  'text-rendering',
  'text-transform',
  'width',
  'text-indent',
  'padding-left',
  'padding-right',
  'border-width',
  'box-sizing',
  'word-break',
  'white-space'
];
const shadows = new WeakMap<Document, { node: HTMLTextAreaElement; users: number; }>();

export { inputChangeEvent as textAreaChangeEvent } from './input-event.dom';

/** Sets the actual value and form default while preserving selection for matching text. */
export function initializeTextAreaValue(element: HTMLTextAreaElement, value: string, reset: string) {
  const unchangedEmptyValue = value === '' && element.value === value;
  const updateDefault = element.defaultValue !== reset;
  if (unchangedEmptyValue && !updateDefault) {
    return;
  }

  // Setting the value first keeps the native default from overwriting the displayed text.
  const direction = unchangedEmptyValue ? element.selectionDirection : undefined;
  element.value = value;
  if (updateDefault) {
    element.defaultValue = reset;
  }
  if (direction !== undefined && element.selectionDirection !== direction) {
    element.setSelectionRange(0, 0, direction);
  }
}

// Connects the measurement to the current DOM node and its window. Returns synchronization and
// clearing operations.
export function createTextAreaMeasure(
  element: HTMLTextAreaElement,
  notify: (size: { width: number; height: number; }) => void
) {
  const document = element.ownerDocument;
  const view = document.defaultView!;
  let shadow: { node: HTMLTextAreaElement; users: number; } | undefined;
  let autoSize: TextAreaProps['autoSize'];
  let active = true;
  let frame = 0;
  let previous = [-1, -1, -1, -1];
  let authored = '';

  // Releases the reference to the common measurer. The last owner removes the node and record the document.
  function release() {
    if (shadow && --shadow.users === 0) {
      shadow.node.remove();
      shadows.delete(document);
    }
    shadow = undefined;
  }

  // Measures the live text using the current styles and row limits.
  function applyAutoSize() {
    if (!active || !element.isConnected) {
      return;
    }
    if (autoSize && shadow) {
      const style = view.getComputedStyle(element);
      const node = shadow.node;
      node
        .style
        .cssText = sizing.map(name => `${name}:${style.getPropertyValue(name)}`).join(
          ';'
        ) + (
          ';min-height:0!important;'
          + 'max-height:none!important;'
          + 'height:0!important;'
          + 'visibility:hidden!important;'
          + 'overflow:hidden!important;'
          + 'position:absolute!important;'
          + 'z-index:-1000!important;'
          + 'top:0!important;'
          + 'right:0!important;'
          + 'pointer-events:none!important'
        );
      const wrap = element.getAttribute('wrap');
      if (wrap) {
        node.setAttribute('wrap', wrap);
      }
      else {
        node.removeAttribute('wrap');
      }
      node.value = element.value || element.placeholder || '';
      const padding = parseFloat(style.paddingBottom) + parseFloat(style.paddingTop);
      const border = parseFloat(style.borderBottomWidth) + parseFloat(style.borderTopWidth);
      const box = style.boxSizing;
      let height = node.scrollHeight + (box === 'border-box'
        ? border
        : box === 'content-box' ? -padding : 0);
      const limits = typeof autoSize === 'object' ? autoSize : {};
      let min: number | undefined;
      let max: number | undefined;
      let overflow = '';
      if (limits.minRows !== undefined || limits.maxRows !== undefined) {
        node.value = ' ';
        const row = node.scrollHeight - padding;
        const extra = box === 'border-box' ? padding + border : 0;
        if (limits.minRows !== undefined) {
          min = row * limits.minRows + extra;
          height = Math.max(min, height);
        }
        if (limits.maxRows !== undefined) {
          max = row * limits.maxRows + extra;
          overflow = height > max ? '' : 'hidden';
          height = Math.min(max, height);
        }
      }
      element.style.height = `${height}px`;
      element.style.overflowY = overflow;
      element.style.resize = 'none';
      if (min)
        element.style.minHeight = `${min}px`;
      if (max)
        element.style.maxHeight = `${max}px`;
    }
  }

  // Only a layout observation can publish geometry. Capture it before the next autosize pass.
  function reportObservedSize() {
    if (!active || !element.isConnected) {
      return;
    }

    const bounds = element.getBoundingClientRect();
    const width = Math.floor(bounds.width);
    const height = Math.floor(bounds.height);
    const dimensions = [width, height, element.offsetWidth, element.offsetHeight];
    if (dimensions.every((value, index) => value === previous[index])) {
      return;
    }

    previous = dimensions;
    view.queueMicrotask(() => {
      if (active && element.isConnected) notify({ width, height });
    });
  }

  // Coalesces follow-up autosize measurements after observed layout changes.
  function scheduleAutoSize() {
    if (active && autoSize && !frame) {
      frame = view.requestAnimationFrame(() => {
        frame = 0;
        applyAutoSize();
      });
    }
  }
  const observer = new view.ResizeObserver(() => {
    reportObservedSize();
    scheduleAutoSize();
  });
  observer.observe(element);

  return {
    // Reproduces the authored style and changes the subscription to the general meter when
    // switching mode autoSize.
    configure(next: TextAreaProps['autoSize'], style: string) {
      if (!active) {
        return;
      }
      // Resetting only our own autoSize fields to authored styles before a new dimension.
      if (autoSize || next)
        element.style.cssText = style;
      authored = style;
      autoSize = next;
      if (!next) {
        release();
      }
      else if (!shadow) {
        shadow = shadows.get(document);
        if (!shadow) {
          const node = document.createElement('textarea');
          node.tabIndex = -1;
          node.setAttribute('aria-hidden', 'true');
          node.name = 'hiddenTextarea';
          document.body.append(node);
          shadow = { node, users: 0 };
          shadows.set(document, shadow);
        }
        shadow.users++;
      }
      applyAutoSize();
    },
    sync: applyAutoSize,
    // Cancels the observation and the frame, restores the author's styles and releases the common meter.
    destroy() {
      active = false;
      observer.disconnect();
      view.cancelAnimationFrame(frame);
      if (autoSize)
        element.style.cssText = authored;
      release();
    }
  };
}
