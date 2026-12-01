// Mounts the four picker entry points with live structured preset labels.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './PickerPresetLabelFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing picker preset label root');
}

const params = new URLSearchParams(location.search);
mount(Fixture, { target, props: { profile: params.get('profile') ?? 'date-single' } });
