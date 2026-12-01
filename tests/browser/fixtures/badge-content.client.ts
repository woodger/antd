// Mounts Badge with count and status content that changes while its owner retains focus.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './BadgeContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Badge content root');
}

const params = new URLSearchParams(location.search);
mount(Fixture, { target, props: { profile: params.get('profile') ?? 'wrapped' } });
