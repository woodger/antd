import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './PickerPlaceholderFixture.svelte';
import { pickerPlaceholderCases } from './picker-placeholder-cases';

const id = new URLSearchParams(location.search).get('sample');
const sample = pickerPlaceholderCases.find(candidate => candidate.id === id);
const target = document.getElementById('root');
if (!sample || !target) {
  throw new Error('Missing picker placeholder sample or host');
}

mount(Fixture, { target, props: { sample } });
