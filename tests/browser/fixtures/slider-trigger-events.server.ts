import { render } from 'svelte/server';
import type { SliderTriggerProfile } from '../slider/slider-trigger-events-driver';
import Fixture from './SliderTriggerEventsFixture.svelte';

/** Renders the actual input controls for SSR and strict hydration. */
export function renderSliderTriggerEvents(profile: SliderTriggerProfile) {
  const { head, body } = render(Fixture, { props: { profile } });
  return { head, body };
}
