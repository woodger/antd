import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import UploadTriggerContentFixture from './UploadTriggerContentFixture.svelte';
import { uploadTriggerContentPhases, uploadTriggerContentProfiles } from '../upload/upload-trigger-content-driver';

const options = new URLSearchParams(location.search);
const profile = uploadTriggerContentProfiles.find(entry => entry.id === options.get('case'));
const initialPhase = uploadTriggerContentPhases.find(phase => phase === options.get('phase'));
const hydrating = options.has('hydrate');
const target = document.getElementById(hydrating ? 'root' : 'mount');
if (!profile || !target) {
  throw new Error('Missing the Upload trigger content profile or mount target');
}
const props = { profile, initialPhase };

if (hydrating) {
  hydrate(UploadTriggerContentFixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(UploadTriggerContentFixture, { target, props });
}
