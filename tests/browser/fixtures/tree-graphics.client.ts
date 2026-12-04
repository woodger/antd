import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import TreeGraphicsFixture from './TreeGraphicsFixture.svelte';
import { treeGraphicPhases, treeGraphicProfiles } from '../tree/tree-graphics-driver';

const options = new URLSearchParams(location.search);
const profile = treeGraphicProfiles.find(entry => entry.id === options.get('case'));
const initialPhase = treeGraphicPhases.find(phase => phase === options.get('phase'));
const hydrating = options.has('hydrate');
const target = document.getElementById(hydrating ? 'root' : 'mount');
if (!profile || !target) {
  throw new Error('Missing the Tree graphics profile or mount target');
}
const props = { profile, initialPhase };

if (hydrating) {
  hydrate(TreeGraphicsFixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(TreeGraphicsFixture, { target, props });
}
