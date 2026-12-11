import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import TreeKeyReleaseFixture from './TreeKeyReleaseFixture.svelte';
import TreeSelectKeyReleaseFixture from './TreeSelectKeyReleaseFixture.svelte';
import { treeKeyReleaseCases, treeSelectKeyReleaseCases } from '../tree/tree-key-release-driver';

const selected = new URLSearchParams(location.search).get('scenario');
const scenario = treeKeyReleaseCases.find(entry => entry === selected);
const sample = treeSelectKeyReleaseCases.find(entry => entry.id === selected);
const target = document.getElementById('app');
if ((!scenario && !sample) || !target) {
  throw new Error('Missing tree key release scenario or mount element');
}

if (scenario) {
  mount(TreeKeyReleaseFixture, { target, props: { scenario } });
}
else if (sample) {
  mount(TreeSelectKeyReleaseFixture, { target, props: { sample } });
}
