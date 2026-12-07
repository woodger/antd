import { render } from 'svelte/server';
import type { TreeDragHandlePhase, TreeDragHandleProfile } from '../tree/tree-drag-handle-driver';
import TreeDragHandleFixture from './TreeDragHandleFixture.svelte';

/** Renders the publicly exported tree with the requested handle before hydration. */
export function renderTreeDragHandle(profile: TreeDragHandleProfile, initial?: TreeDragHandlePhase) {
  return render(TreeDragHandleFixture, { props: { profile, initial } });
}
