import { render } from 'svelte/server';
import Fixture from './ImagePreviewRenderFixture.svelte';

/** Готовит миниатюру группы к строгой гидратации без панели просмотра на сервере. */
export function renderImagePreviewFixture() {
  return render(Fixture, { props: { group: true } });
}
