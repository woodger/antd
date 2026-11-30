<script lang="ts">
  import { Tree, type TreeMotionConfig, type TreeMotionEvent } from '@woodger/antd';
  import { untrack } from 'svelte';
  import { readTreeMotionStyles } from '../tree-motion-metrics';
  import source from './ant-design-tree-motion-css-object-reference.json' with { type: 'json' };

  type Direction = 'appear' | 'leave';
  type EventStyle = NonNullable<TreeMotionConfig['eventProps']>['style'];
  let { steady }: { steady: boolean; } = $props();
  const { settings } = source;
  const treeData = [
    { key: 'branch', title: 'Branch', children: [{ key: 'leaf', title: 'Leaf' }] },
    { key: 'next', title: 'Next' }
  ];
  const defaultExpandedKeys = untrack(() => steady ? ['branch'] : []);
  let steadyStyle = $state<EventStyle>(settings.steady);
  let starts = $state<Partial<Record<Direction, Record<string, string>>>>({});
  let trace = $state<Array<Array<string | boolean>>>([]);

  /** Records each callback against the class and styles already committed on the group. */
  function callbacks(direction: Direction) {
    const phase = 'tree-style-motion-' + direction;
    return {
      prepare(node: HTMLDivElement) {
        trace.push([direction, 'prepare', node.classList.contains(phase + '-prepare')]);
      },
      start(node: HTMLDivElement, event: null) {
        trace.push([direction, 'start', event === null, node.classList.contains(phase + '-prepare')]);
        return settings[`${direction}Start`];
      },
      active(node: HTMLDivElement, event: null) {
        trace.push([direction, 'active', event === null, node.classList.contains(phase + '-start')]);
        starts[direction] = readTreeMotionStyles(node, settings.properties).css;
        return settings[`${direction}Active`];
      },
      end(node: HTMLDivElement, event: TreeMotionEvent) {
        if ('target' in event) trace.push([direction, 'end', event.type, event.target === node]);
      }
    };
  }

  const appear = callbacks('appear');
  const leave = callbacks('leave');
  const animated: TreeMotionConfig = {
    motionName: 'tree-style-motion',
    eventProps: { style: settings.steady },
    onAppearPrepare: appear.prepare,
    onAppearStart: appear.start,
    onAppearActive: appear.active,
    onAppearEnd: appear.end,
    onLeavePrepare: leave.prepare,
    onLeaveStart: leave.start,
    onLeaveActive: leave.active,
    onLeaveEnd: leave.end
  };
  let motion = $derived<TreeMotionConfig>(steady ? {
    visible: true, motionName: 'tree-style-motion', eventProps: { style: steadyStyle }
  } : animated);
</script>

<Tree {treeData} {defaultExpandedKeys} {motion} />
<button type="button" onclick={() => { steadyStyle = settings.steadyNext; }}>
  Clear motion style
</button>
<output hidden data-probe-starts>{JSON.stringify(starts)}</output>
<output hidden data-probe-trace>{JSON.stringify(trace)}</output>
