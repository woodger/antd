import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './ChoicePopupContentFixture.svelte';
import { contentFields, contentProfiles } from '../popup/choice-popup-content-driver';

const query = new URLSearchParams(location.search);
const field = contentFields.find(value => value === query.get('field'));
const profile = contentProfiles.find(value => value === query.get('profile'));
const target = document.getElementById('mount');
if (!target || !field || !profile) {
  throw new Error('Missing the popup content fixture target or profile');
}
mount(Fixture, { target, props: { field, profile } });
