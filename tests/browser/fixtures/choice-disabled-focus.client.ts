import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { choiceDisabledFocusProfiles } from '../popup/choice-disabled-focus-driver';
import Fixture from './ChoiceDisabledFocusFixture.svelte';

const query = new URLSearchParams(location.search);
const target = document.getElementById('root');
const profile = choiceDisabledFocusProfiles.find(sample => sample.id === query.get('profile'));
if (!target || !profile) {
  throw new Error('Missing the disabled selector profile or mount target');
}

mount(Fixture, { target, props: { profile } });
