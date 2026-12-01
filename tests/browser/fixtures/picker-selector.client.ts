import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import PickerClickOwnerFixture from './PickerClickOwnerFixture.svelte';
import PickerSelectorFixture, {
  type PickerSelectorProfile, selectorPart
} from './PickerSelectorFixture.svelte';

declare global {
  interface Window {
    pickerSelectorPart(element: Element | null): string;
  }
}

const target = document.getElementById('root');
if (!target) {
  throw new Error('Picker selector fixture requires a root');
}

const query = new URLSearchParams(location.search);
if (query.get('scenario') === 'click-owner') {
  mount(PickerClickOwnerFixture, {
    target,
    props: {
      kind: query.get('kind') ?? 'time',
      reaction: query.get('reaction') ?? 'ordinary',
      authored: query.get('authored') === 'true'
    }
  });
}
else {
  const profile = query.get('profile');
  if (!profile) {
    throw new Error('Picker selector fixture requires a profile');
  }

  window.pickerSelectorPart = selectorPart;
  mount(PickerSelectorFixture, {
    target, props: { profile: JSON.parse(profile) as PickerSelectorProfile }
  });
}
