import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { searchProducerModes } from '../cascader/cascader-search-producer-driver';
import CascaderSearchProducerFixture from './CascaderSearchProducerFixture.svelte';

const query = new URLSearchParams(location.search);
const mode = searchProducerModes.find(item => item === query.get('mode'));
const target = document.getElementById('root');
if (!target || !mode) {
  throw new Error('Missing the Cascader search producer mode or target');
}

mount(CascaderSearchProducerFixture, { target, props: { mode } });
