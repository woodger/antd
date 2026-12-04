// Mounts the packaged popup-click fixture for one source profile.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import reference from '../../reference/ant-design-tooltip-popup-click.json';
import Fixture from './TooltipPopupClickFixture.svelte';

const target = document.getElementById('root');
const id = new URLSearchParams(location.search).get('tooltip-popup-click');
const sample = reference.cases.find(({ profile }) => profile.id === id);
if (!target || !sample) {
  throw new Error('Missing the popup-click fixture target or profile');
}

mount(Fixture, { target, props: { profile: sample.profile } });
