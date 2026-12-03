// Coordinates pending node requests and merges completed keys into the current owner state.
import { getTreeChildren } from './tree.engine';
import type { TreeDataNode, TreeEventNode, TreeFieldNames, TreeKey, TreeProps } from './tree.types';

// Append only the completed key, preserving the owner's other entries and their order.
export function appendLoadedTreeKey(keys: readonly TreeKey[], key: TreeKey): TreeKey[] {
  const next = keys.slice();
  if (!next.includes(key)) {
    next.push(key);
  }
  return next;
}

// onNodeLoad rc-tree 1.4.0; MIT, vendor/LICENSE.rc-tree.
export function createTreeLoader<Data extends object = TreeDataNode>(options: {
  load: (node: TreeEventNode<Data>) => PromiseLike<unknown> | undefined;
  onLoad: () => TreeProps<Data>['onLoad'];
  fieldNames?: () => TreeFieldNames | undefined;
  loaded: () => readonly TreeKey[];
  loading: () => readonly TreeKey[];
  setLoading: (keys: TreeKey[]) => void;
  setLoaded: (keys: TreeKey[]) => void;
  fail: (key: TreeKey) => void;
}) {
  let disposed = false;
  const pending = new Map<TreeKey, Promise<void>>();
  const retries = new Map<TreeKey, number>();

  // A still-expanded branch can retry as soon as observers see that loading has cleared.
  function clearLoading(key: TreeKey) {
    pending.delete(key);
    options.setLoading(options.loading().filter(item => item !== key));
  }

  // Reuse in-flight work for a key and retain the callback used when the request starts.
  function load(node: TreeEventNode<Data>): Promise<void> | undefined {
    const { key } = node;
    if (disposed
      || options.loaded().includes(key)
      || getTreeChildren(node, options.fieldNames?.()).length
      || (retries.get(key)
        ?? 0) >= 10) {
      return;
    }
    const existing = pending.get(key);
    if (existing) {
      return existing;
    }

    options.setLoading([...options.loading(), key]);
    let notify: TreeProps<Data>['onLoad'];
    const request = Promise.resolve().then(() => {
      notify = options.onLoad();
      return options.load(node);
    });
    const promise = request.then(() => {
      if (disposed) {
        return;
      }
      const keys = appendLoadedTreeKey(options.loaded(), key);
      notify?.(keys, { event: 'load', node });

      if (!disposed) {
        options.setLoaded(keys);
        clearLoading(key);
      }
    }, () => {
      if (disposed) {
        return;
      }
      const retry = (retries.get(key) ?? 0) + 1;
      retries.set(key, retry);
      clearLoading(key);

      if (retry >= 10) {
        options.setLoaded(appendLoadedTreeKey(options.loaded(), key));
      }
      else {
        options.fail(key);
      }
    }).finally(() => {
      // A reactive retry may already have installed its own Promise for the same key.
      if (pending.get(key) === promise) {
        pending.delete(key);
      }
    });
    pending.set(key, promise);
    return promise;
  }
  return {
    load,
    // Late results must never publish callbacks or update a destroyed tree.
    dispose: () => {
      disposed = true;
      pending.clear();
    }
  };
}
