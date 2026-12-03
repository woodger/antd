import { describe, expect, it, vi } from 'vitest';
import { createTreeLoader } from './tree-load.engine';
import type { TreeEventNode, TreeKey } from './tree.types';
const node = {
  key: 'p',
  expanded: false,
  selected: false,
  checked: false,
  halfChecked: false,
  loaded: false,
  loading: false,
  pos: '0-0',
  active: false,
  dragOver: false,
  dragOverGapTop: false,
  dragOverGapBottom: false
} satisfies TreeEventNode;
function setup(load: (node: TreeEventNode) => PromiseLike<unknown>) {
  let loaded: TreeKey[] = [];
  let loading: TreeKey[] = [];
  const onLoad = vi.fn();
  const fail = vi.fn();
  const controller = createTreeLoader({
    load,
    onLoad: () => onLoad,
    loaded: () => loaded,
    loading: () => loading,
    setLoading: keys => {
      loading = keys;
    },
    setLoaded: keys => {
      loaded = keys;
    },
    fail
  });
  return {
    controller,
    onLoad,
    fail,
    get loading() {
      return loading;
    },
    get loaded() {
      return loaded;
    }
  };
}
describe('Tree async load lifecycle', () => {
  it('guards mapped preloaded children and ignores canonical shadow children', async () => {
    type Data = { id: string; nodes?: Data[]; children?: Data[]; payload: string; };
    const load = vi.fn(() => Promise.resolve());
    let loading: TreeKey[] = [];
    let loaded: TreeKey[] = [];
    const controller = createTreeLoader<Data>({
      load,
      onLoad: () => undefined,
      fieldNames: () => ({ key: 'id', children: 'nodes' }),
      loading: () => loading,
      loaded: () => loaded,
      setLoading: keys => { loading = keys; },
      setLoaded: keys => { loaded = keys; },
      fail: () => {}
    });
    const preloaded = { ...node, id: 'p', payload: 'Parent',
      nodes: [{ id: 'child', payload: 'Child' }] };
    const shadow = { ...node, id: 'p', payload: 'Parent',
      children: [{ id: 'phantom', payload: 'Phantom' }] };

    expect(controller.load(preloaded)).toBeUndefined();
    expect(load).not.toHaveBeenCalled();
    await controller.load(shadow);

    expect(load).toHaveBeenCalledWith(shadow);
    expect(loaded).toEqual(['p']);
    expect(loading).toEqual([]);
    controller.dispose();
  });
  it('deduplicates in-flight loads and marks success after settlement', async () => {
    let resolve!: () => void;
    const load = vi.fn(() => new Promise<void>(done => {
      resolve = done;
    }));
    const h = setup(load);
    const pending = h.controller.load(node);

    expect(h.controller.load(node)).toBe(pending);
    expect(h.loading).toEqual(['p']);
    await Promise.resolve();

    expect(load).toHaveBeenCalledOnce();
    resolve();
    await pending;

    expect(h.loaded).toEqual(['p']);
    expect(h.loading).toEqual([]);
    expect(h.onLoad).toHaveBeenCalledWith(['p'], { event: 'load', node });
    expect(h.controller.load(node)).toBeUndefined();
  });
  it(
    'clears loading and requests collapse on rejection without marking the key loaded',
    async () => {
      const h = setup(() => Promise.reject(Error('load failed')));
      await h.controller.load(node);

      expect(h.loading).toEqual([]);
      expect(h.loaded).toEqual([]);
      expect(h.fail).toHaveBeenCalledWith('p');
      expect(h.onLoad).not.toHaveBeenCalled();
    }
  );
  it(
    'allows retry and caps failed attempts at the source limit without an onLoad success event',
    async () => {
      const load = vi.fn(() => Promise.reject(Error('no')));
      const h = setup(load);
      for (let attempt = 0; attempt < 10; attempt++)
        await h.controller.load(node);

      expect(load).toHaveBeenCalledTimes(10);
      expect(h.fail).toHaveBeenCalledTimes(9);
      expect(h.onLoad).not.toHaveBeenCalled();
      expect(h.loaded).toEqual(['p']);
      expect(h.controller.load(node)).toBeUndefined();
    }
  );
  it('does not load existing children and ignores settlement after disposal', async () => {
    let resolve!: () => void;
    const load = vi.fn(() => new Promise<void>(done => {
      resolve = done;
    }));
    const h = setup(load);

    expect(h.controller.load({ ...node, children: [{ key: 'c' }] })).toBeUndefined();
    const pending = h.controller.load(node);
    await Promise.resolve();
    h.controller.dispose();
    resolve();
    await pending;

    expect(h.onLoad).not.toHaveBeenCalled();
    expect(h.loaded).toEqual([]);
    expect(h.fail).not.toHaveBeenCalled();
  });
});
