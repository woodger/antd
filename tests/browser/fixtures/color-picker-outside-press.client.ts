// Mounts the outside press fixture against the built Svelte package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { colorPickerOutsideProfiles } from '../color-picker/color-picker-outside-press-driver';
import Fixture from './ColorPickerOutsidePressFixture.svelte';

const id = new URLSearchParams(location.search).get('profile');
const profile = colorPickerOutsideProfiles.find(entry => entry.id === id);
const target = document.getElementById('root');
if (!target || !profile) throw new Error('Missing ColorPicker outside press fixture');

mount(Fixture, { target, props: { profile } });
