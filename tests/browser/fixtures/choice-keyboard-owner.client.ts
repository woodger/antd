import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { choiceKeyboardProfiles } from '../choice-keyboard-owner-driver';
import Fixture from './ChoiceKeyboardOwnerFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = choiceKeyboardProfiles.find(item => item.id === query.get('profile'));
const editor = query.get('editor');
const target = document.getElementById('mount');
if (!target || !profile || (editor !== 'default' && editor !== 'replacement')) {
  throw new Error('Missing the keyboard owner fixture parameters');
}

mount(Fixture, { target, props: { profile, editor } });
