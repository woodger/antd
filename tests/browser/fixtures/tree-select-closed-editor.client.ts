import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import {
  treeSelectClosedEditorCases, type ClosedEditorProfile
} from '../choice-closed-editor-driver';
import Fixture from './TreeSelectClosedEditorFixture.svelte';

const parameters = new URLSearchParams(location.search);
const profile = parameters.get('profile');
const target = document.getElementById('root');
if (!profile || !Object.hasOwn(treeSelectClosedEditorCases, profile) || !target) {
  throw new Error('Missing TreeSelect closed editor profile or mount target');
}

mount(Fixture, { target, props: { profile: profile as ClosedEditorProfile } });
