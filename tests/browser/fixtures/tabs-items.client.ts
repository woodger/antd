// Starts the fixture using one of the three empty items prop forms.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './TabsItemsFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Tabs items fixture root');
}
const query = new URLSearchParams(location.search);
const requested = query.get('mode');
const mode = requested === 'undefined' || requested === 'array' ? requested : 'omitted';
mount(Fixture, { target, props: { mode } });
