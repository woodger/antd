// Рендерит серверную разметку для строгой гидратации Rate.
import { render } from 'svelte/server';
import RateComputedRenderFixture from './RateComputedRenderFixture.svelte';

/** Готовит начальное состояние стенда из той же сборки, что и клиент. */
export function renderRateComputedFixture() {
  return render(RateComputedRenderFixture, { props: { direction: 'ltr' } });
}
