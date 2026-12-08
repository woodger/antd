// Hydrates the native editor already rendered by the package.
import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import AutoCompleteNullableValueFixture from './AutoCompleteNullableValueFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing nullable AutoComplete fixture root');
}

const params = new URLSearchParams(location.search);
const editor = params.get('editor') === 'textarea' ? 'textarea' : 'input';
hydrate(AutoCompleteNullableValueFixture, { target, props: { editor }, recover: false });
target.dataset.hydrated = 'true';
