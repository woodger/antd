import { render } from 'svelte/server';
import ColorPickerMotionFixtures from './ColorPickerMotionFixtures.svelte';

/** Serializes the normally hidden palette in an initially open ColorPicker. */
export function renderOpenColorPicker(customContainer = false) {
  return render(ColorPickerMotionFixtures, { props: { caseName: 'initially-open', customContainer } });
}
