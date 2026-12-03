<script lang="ts">
  import { tick } from 'svelte';
  import { ConfigProvider, Tree, TreeSelect, type TreeEventNode, type TreeKey } from '@woodger/antd';
  import type { TreeLoadWidget } from '../tree/tree-load-owner-driver';

  type Branch = { key: TreeKey; value: TreeKey; title: string; payload: string };
  let { widget }: { widget: TreeLoadWidget } = $props();
  let revision = $state(0);
  let expanded = $state.raw<TreeKey[]>([]);
  let loaded = $state.raw<TreeKey[]>(['known-0']);
  let query = $state('');
  let output: HTMLOutputElement;
  const events: unknown[][] = [];
  const requests = new Map<TreeKey, PromiseWithResolvers<void>>();
  let originalA: PromiseWithResolvers<void> | undefined;
  const theme = { token: { motion: false } };
  const treeData = $derived<Branch[]>([0, 'b', 'r'].map(key => ({
    key, value: key, title: `Branch ${key}/${revision}`, payload: `payload-${key}/${revision}`
  })));
  const loadData = $derived(makeLoadData(revision));
  const onLoad = $derived(makeOnLoad(revision));
  const onTreeLoad = $derived(makeOnTreeLoad(revision));

  // A callback can record its invocation without requesting a new owner render.
  function record(event: unknown[]) {
    events.push(event);
    output.textContent = JSON.stringify(events);
  }

  // Captures the original data payload and flags from the node event.
  function recordNode(node: TreeEventNode<Branch>) {
    return [node.key, node.payload, node.expanded, node.loaded, node.loading];
  }

  // Keeps the loader's owner revision in the callback that starts a request.
  function makeLoadData(owner: number) {
    return (node: TreeEventNode<Branch>) => {
      const request = Promise.withResolvers<void>();
      requests.set(node.key, request);
      if (node.key === 0) {
        originalA ??= request;
      }
      record(['start', owner, ...recordNode(node)]);
      return request.promise;
    };
  }

  // Records the original Tree event and accepts the controlled key list.
  function makeOnLoad(owner: number) {
    return (keys: TreeKey[], info: { event: 'load'; node: TreeEventNode<Branch> }) => {
      record(['finish', owner, keys, info.event, ...recordNode(info.node)]);
      loaded = keys;
    };
  }

  // Accepts the keys published through TreeSelect's declared callback.
  function makeOnTreeLoad(owner: number) {
    return (keys: TreeKey[]) => {
      record(['finish', owner, keys]);
      loaded = keys;
    };
  }

  // Starts B with different owner data while A is still pending.
  function startSecondBranch() {
    revision = 1;
    expanded = [0, 'b'];
    loaded = ['known-1'];
  }

  // Commit the new callback, data, and loaded keys before the Promise completes.
  async function finishBranch(key: TreeKey, owner: number, keys: TreeKey[]) {
    revision = owner;
    loaded = keys;
    await tick();
    settle(key);
  }

  // Completes the current request associated with a fixture control.
  function settle(key: TreeKey, error?: Error) {
    const request = requests.get(key);
    if (!request) throw new Error(`Missing pending branch ${key}`);
    if (error) request.reject(error);
    else request.resolve();
  }

</script>

<ConfigProvider {theme}>
  {#if widget === 'tree'}
    <Tree {treeData} expandedKeys={expanded} loadedKeys={loaded} {loadData} {onLoad}
      motion={false} virtual={false} />
  {:else}
    <TreeSelect {treeData} treeExpandedKeys={expanded} treeLoadedKeys={loaded}
      {loadData} {onTreeLoad} open virtual={false}
      showSearch={{ searchValue: query }} notFoundContent="No matching branches" />
  {/if}
</ConfigProvider>
<button id="start-a" onclick={() => { expanded = [0]; }}>Expand first branch</button>
<button id="start-b" onclick={startSecondBranch}>Expand second branch</button>
<button id="finish-b" onclick={() => finishBranch('b', 2, ['known-2', 'known-2'])}>
  Finish second branch
</button>
<button id="finish-a" onclick={() => finishBranch(0, 3, [...loaded, 'known-3'])}>
  Finish first branch
</button>
<button id="start-retry" onclick={() => { expanded = ['r']; }}>Expand retry branch</button>
<button id="reject-retry" onclick={() => settle('r', new Error('Request rejected'))}>
  Reject first attempt
</button>
<button id="finish-retry" onclick={() => settle('r')}>Finish retry</button>
<button id="filter-branches" onclick={() => { query = 'missing'; }}>Filter branches</button>
<button id="restore-branches" onclick={() => { query = ''; }}>Restore branches</button>
<button id="finish-original-a" onclick={() => originalA?.resolve()}>Finish original branch</button>
<output id="tree-load-events" bind:this={output} hidden></output>
