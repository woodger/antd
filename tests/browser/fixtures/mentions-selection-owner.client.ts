import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './MentionsSelectionOwnerFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Mentions selection fixture target');
}
const query = new URLSearchParams(location.search);
const profile = query.get('mentions-selection-owner') ?? 'replace-click';
mount(Fixture, { target, props: { profile } });
