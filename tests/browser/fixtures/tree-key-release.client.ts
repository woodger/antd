import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import TreeKeyReleaseFixture from './TreeKeyReleaseFixture.svelte';
import { treeKeyReleaseCases } from '../tree/tree-key-release-driver';

const selected = new URLSearchParams(location.search).get('scenario');
const scenario = treeKeyReleaseCases.find(entry => entry === selected);
const target = document.getElementById('app');
if (!scenario || !target) {
  throw new Error('Missing tree key release scenario or mount element');
}

mount(TreeKeyReleaseFixture, { target, props: { scenario } });
