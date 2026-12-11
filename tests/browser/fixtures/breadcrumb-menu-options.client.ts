import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { breadcrumbMenuOptionProfiles } from '../breadcrumb/breadcrumb-menu-options-driver';
import Fixture from './BreadcrumbMenuOptionsFixture.svelte';

const root = document.getElementById('root');
const id = new URLSearchParams(location.search).get('profile');
const profile = breadcrumbMenuOptionProfiles.find(profile => profile === id);
if (!root || !profile) throw new Error('Missing Breadcrumb menu options sample');

mount(Fixture, { target: root, props: { profile } });
