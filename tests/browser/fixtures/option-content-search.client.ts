import { mount } from 'svelte';
import '@woodger/antd/styles.css';
import OptionContentSearchFixture from './OptionContentSearchFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = params.get('profile');
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing option search profile or fixture root');
}

mount(OptionContentSearchFixture, { target, props: { profile, authored: params.has('authored') } });
