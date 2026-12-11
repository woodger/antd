import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { tabsMoreConfirmationProfiles } from '../tabs/tabs-more-confirmation-driver';
import Fixture from './TabsMoreConfirmationFixture.svelte';

const root = document.getElementById('root');
const id = new URLSearchParams(location.search).get('profile');
const profile = tabsMoreConfirmationProfiles.find(candidate => candidate.id === id);
if (!root || !profile) throw new Error('Missing Tabs More confirmation fixture');

mount(Fixture, { target: root, props: { profile } });
