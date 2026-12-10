import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import {
  controlledQueryProfiles, type ControlledQueryProfile
} from '../auto-complete/auto-complete-controlled-query-driver';
import Fixture from './AutoCompleteControlledQueryFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = query.get('profile');
const target = document.getElementById('root');
if (!profile || !Object.hasOwn(controlledQueryProfiles, profile) || !target) {
  throw new Error('Missing AutoComplete controlled query profile or mount target');
}

mount(Fixture, { target, props: { profile: profile as ControlledQueryProfile } });
