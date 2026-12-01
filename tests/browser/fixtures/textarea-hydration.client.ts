import '@woodger/antd/styles.css';
import { hydrate, type ComponentProps } from 'svelte';
import Fixture from './TextAreaHydrationFixture.svelte';

interface Activation {
  target: HTMLElement;
  props: ComponentProps<typeof Fixture>;
}

const host = document.getElementById('root');
if (!host) throw new Error('Missing TextArea hydration host');

host.addEventListener('hydrate-textarea', event => {
  const { target, props } = (event as CustomEvent<Activation>).detail;
  hydrate(Fixture, { target, props, recover: false });
  host.dataset.hydrated = 'true';
}, { once: true });
host.dataset.hydrationReady = 'true';
