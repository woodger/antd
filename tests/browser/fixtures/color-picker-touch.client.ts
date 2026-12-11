import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { colorPickerTouchProfiles } from '../color-picker/color-picker-touch-driver';
import ColorPickerTouchFixture from './ColorPickerTouchFixture.svelte';

const target = document.getElementById('root');
const id = new URLSearchParams(location.search).get('profile');
const profile = colorPickerTouchProfiles.find(candidate => candidate.id === id);
if (!target || !profile) {
  throw new Error('Missing ColorPicker touch fixture or profile');
}

mount(ColorPickerTouchFixture, { target, props: { profile } });
