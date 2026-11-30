// Mounts the Listy semantic style case through the public package entry point.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import ListyCssObjects from './ListyCssObjects.svelte';

const root = document.getElementById('root');
if (!root) {
  throw new Error('Missing Listy style fixture root');
}

const params = new URLSearchParams(location.search);
mount(ListyCssObjects, { target: root, props: { profile: params.get('profile') ?? 'raw' } });
