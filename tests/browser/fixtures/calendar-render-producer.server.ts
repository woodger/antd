import { render } from 'svelte/server';
import CalendarRenderProducerFixture from './CalendarRenderProducerFixture.svelte';

/** Renders the default calendar and its authored children through the built package. */
export function renderCalendarProducer() {
  return render(CalendarRenderProducerFixture);
}
