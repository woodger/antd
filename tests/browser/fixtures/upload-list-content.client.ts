import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import UploadListContentFixture from './UploadListContentFixture.svelte';
import { uploadListContentProfiles } from '../upload/upload-list-content-driver';

const options = new URLSearchParams(location.search);
const profile = uploadListContentProfiles.find(entry => entry.id === options.get('case'));
const hydrating = options.has('hydrate');
const target = document.getElementById(hydrating ? 'root' : 'mount');
if (!profile || !target) {
  throw new Error('Missing the Upload list content profile or mount target');
}

if (hydrating) {
  hydrate(UploadListContentFixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(UploadListContentFixture, { target, props: { profile } });
}
