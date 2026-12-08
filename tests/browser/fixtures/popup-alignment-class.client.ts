// Runs the same fixture against the built package for mount and strict hydration.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { alignmentClassProfiles } from '../popup/popup-alignment-class-driver';
import Fixture from './PopupAlignmentClassFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = alignmentClassProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing popup alignment class profile or mount target');
}

if (params.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
