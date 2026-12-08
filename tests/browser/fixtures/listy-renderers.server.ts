import { render } from 'svelte/server';
import type { ListyRendererProfile } from '../listy/listy-renderers-driver';
import ListyRenderersFixture from './ListyRenderersFixture.svelte';

/** Renders the initial item and group content through the public package. */
export function renderListyRenderers(profile: ListyRendererProfile) {
  return render(ListyRenderersFixture, { props: { profile } });
}
