import type { ElementHandle, Locator, Page } from '@playwright/test';
import observation from '../../reference/ant-design-picker-panel-container-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

interface PanelNodes {
  panel: ElementHandle;
  draft: ElementHandle;
}

/** Observes the currently interactive popup and the editors that stay outside its portal. */
async function snapshot(page: Page, original: PanelNodes) {
  return page.evaluate(previous => {
    const popup = document.querySelector('.ant-picker-dropdown:popover-open');
    const draft = popup?.querySelector<HTMLInputElement>('[aria-label="Panel draft"]');
    const editors = Array.from(
      document.querySelectorAll<HTMLInputElement>('#picker-panel-selector input')
    );
    const active = editors.findIndex(editor => editor === document.activeElement);
    const focused = editors[active];
    const header = Array.from(popup?.querySelectorAll('.ant-picker-header-view') ?? [],
      node => node.textContent.trim());
    const hours = Array.from(popup?.querySelectorAll(
      '.ant-picker-time-panel-column:first-child .ant-picker-time-panel-cell-selected'
    ) ?? [], node => node.textContent.trim());
    const events = document.getElementById('picker-panel-events')?.textContent;

    return {
      host: popup?.closest('[data-picker-panel-host]')?.id ?? null,
      samePanel: popup === previous.panel,
      header,
      hours,
      editors: editors.map(editor => editor.value),
      activeEditor: active,
      selection: focused ? [focused.selectionStart, focused.selectionEnd] : null,
      draft: draft ? {
        same: draft === previous.draft,
        value: draft.value,
        focused: draft === document.activeElement,
        selection: [draft.selectionStart, draft.selectionEnd]
      } : null,
      events: JSON.parse(events ?? 'null')
    };
  }, original);
}

/** Dispatches the action that changes the calendar or clock view. */
async function changePanel(page: Page, popup: Locator, action: string) {
  if (action === 'endpoint') {
    await page.locator('#picker-panel-selector input').last().focus();
    return;
  }

  let control: Locator;
  if (action === 'hour') {
    const column = popup.locator('.ant-picker-time-panel-column').first();
    control = column.getByText('12', { exact: true });
  }
  else if (action === 'mode') {
    control = popup.locator('.ant-picker-month-btn').first();
  }
  else {
    const selector = action === 'year' ? '.ant-picker-header-super-next-btn'
      : '.ant-picker-header-next-btn';
    control = popup.locator(selector).filter({ visible: true }).last();
  }
  await control.evaluate((node: HTMLElement) => node.click());
}

for (const sample of observation.cases) {
  const { family, source, host, action, focus } = sample;
  const name = `${family} resolves its ${source} container after ${action} with the ${host} host`;
  test(name, async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'picker-panel-container', family, source, host });
    await page.goto('/?' + query);

    const editor = page.locator('#picker-panel-selector input').first();
    await editor.click();
    const panel = page.locator('.ant-picker-dropdown:popover-open');
    const draft = panel.getByRole('textbox', { name: 'Panel draft' });
    await expect(draft).toBeVisible();
    const original = { panel: await panel.elementHandle(), draft: await draft.elementHandle() };
    const originalEditor = await editor.elementHandle();

    try {
      if (focus === 'draft') {
        await draft.fill('Edited panel draft');
        await draft.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 7));
      }
      else {
        await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 5));
      }
      await expect.poll(() => snapshot(page, original)).toEqual(sample.initial);

      if (host === 'existing') await page.evaluate(async () => {
        document.getElementById('picker-panel-host-one')?.removeAttribute('data-picker-panel-target');
        document.getElementById('picker-panel-host-two')?.setAttribute('data-picker-panel-target', '');
        for (let index = 0; index < 5; index++) await new Promise(requestAnimationFrame);
      });
      await expect.poll(() => snapshot(page, original)).toEqual(sample.before);

      await changePanel(page, panel, action);

      await expect(panel).toHaveCount(1);
      await expect.poll(() => snapshot(page, original)).toEqual(sample.updated);
      expect(await editor.evaluate((node, previous) => node === previous, originalEditor)).toBe(true);
      if (!sample.updated.samePanel) {
        expect(await original.panel.evaluate(node => node.isConnected)).toBe(false);
      }
      if (host === 'replaced') await expect(page.locator('#picker-panel-host-one')).toHaveCount(0);

      await page.locator('#picker-panel-outside').click();
      await expect(panel).toHaveCount(0);
    }
    finally {
      await originalEditor.dispose();
      await original.panel.dispose();
      await original.draft.dispose();
    }
  });
}
