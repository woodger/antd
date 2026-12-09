import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import ColorPickerMotionFixtures from './ColorPickerMotionFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw Error('Missing the server-rendered ColorPicker fixture');
}

/** Starts strict hydration after the test records the server elements. */
const hydrateColorPicker = () => {
  const customContainer = new URLSearchParams(location.search).has('custom-container');
  hydrate(ColorPickerMotionFixtures, {
    target,
    recover: false,
    props: { caseName: 'initially-open', customContainer }
  });
  target.dataset.hydrated = 'true';
};

target.addEventListener('hydrate-color-picker', hydrateColorPicker, { once: true });
target.dataset.hydrationReady = 'true';
