import { render } from 'svelte/server';
import TagCloseCase from './TagCloseCase.svelte';
import { getTagHydrationCase } from './tag-close-presets';

/** Gives the server-rendered content IDs a distinct prefix for the hydration check. */
export function renderTagClose(name: string) {
  return render(TagCloseCase, {
    props: { sample: getTagHydrationCase(name) },
    idPrefix: 'tag-close-browser-'
  });
}
