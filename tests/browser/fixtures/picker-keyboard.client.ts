import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import calendarRangeReference from '../../reference/ant-design-calendar-range-keyboard-reference.json';
import reference from '../../reference/ant-design-picker-keyboard-reference.json';
import rangeEscapeReference from '../../reference/ant-design-range-escape-validation-reference.json';
import scalarReference from '../../reference/ant-design-scalar-picker-escape-reference.json';
import clockReference from '../../reference/ant-design-time-picker-keyboard-reference.json';
import timeRangeReference from '../../reference/ant-design-time-range-keyboard-reference.json';
import PickerKeyboardFixture from './PickerKeyboardFixture.svelte';

const target = document.getElementById('root');
const query = new URLSearchParams(location.search);
const profileId = query.get('profile');
const sample = [
  ...reference.samples,
  ...reference.observations,
  ...calendarRangeReference.samples,
  ...rangeEscapeReference.samples,
  ...scalarReference.samples,
  ...timeRangeReference.samples,
  ...clockReference.samples
].find(sample => sample.profile.id === profileId);
if (!target || !sample) {
  throw new Error('Missing the picker keyboard root or profile');
}

mount(PickerKeyboardFixture, {
  target, props: { profile: sample.profile, native: query.has('native') }
});
