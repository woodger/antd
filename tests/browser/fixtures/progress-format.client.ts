// Mounts the public Progress modes with the same live custom formatter.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './ProgressFormatFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing formatted Progress root');
}

const params = new URLSearchParams(location.search);
mount(Fixture, { target, props: { profile: params.get('profile') ?? 'line' } });
