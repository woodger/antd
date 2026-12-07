<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, DirectoryTree, Tree, type TreeDraggable } from '@woodger/antd';
  import {
    treeDragHandlePhases, treeDragHandleRows, treeDragHandleValues,
    type TreeDragHandlePhase, type TreeDragHandleProfile, type TreeDragHandleRow
  } from '../tree/tree-drag-handle-driver';

  let { profile, initial = 'default' }: {
    profile: TreeDragHandleProfile;
    initial?: TreeDragHandlePhase;
  } = $props();
  let index = $state(untrack(() => treeDragHandlePhases.indexOf(initial)));
  let phase = $derived(treeDragHandlePhases[index]);
  let Widget = $derived(profile.id === 'tree' ? Tree : DirectoryTree);
  let events = $state<string[]>([]);
  let actionClicks = $state(0);
  let draggable = $derived(dragging(phase));
  const theme = { token: { motion: false } };

  /** Reads the original row's predicate field. */
  function movable(row: TreeDragHandleRow) {
    return row.movable;
  }

  /** Selects the option form while leaving the key data and callbacks in place. */
  function dragging(phase: TreeDragHandlePhase): TreeDraggable<TreeDragHandleRow> {
    switch (phase) {
      case 'default':
        return true;
      case 'predicate':
        return movable;
      case 'markup':
        return { nodeDraggable: movable, icon: ['·', [grip, 0, false, null], action] };
      case 'off':
        return false;
      default:
        return { nodeDraggable: movable, icon: treeDragHandleValues[phase] };
    }
  }
</script>

{#snippet grip()}<em data-drag-handle-part="grip">Grip</em>{/snippet}
{#snippet action()}<button type="button" data-drag-handle-part="action"
  onkeydown={event => event.stopPropagation()} onclick={() => actionClicks++}>Grip action</button>{/snippet}
<section id="tree-drag-handle" data-phase={phase}>
  <button type="button" onclick={() => index++}>Next drag handle</button>
  <input aria-label="Drag handle draft" />
  <ConfigProvider {theme} direction={profile.direction} iconPrefixCls="grip-icon">
    <div style="width:420px">
      <Widget treeData={treeDragHandleRows} {draggable} prefixCls={profile.prefix}
        blockNode virtual={false} motion={false} expandAction={false}
        defaultSelectedKeys={['source']}
        onDragStart={info => events.push('start:' + info.node.key + ':' + (info.event instanceof DragEvent))}
        onDrop={info => events.push('drop:' + info.dragNode.key + ':' + info.node.key + ':' + info.dropToGap)}
        onDragEnd={info => events.push('end:' + info.node.key)} />
    </div>
  </ConfigProvider>
  <output id="tree-drag-handle-events">{JSON.stringify(events)}</output>
  <output aria-label="Grip actions">{actionClicks}</output>
</section>
