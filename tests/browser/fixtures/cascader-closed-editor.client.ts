import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import {
  closedEditorCases, type ClosedEditorProfile
} from '../cascader/cascader-closed-editor-driver';
import Fixture from './CascaderClosedEditorFixture.svelte';

const parameters = new URLSearchParams(location.search);
const profile = parameters.get('profile');
const target = document.getElementById('root');
if (!profile || !Object.hasOwn(closedEditorCases, profile) || !target) {
  throw new Error('Missing Cascader closed editor profile or mount target');
}

mount(Fixture, { target, props: { profile: profile as ClosedEditorProfile } });
