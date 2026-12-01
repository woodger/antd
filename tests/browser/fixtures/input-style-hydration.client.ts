import { hydrate } from 'svelte';
import '@woodger/antd/styles.css';
import InputStyleFixtures from './InputStyleFixtures.svelte';

const root = document.getElementById('root');
if (!root) throw new Error('Missing hydration target');
const query = new URLSearchParams(location.search);
const profile = query.get('profile') ?? 'input';

hydrate(InputStyleFixtures, { target: root, props: { profile } });
root.dataset.hydrated = 'true';
