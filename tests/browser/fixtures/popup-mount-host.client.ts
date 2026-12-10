import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import Fixture from './PopupMountHostFixture.svelte';

const target = document.getElementById('root');
if (!target) throw new Error('Missing popup hydration target');

hydrate(Fixture, { target, props: { family: 'popover', start: 'open' }, recover: false });
target.dataset.hydrated = 'true';
