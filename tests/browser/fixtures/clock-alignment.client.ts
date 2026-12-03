import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import ClockAlignmentFixture from './ClockAlignmentFixture.svelte';
import { clockAlignmentProfiles } from '../picker/clock-alignment-driver';

const name = new URLSearchParams(location.search).get('profile');
const profile = clockAlignmentProfiles.find(entry => entry.name === name);
const target = document.getElementById('app');
if (!profile || !target) throw new Error('Missing clock alignment profile or mount element');

mount(ClockAlignmentFixture, { target, props: { profile } });
