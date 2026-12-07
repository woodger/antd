// Готовит серверный TreeSelect с вычисленными подписями для гидратации.
import { render } from 'svelte/server';
import TreeComputedTitlesFixture from './TreeComputedTitlesFixture.svelte';

/** Рендерит исходный выбор из свежей сборки пакета. */
export function renderComputedTreeTitles() {
  return render(TreeComputedTitlesFixture, { props: { profile: 'labeled' } });
}
