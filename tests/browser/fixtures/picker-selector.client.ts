import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import PickerSelectorFixture, {
  type PickerSelectorProfile, selectorPart
} from './PickerSelectorFixture.svelte';

declare global {
  interface Window {
    pickerSelectorPart(element: Element | null): string;
  }
}

const target = document.getElementById('root');
const profile = new URLSearchParams(location.search).get('profile');
if (!target || !profile) {
  throw new Error('Picker selector fixture requires a root and a profile');
}

window.pickerSelectorPart = selectorPart;
mount(PickerSelectorFixture, {
  target, props: { profile: JSON.parse(profile) as PickerSelectorProfile }
});
