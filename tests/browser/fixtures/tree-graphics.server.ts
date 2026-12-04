import { render } from 'svelte/server';
import type { TreeGraphicPhase, TreeGraphicProfile } from '../tree/tree-graphics-driver';
import TreeGraphicsFixture from './TreeGraphicsFixture.svelte';

/** Renders the public Tree components before their native focus and events attach. */
export function renderTreeGraphics(profile: TreeGraphicProfile, initialPhase?: TreeGraphicPhase) {
  return render(TreeGraphicsFixture, { props: { profile, initialPhase } });
}
