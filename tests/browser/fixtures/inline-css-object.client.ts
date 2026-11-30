// Mounts the measured inline style profiles through the built package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import AvatarCssObjects from './AvatarCssObjects.svelte';
import BadgeCssObjects from './BadgeCssObjects.svelte';
import ControlCssObjects from './ControlCssObjects.svelte';
import SkeletonCssObjects from './SkeletonCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing style fixture root');
}

const fixtures = {
  avatar: AvatarCssObjects, badge: BadgeCssObjects, control: ControlCssObjects,
  skeleton: SkeletonCssObjects
};
const query = new URLSearchParams(location.search);
const fixture = query.get('fixture');
if (fixture !== 'avatar' && fixture !== 'badge' && fixture !== 'control' && fixture !== 'skeleton') {
  throw new Error('Missing inline style fixture');
}

mount(fixtures[fixture], { target });
