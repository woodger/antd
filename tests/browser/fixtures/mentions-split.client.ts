// Mounts the packaged editor for the selected separator profile.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './MentionsSplitFixture.svelte';

const target = document.getElementById('root');
const profileId = new URLSearchParams(location.search).get('mentions-split');
if (!target || !profileId) {
  throw new Error('Missing the Mentions split test target or profile');
}

mount(Fixture, { target, props: { profileId } });
