import { render } from 'svelte/server';
import CascaderMotionFixtures from './CascaderMotionFixtures.svelte';

/** Supplies the initially open control and its hidden server-rendered popup. */
export function renderCascaderMotionFixture() {
  return render(CascaderMotionFixtures, { props: { caseName: 'initial-open' } });
}
