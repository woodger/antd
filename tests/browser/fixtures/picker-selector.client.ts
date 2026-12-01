import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import PickerBlurOwnerFixture, { type PickerBlurProfile } from './PickerBlurOwnerFixture.svelte';
import PickerClickOwnerFixture from './PickerClickOwnerFixture.svelte';
import PickerInputOwnerFixture, { type PickerInputProfile } from './PickerInputOwnerFixture.svelte';
import PickerSelectorFixture, {
  type PickerSelectorProfile, selectorPart
} from './PickerSelectorFixture.svelte';
import TimePickerFooterFixture from './TimePickerFooterFixture.svelte';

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
const scenario = query.get('scenario');
if (scenario === 'time-footer') {
  mount(TimePickerFooterFixture, {
    target, props: { kind: query.get('kind') ?? 'standalone' }
  });
}
else if (scenario === 'click-owner') {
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

  if (scenario === 'blur-owner') {
    mount(PickerBlurOwnerFixture, {
      target, props: { profile: JSON.parse(profile) as PickerBlurProfile }
    });
  }
  else if (scenario === 'input-owner') {
    mount(PickerInputOwnerFixture, {
      target, props: { profile: JSON.parse(profile) as PickerInputProfile }
    });
  }
  else {
    window.pickerSelectorPart = selectorPart;
    mount(PickerSelectorFixture, {
      target, props: { profile: JSON.parse(profile) as PickerSelectorProfile }
    });
  }
}
