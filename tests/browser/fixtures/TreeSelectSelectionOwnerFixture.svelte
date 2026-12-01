<script lang="ts">
  import { TreeSelect } from '@woodger/antd';
  import { flushSync } from 'svelte';

  let { profile }: { profile: string; } = $props();
  const initial = [
    { key: 'a', value: 'a', title: 'Alpha', marker: 'first-a' },
    { key: 'b', value: 'b', title: 'Beta', marker: 'first-b' }
  ];
  let ownerRevision = $state(0);
  let mounted = $state(true);
  let events = $state<unknown[][]>([]);
  const multiple = $derived(profile === 'deselect'
    || profile === 'mode-swap' && ownerRevision === 0);
  const treeData = $derived(ownerRevision === 0 ? initial : initial.map(node => ({
    ...node, marker: 'new-' + node.value
  })));
  const onSelect = $derived(callback('select', ownerRevision));
  const onDeselect = $derived(callback('deselect', ownerRevision));

  function change(value: unknown) {
    events.push(['change', value]);
    flushSync(() => {
      ownerRevision++;
      if (profile.endsWith('unmount')) mounted = false;
    });
  }

  /** Capture the callback revision and node record seen by the owner. */
  function callback(kind: 'select' | 'deselect', revision: number) {
    return function report(value: unknown, node: unknown) {
      const marker = node && typeof node === 'object' ? Reflect.get(node, 'marker') : null;
      events.push([kind, revision, value, marker]);
    };
  }
</script>

{#if mounted}
  <TreeSelect id="tree-owner-editor" showSearch style="width:240px;" {treeData} {multiple}
    defaultValue={profile === 'deselect' ? ['a'] : undefined}
    virtual={false} transitionName="" onChange={change} {onSelect} {onDeselect}
    onOpenChange={open => events.push(['open', open])} />
{/if}
<output id="tree-owner-events" hidden>{JSON.stringify(events)}</output>
