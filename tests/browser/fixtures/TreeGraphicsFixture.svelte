<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ConfigProvider, DirectoryTree, Tree, enUS, type TreeEventNode, type TreeIconContent,
    type TreeKey, type TreeProps
  } from '@woodger/antd';
  import {
    treeGraphicPhases, treeGraphicValues, type TreeGraphicPhase, type TreeGraphicProfile
  } from '../tree/tree-graphics-driver';

  type Row = { key: string; title: string; caption: string; };
  type Choices = Pick<TreeProps<Row>, 'icon' | 'switcherIcon' | 'switcherLoadingIcon' | 'showLine' | 'showIcon'>
    & { own?: TreeIconContent<Row>; ownIcon?: TreeIconContent<Row>; pending?: TreeIconContent<Row>; };

  let { profile, initialPhase = 'composed' }: {
    profile: TreeGraphicProfile;
    initialPhase?: TreeGraphicPhase;
  } = $props();
  let index = $state(untrack(() => treeGraphicPhases.indexOf(initialPhase)));
  let phase = $derived(treeGraphicPhases[index]);
  let Widget = $derived(profile.id === 'directory' ? DirectoryTree : Tree);
  let expandedKeys = $state.raw<TreeKey[]>(['root']);
  let events = $state<string[]>([]);
  const request = Promise.withResolvers<void>();
  let { own, ownIcon, pending, ...choices } = $derived(graphics(phase));
  let treeData = $derived<NonNullable<TreeProps<Row>['treeData']>>([
    { key: 'root', title: 'Root', caption: 'R', isLeaf: false, children: [
      { key: 'leaf', title: 'Leaf', caption: 'L', isLeaf: true },
      { key: 'own-leaf', title: 'Own leaf', caption: 'O', isLeaf: true, switcherIcon: own }
    ] },
    { key: 'pending', title: 'Pending branch', caption: 'P', isLeaf: phase === 'pending-leaf',
      switcherIcon: pending },
    { key: 'own', title: 'Own branch', caption: 'B', isLeaf: false,
      switcherIcon: own, icon: ownIcon, children: [{ key: 'nested', title: 'Nested', isLeaf: true }] }
  ]);

  /** Selects static, computed and standard graphics through the real public props. */
  function graphics(phase: TreeGraphicPhase): Choices {
    switch (phase) {
      case 'composed':
        return {
          showIcon: true,
          icon: ['(', [rowMark, 0, false], ')'],
          switcherIcon: ['[', [branchMark, 0], ']'],
          showLine: { showLeafIcon: ['{', [leafMark, 0], '}'] },
          own: ['[', [ownMark, 0], ']'],
          ownIcon: ['{', [ownMark, 0], '}']
        };
      case 'computed':
        return {
          showIcon: true,
          icon: { render: node => [node.caption, [false, 0]] },
          switcherIcon: { render: node => node.key === 'pending' ? undefined : [node.caption, 0] },
          showLine: { showLeafIcon: { render: node => node.isLeaf && [node.caption, 0] } },
          own: { render: node => node.isLeaf ? null : false },
          ownIcon: { render: () => false }
        };
      case 'pending':
        return { showIcon: true, showLine: true, switcherLoadingIcon: [0, [branchMark]] };
      case 'pending-leaf':
        return { showIcon: false, showLine: true, switcherLoadingIcon: waitMark };
      case 'pending-own':
        return { showIcon: true, showLine: true, switcherLoadingIcon: waitMark, pending: [ownMark, 0] };
      case 'defaults':
        return { showIcon: true, showLine: true };
      default: {
        const value = treeGraphicValues[phase];
        return {
          showIcon: true, icon: value, switcherIcon: value, own: value, ownIcon: value,
          showLine: phase === 'null' ? false : { showLeafIcon: phase === 'false' ? true : value }
        };
      }
    }
  }

  /** Holds one request open across changes to both the node and its graphics. */
  function load(node: TreeEventNode<Row>) {
    events.push('load:' + node.key);
    return request.promise;
  }

  /** Advances the owner options and settles the lazy branch at the end. */
  function advance() {
    index++;
    if (phase === 'defaults') {
      request.resolve();
    }
  }
</script>

{#snippet rowMark()}<i data-tree-graphic="row">I</i>{/snippet}
{#snippet branchMark()}<em data-tree-graphic="branch">B</em>{/snippet}
{#snippet leafMark()}<em data-tree-graphic="leaf">L</em>{/snippet}
{#snippet ownMark()}<strong data-tree-graphic="own">O</strong>{/snippet}
{#snippet waitMark()}<em data-tree-graphic="loading">wait</em>{/snippet}
<section id="tree-graphics" data-phase={phase}>
  <button type="button" onclick={advance}>Next tree graphics</button>
  <input aria-label="Tree graphics draft" />
  <ConfigProvider locale={enUS} direction={profile.direction} theme={{ token: { motion: false } }}>
    <Widget {...choices} prefixCls={profile.prefix} {treeData} {expandedKeys}
      defaultSelectedKeys={['root']} expandAction={false} virtual={false} motion={false}
      loadData={load}
      onLoad={keys => events.push('settled:' + keys.join(','))}
      onExpand={(keys, info) => {
        expandedKeys = keys;
        events.push('expand:' + info.node.key + ':' + info.expanded);
      }} />
  </ConfigProvider>
  <output id="tree-graphics-events">{JSON.stringify(events)}</output>
</section>
