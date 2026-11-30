import { render } from 'svelte/server';
import TagCssObjects from './TagCssObjects.svelte';

/** Renders the styled controls before the browser hydrates their native elements. */
export function renderTagCssObjects() {
  return render(TagCssObjects);
}
