import { render } from 'svelte/server';
import MasonryItemRenderFixture from './MasonryItemRenderFixture.svelte';

/** Готовит начальную разметку с пустым контейнером и управляющими кнопками. */
export function renderMasonryItemFixture() {
  return render(MasonryItemRenderFixture);
}
