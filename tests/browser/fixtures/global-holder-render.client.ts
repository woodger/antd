// Монтирует стенд статических Modal из собранного публичного пакета.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import GlobalHolderRenderFixture from './GlobalHolderRenderFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing global holder fixture root');
}

mount(GlobalHolderRenderFixture, { target });
