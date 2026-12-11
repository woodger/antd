// Mounts a package fixture on a fresh page for the selected focus profile.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { tabsFocusProfiles } from '../tabs/tabs-focus-announcement-driver';
import Fixture from './TabsFocusAnnouncementFixture.svelte';

const root = document.getElementById('root');
const id = new URLSearchParams(location.search).get('profile');
const profile = tabsFocusProfiles.find(candidate => candidate.id === id);
if (!root || !profile) throw new Error('Missing Tabs focus announcement fixture');

mount(Fixture, { target: root, props: { profile } });
