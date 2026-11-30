// Mounts a Segmented control with authored labels, icons and native form radio inputs.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './SegmentedContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing structured Segmented root');
}

const params = new URLSearchParams(location.search);
mount(Fixture, { target, props: { profile: params.get('profile') ?? 'horizontal' } });
