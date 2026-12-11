import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { floatGroupOwnerProfiles } from '../float-button/float-group-owner-driver';
import FloatGroupOwnerFixture from './FloatGroupOwnerFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = floatGroupOwnerProfiles.find(value => value === query.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the FloatButtonGroup owner profile or mount target');
}

mount(FloatGroupOwnerFixture, { target, props: { profile } });
