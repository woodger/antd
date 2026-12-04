import { render } from 'svelte/server';
import type { TagRichContentProfile } from '../tag/tag-rich-content-driver';
import TagRichContentFixture from './TagRichContentFixture.svelte';

/** Renders the authored pieces before the browser attaches the tag controls. */
export function renderTagRichContent(profile: TagRichContentProfile) {
  return render(TagRichContentFixture, { props: { profile } });
}
