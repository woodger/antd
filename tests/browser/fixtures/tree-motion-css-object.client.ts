// Mounts the motion style case from the same public package used by consuming applications.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import TreeMotionCssObjects from './TreeMotionCssObjects.svelte';

const root = document.getElementById('root');
if (!root) {
  throw new Error('Missing Tree motion style fixture root');
}

const params = new URLSearchParams(location.search);
mount(TreeMotionCssObjects, { target: root, props: { steady: params.get('profile') === 'steady' } });
