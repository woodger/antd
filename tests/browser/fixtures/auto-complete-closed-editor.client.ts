import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import {
  autoCompleteClosedEditorCases, type AutoCompleteClosedEditorProfile
} from '../choice-closed-editor-driver';
import Fixture from './AutoCompleteClosedEditorFixture.svelte';

const parameters = new URLSearchParams(location.search);
const profile = parameters.get('profile');
const target = document.getElementById('root');
if (!profile || !Object.hasOwn(autoCompleteClosedEditorCases, profile) || !target) {
  throw new Error('Missing AutoComplete closed editor profile or mount target');
}

mount(Fixture, { target, props: { profile: profile as AutoCompleteClosedEditorProfile } });
