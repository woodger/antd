import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import PickerAuthoredFocusFixture, {
  type PickerAuthoredFocusProfile, pickerFocusPart
} from './PickerAuthoredFocusFixture.svelte';

declare global {
  interface Window {
    pickerAuthoredFocusPart: typeof pickerFocusPart;
    hydratePickerAuthoredFocus?: () => void;
  }
}

const target = document.getElementById('root');
const query = new URLSearchParams(location.search);
const profile = query.get('profile');
if (!target || !profile) {
  throw new Error('Picker focus fixture requires a root and a profile');
}

window.pickerAuthoredFocusPart = pickerFocusPart;
const props = { profile: JSON.parse(profile) as PickerAuthoredFocusProfile };
if (query.has('hydrate')) {
  window.hydratePickerAuthoredFocus = () => {
    hydrate(PickerAuthoredFocusFixture, { target, props, recover: false });
    target.dataset.hydrated = 'true';
  };
}
else {
  mount(PickerAuthoredFocusFixture, { target, props });
}
