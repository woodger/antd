import { render } from 'svelte/server';
import type { AffixGroup } from '../input/input-affix-content-driver';
import InputAffixContentFixture from './InputAffixContentFixture.svelte';

/** Renders the selected fixture family through the public package before hydration. */
export function renderAffixContent(group: AffixGroup) {
  return render(InputAffixContentFixture, { props: { group } });
}
