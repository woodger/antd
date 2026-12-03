import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { selectKeyProfiles } from '../select/select-held-keys-driver';
import Fixture from './SelectHeldKeysFixture.svelte';

const target = document.getElementById('mount');
const id = new URLSearchParams(location.search).get('profile');
const profile = selectKeyProfiles.find(entry => entry.id === id);
if (!target || !profile) {
  throw new Error('Missing the held-key fixture target or profile');
}
mount(Fixture, { target, props: { profile } });
