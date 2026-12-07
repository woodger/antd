import { render } from 'svelte/server';
import Fixture from './DialogPanelRenderFixture.svelte';
import type { DialogPanelProfile } from '../dialog/dialog-panel-render-driver';

/** Подготавливает скрытую панель для проверки identity при строгой гидратации. */
export function renderDialogPanelFixture(profile: DialogPanelProfile) {
  return render(Fixture, { props: { profile } });
}
