import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { autoCompleteKeyboardProfiles } from '../auto-complete/auto-complete-keyboard-driver';
import Fixture from './AutoCompleteKeyboardFixture.svelte';

const query = new URLSearchParams(location.search);
const editor = query.get('editor');
const profile = autoCompleteKeyboardProfiles.find(item => item.id === query.get('profile'));
const target = document.getElementById('mount');
if (!target || !profile || (editor !== 'default' && editor !== 'component' && editor !== 'snippet')) {
  throw new Error('Missing AutoComplete keyboard fixture parameters');
}

mount(Fixture, { target, props: { editor, profile } });
