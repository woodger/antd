import { render } from 'svelte/server';
import DrawerCssObjectFixtures from './DrawerCssObjectFixtures.svelte';
import Fixture from './DrawerPanelFixtures.svelte';

/** Renders Drawer before activation with the selected panel content. */
export function renderDrawerPanel(profile: 'forced' | 'css-object' = 'forced') {
  if (profile === 'css-object') return render(DrawerCssObjectFixtures);

  return render(Fixture, { props: { initialProfile: 'forced' } });
}
