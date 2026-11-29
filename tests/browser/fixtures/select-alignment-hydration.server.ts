import { render } from 'svelte/server';
import SelectAlignmentFixtures from './SelectAlignmentFixtures.svelte';

/** Supplies the locally LTR editor under an RTL provider before its panel opens. */
export function renderSelectAlignmentFixture() {
  return render(SelectAlignmentFixtures, { props: { alignmentName: 'auto-complete-local-direction' } });
}
