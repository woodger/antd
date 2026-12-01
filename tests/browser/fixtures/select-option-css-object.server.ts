import { render } from 'svelte/server';
import SelectOptionCssObjects from './SelectOptionCssObjects.svelte';

/** Renders the styled option inputs before the client initializes the popup. */
export function renderSelectOptionCssObjects(profile: string) {
  return render(SelectOptionCssObjects, { props: { profile } });
}
