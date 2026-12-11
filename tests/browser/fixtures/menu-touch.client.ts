import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { menuTouchProfiles } from '../menu/menu-touch-driver';
import MenuTouchFixture from './MenuTouchFixture.svelte';

const target = document.getElementById('root');
const query = new URLSearchParams(location.search);
const profileId = query.get('profile');
const profile = menuTouchProfiles.find(candidate => candidate.id === profileId);
if (!target || !profile) {
  throw new Error('Missing Menu touch fixture or profile');
}

mount(MenuTouchFixture, { target, props: { profile } });
