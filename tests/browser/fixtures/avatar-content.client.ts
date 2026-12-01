// Mounts the public Avatar with the reference's fixed or responsive size.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './AvatarContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Avatar content root');
}

const params = new URLSearchParams(location.search);
mount(Fixture, { target, props: { id: params.get('profile') ?? 'numeric' } });
