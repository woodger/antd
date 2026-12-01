import { hydrate } from 'svelte';
import '@woodger/antd/styles.css';
import InputNativeResetFixtures from './InputNativeResetFixtures.svelte';

const root = document.getElementById('root');
if (!root) throw new Error('Missing hydration target');
const query = new URLSearchParams(location.search);
const profile = query.get('profile') ?? 'input';

hydrate(InputNativeResetFixtures, { target: root, props: { profile, controlled: true } });
root.dataset.hydrated = 'true';
