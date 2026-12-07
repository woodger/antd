import { render } from 'svelte/server';
import CollapseExpandIconFixture from './CollapseExpandIconFixture.svelte';

/** Готовит панель с авторской кнопкой для строгой гидратации. */
export function renderCollapseExpandIcon() {
  return render(CollapseExpandIconFixture, { props: { initial: 'button', iconOnly: true } });
}
