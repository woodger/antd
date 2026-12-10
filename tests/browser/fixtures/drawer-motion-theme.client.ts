import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { drawerMotionThemeProfiles } from '../drawer/drawer-motion-theme-driver';
import DrawerMotionThemeFixture from './DrawerMotionThemeFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = drawerMotionThemeProfiles.find(name => name === query.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) throw new Error('Missing the Drawer motion example or its mount target');

mount(DrawerMotionThemeFixture, { target, props: { profile } });
