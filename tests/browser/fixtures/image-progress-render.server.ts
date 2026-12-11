import { render } from 'svelte/server';
import Fixture from './ImageProgressRenderFixture.svelte';

/** Подготавливает серверную заставку с редактируемым содержимым до hydration. */
export function renderImageProgressFixture() {
  return render(Fixture);
}
