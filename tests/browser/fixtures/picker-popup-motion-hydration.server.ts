import { render } from 'svelte/server';
import PickerPopupMotionFixtures from './PickerPopupMotionFixtures.svelte';

/** Supplies the existing hidden server popup for the strict hydration check. */
export function renderPickerMotionFixture(caseName: string) {
  return render(PickerPopupMotionFixtures, { props: { caseName, initiallyOpen: true } });
}
