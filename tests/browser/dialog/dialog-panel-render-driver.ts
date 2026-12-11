// Сопоставляет рендер панели, события открытия и сохранение смонтированного поля.
import type { Page } from '@playwright/test';

export const dialogPanelViewport = { width: 1024, height: 768 };
export const dialogPanelProfiles = [
  { id: 'modal-lazy', kind: 'modal', force: false, destroy: false },
  { id: 'modal-forced', kind: 'modal', force: true, destroy: true },
  { id: 'modal-destroy', kind: 'modal', force: false, destroy: true },
  { id: 'drawer-lazy', kind: 'drawer', force: false, destroy: false },
  { id: 'drawer-forced', kind: 'drawer', force: true, destroy: true },
  { id: 'drawer-destroy', kind: 'drawer', force: false, destroy: true }
] as const;

export type DialogPanelProfile = typeof dialogPanelProfiles[number];
export const dialogPanelTheme = { token: { motion: false } };
export const dialogPanelStyles = {
  container: { '--panel-style-origin': 'semantic' },
  section: { '--panel-style-origin': 'semantic' }
};

/** Даёт фазам без анимации завершиться до чтения DOM и публичных событий. */
async function settle(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

/** Снимает состояние видимого или сохранённого контейнера и очередь вызовов. */
async function readFrame(page: Page, phase: string, kind: DialogPanelProfile['kind']) {
  await settle(page);
  await page.locator('#read-panel-trace').dispatchEvent('click');

  return page.locator('#panel-render-fixture').evaluate((owner, { phase, kind }) => {
    const panel = owner.querySelector<HTMLElement>('[data-panel-copy]');
    const editor = panel?.querySelector<HTMLInputElement>('[data-panel-editor]');
    const host = owner.querySelector(kind === 'modal' ? '.ant-modal-render' : '.ant-drawer-content-wrapper');
    const focused = document.activeElement === editor;
    const text = Array.from(host?.childNodes ?? []).filter(node => node.nodeType === Node.TEXT_NODE)
      .map(node => node.textContent?.trim() ?? '').join('');

    return {
      phase,
      open: owner.getAttribute('data-panel-open') === 'true',
      panel: panel ? {
        id: panel.id,
        classes: [`ant-${kind}-${kind === 'modal' ? 'container' : 'section'}`, 'authored-panel']
          .every(name => panel.classList.contains(name)),
        style: panel.style.outlineOffset,
        sourceStyle: panel.style.getPropertyValue('--panel-style-origin')
      } : null,
      text,
      draft: editor ? {
        value: editor.value,
        focused,
        selection: editor.value ? [editor.selectionStart, editor.selectionEnd, editor.selectionDirection] : null
      } : null,
      openerFocused: document.activeElement === owner.querySelector('#open-rendered-panel'),
      trace: JSON.parse(owner.querySelector('[data-panel-trace]')?.textContent ?? 'null') as unknown
    };
  }, { phase, kind });
}

/** Проверяет live-изменения и скрытый контейнер при каждом режиме владения. */
export async function observeDialogPanel(page: Page, profile: DialogPanelProfile) {
  const { kind } = profile;
  const fixture = page.locator('#panel-render-fixture');
  const editor = fixture.locator('[data-panel-editor]');
  const copy = fixture.locator('[data-panel-copy]');
  const opener = fixture.locator('#open-rendered-panel');
  const revise = fixture.locator('#revise-rendered-panel');
  const read = (phase: string) => readFrame(page, phase, kind);
  await opener.focus();
  const cold = await read('cold');

  await opener.click();
  await editor.fill('Remembered draft');
  await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 6, 'backward'));
  const opened = await read('opened');
  const initial = await copy.elementHandle();

  try {
    await revise.dispatchEvent('click');
    const updated = await read('updated');
    const sameUpdated = await copy.evaluate((node, first) => node === first, initial);

    await copy.locator(`.ant-${kind}-close`).click();
    await editor.waitFor({ state: 'hidden' });
    const closed = await read('closed');

    await revise.dispatchEvent('click');
    const hidden = await read('hidden-update');
    await opener.click();
    await editor.waitFor();
    const reopened = await read('reopened');
    const sameReopened = await copy.evaluate((node, first) => node === first, initial);

    await fixture.locator('#replace-rendered-panel').dispatchEvent('click');
    await fixture.locator('[data-panel-replacement]').waitFor();
    const replaced = await read('replaced');
    await fixture.locator('[data-panel-replacement]').focus();
    await page.keyboard.press('Escape');
    await fixture.locator('[data-panel-replacement]').waitFor({ state: 'hidden' });
    const dismissed = await read('dismissed');

    return { frames: [cold, opened, updated, closed, hidden, reopened, replaced, dismissed],
      sameUpdated, sameReopened };
  }
  finally {
    await initial.dispose();
  }
}
