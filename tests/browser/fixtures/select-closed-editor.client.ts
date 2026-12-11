import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import {
  selectClosedEditorCases, type SelectClosedEditorProfile
} from '../choice-closed-editor-driver';
import Fixture from './SelectClosedEditorFixture.svelte';

const parameters = new URLSearchParams(location.search);
const profile = parameters.get('profile');
const target = document.getElementById('root');
if (!profile || !Object.hasOwn(selectClosedEditorCases, profile) || !target) {
  throw new Error('Missing Select closed editor profile or mount target');
}

mount(Fixture, { target, props: { profile: profile as SelectClosedEditorProfile } });
