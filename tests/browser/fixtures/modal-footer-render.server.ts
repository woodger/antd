import { render } from 'svelte/server';
import Fixture from './ModalFooterRenderFixture.svelte';

/** Подготавливает принудительно смонтированный футер для строгой гидратации. */
export function renderModalFooterFixture() {
  return render(Fixture, { props: { profile: 'forced' } });
}
