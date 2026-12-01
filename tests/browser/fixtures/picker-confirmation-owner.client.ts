import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './PickerConfirmationOwnerFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the picker confirmation fixture target');
}
const query = new URLSearchParams(location.search);
const profile = query.get('picker-confirmation-owner') ?? 'date:ok:unmount';
mount(Fixture, { target, props: { profile } });
