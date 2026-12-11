import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { colorProducerPanels } from '../color-picker-render-producer-driver';
import Fixture from './ColorPickerRenderProducerFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the ColorPicker producer mount target');
}

const query = new URLSearchParams(location.search);
const panel = colorProducerPanels.find(variant => variant === query.get('panel')) ?? 'original';
if (query.has('hydrate')) {
  hydrate(Fixture, { target, props: { panel, initiallyOpen: true }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { panel } });
}
