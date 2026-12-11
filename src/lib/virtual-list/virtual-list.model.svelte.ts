// Links the virtual list window to the actual dimensions of DOM and scrollTo. Measurement and
// scroll are canceled separately, maintaining the heights of the overused strings.
import { tick, untrack } from 'svelte';
import { virtualListScrollStep, virtualListSizes, virtualListWindow } from './virtual-list.engine';
import { createVirtualListSizeCache } from './virtual-list-size-cache.engine';
import { measureVirtualListRow } from './virtual-list.dom';
import type { VirtualScrollAlign } from './virtual-list.engine';
import type {
  VirtualScrollConfig, VirtualScrollOffset, VirtualScrollTarget
} from './virtual-list.types';

/** General viewport: retained heights, source window and up to 10 passes scrollTo. */
export function createVirtualList<Row, Key>(options: {
  rows: () => readonly Row[];
  getKey: (row: Row) => Key;
  height: () => number | undefined;
  estimate: () => number;
  enabled: () => boolean;
  width: () => number | undefined;
  renderSizeCache?: boolean;
  measureRow?: (row: HTMLElement) => number | undefined;
  viewportHeight?: (holder: HTMLDivElement) => number;
  /** The height of the contents after the last line, outside the indexes of the list. */
  scrollTail?: () => number;
}) {
  let heights = $state.raw(new Map<Key, number>());
  let top = $state(0);
  let left = $state(0);
  let innerHeight = $state(0);
  let holderHeight = $state(untrack(() => options.height() ?? 0));
  let holderWidth = $state(0);
  let flash = $state(0);
  let moving = $state(false);
  let connected = $state(false);
  let holder: HTMLDivElement | undefined;
  let inner: HTMLElement | undefined;
  let observer: ResizeObserver | undefined;
  let measurementRevision = 0;
  let scrollRevision = 0;
  type Alignment = {
    revision: number;
    times: number;
    target: VirtualScrollTarget<Key>;
    originAlign: VirtualScrollAlign | undefined;
    targetAlign?: VirtualScrollAlign;
    offset: VirtualScrollOffset<Key>;
    lastTop?: number | null;
  };
  let alignment = $state.raw<Alignment>();
  const nodes = new Map<Key, HTMLElement>();
  const readRowHeight = options.measureRow ?? measureVirtualListRow;
  const range = $derived(virtualListWindow(
    options.rows(), options.getKey, heights, options.estimate(), options.height(), top,
    innerHeight, options.enabled(), options.width(), options.scrollTail?.()
  ));
  const sizes = $derived(virtualListSizes(
    options.rows(),
    options.getKey,
    heights,
    options.estimate()
  ));
  let renderedGetSize = options.renderSizeCache ? untrack(() => createVirtualListSizeCache(
    options.rows(), options.getKey, () => heights, options.estimate()
  )) : undefined;

  if (options.renderSizeCache) {
    $effect(() => {
      const rows = options.rows();
      const estimate = options.estimate();
      void heights;
      // Source resets lazy cache after the render and not inside the synchronous measure.
      renderedGetSize = createVirtualListSizeCache(rows, options.getKey, () => heights, estimate);
    });

    $effect(() => {
      const pending = alignment;
      if (pending && connected && pending.times < 10) untrack(() => alignRendered(pending));
    });

    $effect(() => () => {
      scrollRevision++;
      alignment = undefined;
    });
  }

  function sync(next: number) {
    if (!holder) {
      return;
    }
    const maximum = (range.scrollHeight ?? NaN) + (options.scrollTail?.() ?? 0)
      - (options.height() ?? NaN);
    const value = Math.max(0, Number.isNaN(maximum) ? next : Math.min(next, maximum));
    holder.scrollTop = value;
    if (top !== value) {
      top = value;
      flash++;
    }
  }

  function syncLeft(next: number) {
    const maximum = Math.max(0, (options.width() ?? holderWidth) - holderWidth);
    const value = Math.max(0, Math.min(next, maximum));
    if (left !== value) {
      left = value;
      flash++;
    }
  }

  function measure() {
    measurementRevision++;
    if (!connected) {
      return;
    }
    const previousHeight = range.scrollHeight;
    const changes = measureRows();
    if (changes.length) {
      const next = new Map(heights);
      for (const change of changes) next.set(change.key, change.height);
      heights = next;

      const change = changes[0];
      const first = options.rows()[range.start];
      if (changes.length === 1 && change.previous === undefined
        && previousHeight !== range.scrollHeight && first
        && options.getKey(first) === change.key) {
        sync(top + change.height - options.estimate());
      }
    }

    if (inner) innerHeight = inner.offsetHeight;
    if (holder) {
      const rect = holder.getBoundingClientRect();
      holderHeight = holder.offsetHeight === Math.round(rect.height)
        ? rect.height : holder.offsetHeight;
      holderWidth = holder.offsetWidth === Math.round(rect.width) ? rect.width : holder.offsetWidth;
      syncLeft(left);
    }
  }

  // Takes into account the previous height to compensate for the position at the first measurement of the string.
  function measureRows() {
    const changes: { key: Key; previous: number | undefined; height: number; }[] = [];
    for (const [key, element] of nodes) {
      const height = readRowHeight(element);
      if (height === undefined) {
        continue;
      }

      const previous = heights.get(key);
      if (previous !== height) {
        changes.push({ key, previous, height });
      }
    }

    return changes;
  }

  // A few DOM changes to one microtask require only the last dimension.
  function collect() {
    const scheduledRevision = ++measurementRevision;
    void Promise.resolve().then(() => {
      if (scheduledRevision === measurementRevision) measure();
    });
  }

  function attach(element: HTMLElement, key: Key) {
    nodes.set(key, element);
    observer?.observe(element);
    collect();

    // When you change the element with the same key, the old cleanup preserves the new registration.
    return () => {
      observer?.unobserve(element);
      if (nodes.get(key) === element) nodes.delete(key);
    };
  }

  function connect(viewport: HTMLDivElement, content: HTMLElement) {
    holder = viewport;
    inner = content;
    connected = true;
    const Observer = viewport.ownerDocument.defaultView?.ResizeObserver;
    observer = Observer ? new Observer(entries => {
      if (entries.some(entry => entry.target === viewport || entry.contentRect.height)) collect();
    }) : undefined;
    observer?.observe(viewport);
    observer?.observe(content);
    for (const node of nodes.values()) observer?.observe(node);
    measure();

    // Disabling viewport deprives the delayed operations of their DOM goals.
    return () => {
      observer?.disconnect();
      observer = undefined;
      connected = false;
      holder = undefined;
      inner = undefined;
      measurementRevision++;
      scrollRevision++;
      if (options.renderSizeCache) alignment = undefined;
    };
  }

  function getSize(startKey: Key, endKey = startKey) {
    const start = sizes.get(startKey);
    const top = start?.top ?? 0;
    const end = sizes.get(endKey);
    return { top, bottom: end?.bottom };
  }

  /** Resolves a key against the current rows and keeps explicit indexes positional. */
  function targetIndex(rows: readonly Row[], target: VirtualScrollTarget<Key>) {
    return 'index' in target ? target.index
      : rows.findIndex(row => options.getKey(row) === target.key);
  }

  function alignRendered(pending: Alignment) {
    if (pending.revision !== scrollRevision || !holder) {
      return;
    }
    const rows = options.rows();
    const estimate = options.estimate();
    const size = renderedGetSize ?? getSize;
    // As useScrollTo layoutEffect: render-cache has already been published, the measurement only changes heights.
    measure();
    const index = targetIndex(rows, pending.target);
    const resolved = pending.targetAlign || pending.originAlign;
    const value = typeof pending.offset === 'function'
      ? pending.offset({ getSize: size, align: resolved }) : pending.offset;
    if (pending.revision !== scrollRevision || !holder) {
      return;
    }
    const offset = Number.isFinite(value) ? value : 0;
    let unknown = index < 0;
    let target: number | null = null;
    let targetAlign = pending.targetAlign;
    const height = options.viewportHeight?.(holder) ?? holder.clientHeight;
    if (height && index >= 0) {
      const step = virtualListScrollStep(
        rows, options.getKey, heights, estimate, index, resolved, offset,
        holder.scrollTop, height
      );
      if (step.top !== undefined) sync(step.top);
      target = step.top ?? null;
      targetAlign = step.align;
      unknown = step.unknown || target !== pending.lastTop;
    }
    if (pending.revision !== scrollRevision) {
      return;
    }

    const next = { ...pending, times: pending.times + 1, targetAlign, lastTop: target };
    if (unknown) {
      alignment = next;
    }
    else if ('key' in pending.target) {
      // Mount callbacks can update the owner after the viewport has measured the target.
      void tick().then(() => {
        if (alignment !== pending || pending.revision !== scrollRevision) {
          return;
        }

        alignment = options.rows() === rows ? undefined : next;
      });
    }
  }

  function align(
    target: VirtualScrollTarget<Key>,
    originAlign: VirtualScrollAlign | undefined,
    offset: VirtualScrollOffset<Key>
  ) {
    if (options.renderSizeCache) {
      alignment = {
        revision: ++scrollRevision, times: 0, target, originAlign, offset
      };
    }
    else {
      void alignTo(target, originAlign, offset);
    }
  }

  async function alignTo(
    scrollTarget: VirtualScrollTarget<Key>,
    align: VirtualScrollAlign | undefined,
    rawOffset: VirtualScrollOffset<Key>
  ) {
    const alignmentRevision = ++scrollRevision;
    let initialOffset: { value: number; } | undefined;
    if ('key' in scrollTarget) {
      // Keep the initial offset callback synchronous, even if this request is superseded.
      if (typeof rawOffset === 'function') {
        measure();
        const value = rawOffset({ getSize, align });
        initialOffset = { value };
      }
      // The owner can replace the rows in the same event as the request.
      await tick();
    }

    let resolved = align;
    let lastTop: number | null | undefined;
    for (let times = 0; times < 10; times++) {
      if (alignmentRevision !== scrollRevision || !holder) {
        return;
      }
      measure();
      let value: number;
      if (initialOffset) {
        value = initialOffset.value;
        initialOffset = undefined;
      }
      else {
        value = typeof rawOffset === 'function' ? rawOffset({ getSize, align: resolved }) : rawOffset;
      }
      if (alignmentRevision !== scrollRevision || !holder) {
        return;
      }

      const offset = Number.isFinite(value) ? value : 0;
      const rows = options.rows();
      const index = targetIndex(rows, scrollTarget);
      if (index < 0) {
        await tick();
        continue;
      }
      const height = options.viewportHeight?.(holder) ?? holder.clientHeight;
      if (!height) {
        return;
      }
      const step = virtualListScrollStep(
        rows,
        options.getKey,
        heights,
        options.estimate(),
        index,
        resolved,
        offset,
        holder.scrollTop,
        height
      );
      if (step.top !== undefined) sync(step.top);
      const target = step.top ?? null;
      if (!step.unknown && target === lastTop) {
        return;
      }
      resolved = step.align;
      lastTop = target;
      await tick();
    }
  }

  function scrollTo(config?: VirtualScrollConfig<Key> | null) {
    if (!holder) {
      return;
    }
    if (config == null) {
      flash++;
      return;
    }
    if (typeof config === 'number') {
      scrollRevision++;
      if (options.renderSizeCache) alignment = undefined;
      sync(config);
      return;
    }
    if ('top' in config || 'left' in config) {
      if (options.renderSizeCache) {
        scrollRevision++;
        alignment = undefined;
      }
      if (config.left !== undefined) syncLeft(config.left);
      scrollTo(config.top);
    }
    else if ('index' in config) {
      align({ index: config.index }, config.align, config.offset ?? 0);
    }
    else if ('key' in config) {
      align({ key: config.key }, config.align, config.offset ?? 0);
    }
  }

  return {
    get range() { return range; },
    get top() { return top; },
    get left() { return left; },
    get holderHeight() { return holderHeight; },
    get holderWidth() { return holderWidth; },
    get flash() { return flash; },
    get moving() { return moving; },
    set moving(value: boolean) { moving = value; },
    attach,
    getSize,
    connect,
    measure,
    collect,
    sync,
    syncLeft,
    scrollTo,
    reset() {
      measurementRevision++;
      scrollRevision++;
      if (options.renderSizeCache) alignment = undefined;
      for (const node of nodes.values()) observer?.unobserve(node);
      nodes.clear();
      heights = new Map();
      if (options.renderSizeCache) {
        renderedGetSize = createVirtualListSizeCache(
          options.rows(), options.getKey, () => heights, options.estimate()
        );
      }
      top = 0;
      left = 0;
      innerHeight = 0;
      holderHeight = options.height() ?? 0;
      holderWidth = 0;
      flash = 0;
      moving = false;
    },
    flashScrollbar() { flash++; },
    scrollBy(delta: number) { sync(top + delta); },
    scrollByX(delta: number) { syncLeft(left + delta); }
  };
}
