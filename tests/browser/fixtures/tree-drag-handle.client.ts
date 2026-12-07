import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import TreeDragHandleFixture from './TreeDragHandleFixture.svelte';
import { treeDragHandlePhases, treeDragHandleProfiles } from '../tree/tree-drag-handle-driver';

const options = new URLSearchParams(location.search);
const profile = treeDragHandleProfiles.find(entry => entry.id === options.get('case'));
const initial = treeDragHandlePhases.find(phase => phase === options.get('phase'));
const hydrating = options.has('hydrate');
const target = document.getElementById(hydrating ? 'root' : 'mount');
if (!profile || !target) {
  throw new Error('Missing the tree drag handle profile or mount target');
}
const props = { profile, initial };

if (hydrating) {
  hydrate(TreeDragHandleFixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(TreeDragHandleFixture, { target, props });
}
