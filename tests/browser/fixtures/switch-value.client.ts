import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { switchValueProfiles } from '../switch/switch-value-driver';
import SwitchValueFixture from './SwitchValueFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = switchValueProfiles.find(entry => entry.id === query.get('profile'));
const binding = query.get('refuse');
const refuse = binding === 'checked' || binding === 'value' ? binding : undefined;
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the Switch ownership profile or its mount target');
}

mount(SwitchValueFixture, { target, props: { profile, refuse } });
