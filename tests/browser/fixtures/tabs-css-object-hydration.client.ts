import '@woodger/antd/styles.css';
import { hydrate, tick, unmount } from 'svelte';
import TabsCssObjectFixtures from './TabsCssObjectFixtures.svelte';

declare global {
  interface Window {
    disposeTabsCssObjects?: () => Promise<void>;
  }
}

const target = document.getElementById('root');
if (!target) throw new Error('Missing Tabs CSS hydration root');

const instance = hydrate(TabsCssObjectFixtures, {
  target,
  recover: false,
  props: { initialPhase: 1 }
});
await tick();
window.disposeTabsCssObjects = () => unmount(instance);
