import { render } from 'svelte/server';
import type { MenuIconPhase, MenuIconProfile } from '../menu/menu-icon-render-driver';
import MenuIconRenderFixture from './MenuIconRenderFixture.svelte';

/** Renders the public Menu and Dropdown fixture before the client attaches its handlers. */
export function renderMenuIcons(profile: MenuIconProfile, initialPhase?: MenuIconPhase) {
  return render(MenuIconRenderFixture, { props: { profile, initialPhase } });
}
