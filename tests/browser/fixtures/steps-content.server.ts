import { render } from 'svelte/server';
import StepsContentCase, { type StepsContentProfile } from './StepsContentCase.svelte';

export function renderStepsContent(profile: StepsContentProfile) {
  return render(StepsContentCase, { props: { profile } });
}
