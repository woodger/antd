// Mounts the packaged InputNumber in a field, spinner, or fallback profile.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import InputNumberContentFixtures from './InputNumberContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing InputNumber content fixture root');
}

const query = new URLSearchParams(location.search);
const name = query.get('profile');
const profile = name === 'spinner' || name === 'sentinels' ? name : 'field';
document.documentElement.dir = profile === 'spinner' ? 'rtl' : 'ltr';
mount(InputNumberContentFixtures, { target, props: { profile } });
