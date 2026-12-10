import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { floatMotionProfiles } from '../float-button/float-button-motion-theme-driver';
import FloatButtonMotionThemeFixture from './FloatButtonMotionThemeFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = Object.keys(floatMotionProfiles).find(key => key === query.get('profile')) as
  keyof typeof floatMotionProfiles | undefined;
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the FloatButton motion profile or mount target');
}

mount(FloatButtonMotionThemeFixture, { target, props: { profile } });
