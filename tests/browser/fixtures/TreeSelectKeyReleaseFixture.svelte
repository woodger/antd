<script lang="ts">
  import { TreeSelect, type TreeKey, type TreeSelectProps, type TreeSelectRef } from '@woodger/antd';
  import {
    treeSelectLoadingBranches,
    treeSelectReleaseData,
    type TreeSelectKeyReleaseCase
  } from '../tree/tree-key-release-driver';

  let { sample }: { sample: TreeSelectKeyReleaseCase } = $props();
  let open = $state(true);
  let control = $state<TreeSelectRef>();
  let owner = $state<'initial' | 'accepted' | 'released'>('initial');
  let treeExpandedKeys = $derived(sample.loading
    ? owner === 'initial' ? [0] : [0, 'second']
    : owner === 'released' ? undefined : ['parent']);
  let treeLoadedKeys = $derived(sample.loading && owner === 'accepted' ? [0, 'known'] : undefined);
  let output: HTMLOutputElement;
  const events: unknown[][] = [];
  const requests = new Map<TreeKey, PromiseWithResolvers<void>>();

  // Records panel callbacks before an owner accepts any new keys.
  function record(event: unknown[]) {
    events.push(event);
    output.textContent = JSON.stringify(events);
  }

  // Retains pending requests until the fixture completes them.
  const loadData: NonNullable<TreeSelectProps['loadData']> = node => {
    const request = Promise.withResolvers<void>();
    requests.set(node.key, request);
    record(['start', node.key]);
    return request.promise;
  };

  // Resolves the current request for a branch.
  function finish(key: TreeKey) {
    const request = requests.get(key);
    if (!request) {
      throw new Error(`No pending TreeSelect load for ${key}`);
    }

    requests.delete(key);
    request.resolve();
  }
</script>

<TreeSelect bind:this={control} {open} multiple virtual={false} showSearch={{ filterTreeNode: false }}
  treeData={sample.loading ? treeSelectLoadingBranches : treeSelectReleaseData}
  treeDefaultExpandedKeys={sample.treeDefaultExpandedKeys}
  treeDefaultExpandAll={sample.treeDefaultExpandAll} {treeExpandedKeys} {treeLoadedKeys}
  onTreeExpand={keys => record(['expand', keys])} loadData={sample.loading ? loadData : undefined}
  onTreeLoad={keys => record(['finish', keys])} />
{#if sample.loading}
  <button id="finish-first" onclick={() => finish(0)}>Complete first branch</button>
  <button id="finish-second" onclick={() => finish('second')}>Complete second branch</button>
{/if}
{#if sample.id === 'select-unseeded'}
  <button id="close-select" onclick={() => { open = false; }}>Close panel</button>
  <button id="expand-spare" onclick={() => control?.scrollTo({ key: 'spare', autoExpand: true })}>
    Expand spare branch while closed
  </button>
  <button id="open-select" onclick={() => { open = true; }}>Open panel</button>
{/if}
<button id="accept-tree-keys" onclick={() => { owner = 'accepted'; }}>Supply new keys</button>
<button id="release-tree-keys" onclick={() => { owner = 'released'; }}>Release keys</button>
<output id="tree-release-events" bind:this={output} hidden></output>
