import { render } from 'svelte/server';
import type { PopupBodyProfile, PopupBodyServerState } from '../popup/popup-body-driver';
import Fixture from './PopupBodyFixture.svelte';

/** Provides unchanged trigger markup and lets tests count attempted server producer calls. */
export function renderPopupBody(
  profile: PopupBodyProfile,
  options?: { onProduce?: () => void; serverState?: PopupBodyServerState }
) {
  const { head, body } = render(Fixture, { props: { profile, ...options } });
  return { head, body };
}
