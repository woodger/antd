import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import {
  choiceFamilies, emptyOptionsCases, type EmptyOptionsProfile
} from '../choice-empty-options-driver';
import Fixture from './ChoiceEmptyOptionsFixture.svelte';

const params = new URLSearchParams(location.search);
const family = choiceFamilies.find(name => name === params.get('family'));
const profile = params.get('profile');
const target = document.getElementById('root');
if (!family || !profile || !Object.hasOwn(emptyOptionsCases, profile) || !target) {
  throw new Error('Missing empty options fixture profile or mount target');
}

mount(Fixture, { target, props: { family, profile: profile as EmptyOptionsProfile } });
