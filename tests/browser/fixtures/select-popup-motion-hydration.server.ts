import { render } from 'svelte/server';
import SelectPopupMotionFixtures from './SelectPopupMotionFixtures.svelte';

/** Renders the initially open request before the popup can be aligned in the browser. */
export function renderSelectMotionFixture(caseName: string) {
  return render(SelectPopupMotionFixtures, { props: { caseName, initiallyOpen: true } });
}
