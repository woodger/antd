import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import PickerRetainedRenderFixture from './PickerRetainedRenderFixture.svelte';
import { pickerRetainedRenderCases } from '../picker-retained-render-driver';

const options = new URLSearchParams(location.search);
const name = options.get('case');
const profile = pickerRetainedRenderCases.find(entry => entry.id === name);
const target = document.getElementById('mount');
if (!profile || !target) {
  throw new Error('Missing the retained picker profile or mount target');
}

mount(PickerRetainedRenderFixture, { target, props: { profile } });
