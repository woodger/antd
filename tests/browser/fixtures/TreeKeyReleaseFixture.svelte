<script lang="ts">
  import { Tree, type TreeKey, type TreeProps } from '@woodger/antd';
  import {
    loadingBranches,
    suppliedTreeKeys,
    treeKeyReleaseDefaults,
    type TreeKeyReleaseCase
  } from '../tree/tree-key-release-driver';

  let { scenario }: { scenario: TreeKeyReleaseCase } = $props();
  let owner = $state<'initial' | 'accepted' | 'released'>('initial');
  let supplied = $derived(owner === 'released'
    ? { expandedKeys: undefined, selectedKeys: undefined, checkedKeys: undefined }
    : suppliedTreeKeys(scenario, owner === 'accepted'));
  let loadedKeys = $derived(owner === 'accepted' ? [0, 'known'] : undefined);
  let output: HTMLOutputElement;
  const events: unknown[][] = [];
  const requests = new Map<TreeKey, PromiseWithResolvers<void>>();

  // Records callbacks without accepting the requested change.
  function record(event: unknown[]) {
    events.push(event);
    output.textContent = JSON.stringify(events);
  }

  const expand: NonNullable<TreeProps['onExpand']> = (keys, info) => {
    record(['expand', keys, info.node.key, info.expanded]);
  };
  const select: NonNullable<TreeProps['onSelect']> = (keys, info) => {
    record(['select', keys, info.node.key, info.selected]);
  };
  const check: NonNullable<TreeProps['onCheck']> = (keys, info) => {
    record(['check', keys, info.node.key, info.checked, info.halfCheckedKeys ?? null]);
  };

  // Keeps pending work alive across changes to the loaded key owner.
  const loadData: NonNullable<TreeProps['loadData']> = node => {
    const request = Promise.withResolvers<void>();
    requests.set(node.key, request);
    record(['start', node.key]);
    return request.promise;
  };
  const onLoad: NonNullable<TreeProps['onLoad']> = (keys, info) => {
    record(['finish', info.node.key, keys]);
  };

  // Completes only the attempt currently pending for the requested key.
  function finish(key: TreeKey) {
    const request = requests.get(key);
    if (!request) {
      throw new Error(`No pending load for ${key}`);
    }

    requests.delete(key);
    request.resolve();
  }
</script>

{#if scenario === 'loading'}
  <Tree treeData={loadingBranches} defaultExpandedKeys={[0]} {loadedKeys}
    {loadData} {onLoad} motion={false} virtual={false} />
  <button id="finish-first" onclick={() => finish(0)}>Complete first branch</button>
  <button id="finish-second" onclick={() => finish('second')}>Complete second branch</button>
{:else}
  <Tree {...treeKeyReleaseDefaults} {...supplied} motion={false} multiple={scenario !== 'strict'}
    checkStrictly={scenario === 'strict'} autoExpandParent={scenario === 'auto-parent'}
    onSelect={select} onCheck={check} onExpand={expand} />
{/if}
<button id="accept-tree-keys" onclick={() => { owner = 'accepted'; }}>Supply new keys</button>
<button id="release-tree-keys" onclick={() => { owner = 'released'; }}>Release keys</button>
<output id="tree-release-events" bind:this={output} hidden></output>
