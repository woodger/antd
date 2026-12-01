import { render } from 'svelte/server';
import reference from '../../reference/ant-design-collapse-height-reference.json';
import CollapseHeightFixture from './CollapseHeightFixture.svelte';

/** Supplies open SSR markup for checking hydration and the first leave. */
export function renderCollapseHeight() {
  const sample = reference.samples.find(sample => sample.profile.name === 'destroy');
  if (!sample) {
    throw new Error('Missing the open Collapse height profile');
  }

  return render(CollapseHeightFixture, { props: { profile: sample.profile } });
}
