import '@woodger/antd/styles.css';
import { hydrate, unmount } from 'svelte';
import Fixture from './TreeSelectSuffixProducerFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('The TreeSelect hydration root is missing');
}
const instance = hydrate(Fixture, { target, props: { profile: 'initial-open' }, recover: false });
target.addEventListener('dispose-suffix-probe', () => { void unmount(instance); }, { once: true });
