import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './TypographyTooltipLifecycleFixture.svelte';
import { lifecycleProfiles } from '../typography/typography-tooltip-lifecycle-driver';

const query = new URLSearchParams(location.search);
const profile = lifecycleProfiles.find(value => value === query.get('profile'));
const target = document.getElementById('mount');
if (!target || !profile) {
  throw new Error('Missing the Typography tooltip lifecycle profile or mount point');
}
mount(Fixture, { target, props: { profile } });
