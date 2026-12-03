import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import MasonryContentFixture from './MasonryContentFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Masonry content fixture root');
}

mount(MasonryContentFixture, { target });
