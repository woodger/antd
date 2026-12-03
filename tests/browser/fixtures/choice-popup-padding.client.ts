import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './ChoicePopupPaddingFixture.svelte';
import { paddingFields, paddingProfiles } from '../popup/choice-popup-padding-driver';

const query = new URLSearchParams(location.search);
const field = paddingFields.find(value => value === query.get('field'));
const profile = paddingProfiles.find(value => value === query.get('profile'));
const target = document.getElementById('mount');
if (!target || !field || !profile) {
  throw new Error('Missing the popup padding fixture target or profile');
}
mount(Fixture, { target, props: { field, profile } });
