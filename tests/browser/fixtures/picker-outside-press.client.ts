// Mounts the picker outside-press fixture against the package build.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { pickerOutsideProfiles } from '../picker/picker-outside-press-driver';
import Fixture from './PickerOutsidePressFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = pickerOutsideProfiles.find(entry => entry.id === query.get('profile'));
const target = document.getElementById('root');
if (!target || !profile) throw new Error('Missing outside picker press fixture');

mount(Fixture, { target, props: { profile } });
