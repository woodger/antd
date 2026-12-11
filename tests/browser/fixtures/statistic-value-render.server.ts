import { render } from 'svelte/server';
import StatisticValueRenderFixture from './StatisticValueRenderFixture.svelte';

/** Готовит исходный DOM для строгой гидратации рендера и редактируемого заголовка. */
export function renderStatisticValueFixture() {
  return render(StatisticValueRenderFixture);
}
