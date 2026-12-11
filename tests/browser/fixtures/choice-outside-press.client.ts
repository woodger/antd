// Mounts the choice fixture against the fresh package build.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { choiceOutsideProfiles } from '../choice-outside-press-driver';
import Fixture from './ChoiceOutsidePressFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = choiceOutsideProfiles.find(entry => entry.id === query.get('profile'));
const target = document.getElementById('root');
if (!target || !profile) throw new Error('Missing choice outside press fixture');

mount(Fixture, { target, props: { profile } });
