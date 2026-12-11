import type { ElementHandle, Locator, Page } from '@playwright/test';
import observation from '../../reference/ant-design-choice-search-container-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

interface ChoiceNodes {
  panel: ElementHandle;
  editor: ElementHandle;
}

type ChoiceCase = (typeof observation.cases)[number];
type ChoiceFrame = NonNullable<ChoiceCase['initial' | 'searched' | 'restored']>;

/** Сверяет размещение, фильтрацию, фокус и позицию курсора. */
async function expectFrame(page: Page, panel: Locator, original: ChoiceNodes, expected: ChoiceFrame) {
  await expect(panel).toHaveCount(1);
  await expect.poll(async () => {
    const frame = await page.evaluate(previous => {
      const popup = document.querySelector('.choice-search-panel:popover-open');
      const editor = document.querySelector<HTMLInputElement>('input[role="combobox"]');
      const searches = document.getElementById('choice-search-events')?.textContent;

      return {
        host: popup?.closest('[data-choice-search-host]')?.id ?? null,
        samePanel: popup === previous.panel,
        sameEditor: editor === previous.editor,
        focused: editor === document.activeElement,
        text: editor?.value,
        selection: [editor?.selectionStart, editor?.selectionEnd],
        searches: JSON.parse(searches ?? 'null')
      };
    }, original);
    const labels = [];
    for (const label of ['Alpha', 'Beta']) {
      const row = panel.getByText(label, { exact: true }).filter({ visible: true }).last();
      if (await row.isVisible()) labels.push(label);
    }
    return { ...frame, labels };
  }).toEqual(expected);
}

for (const sample of observation.cases) {
  const { family, mode, host, controlled, fixedValue } = sample;
  const search = controlled ? 'a controlled query' : 'a query';
  const name = `${family} refreshes its ${mode} container after ${search} with the ${host} host`;
  test(name, async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'choice-search-container', family, mode, host });
    if (controlled) query.set('controlled', '');
    if (fixedValue) query.set('fixedValue', '');
    await page.goto('/?' + query);

    const editor = page.getByRole('combobox');
    await editor.click();
    const panel = page.locator('.choice-search-panel:popover-open');
    await expect(panel).toBeVisible();
    const original = { panel: await panel.elementHandle(), editor: await editor.elementHandle() };

    try {
      await expectFrame(page, panel, original, sample.initial);
      if (host === 'existing') await page.evaluate(async () => {
        document.getElementById('choice-search-one')?.removeAttribute('data-choice-search-target');
        document.getElementById('choice-search-two')?.setAttribute('data-choice-search-target', '');
        for (let index = 0; index < 5; index++) await new Promise(requestAnimationFrame);
      });
      await expectFrame(page, panel, original, sample.before);

      await editor.fill('Beta');
      // В Svelte при переносе сохраняется текущий список и его локальное состояние.
      await expectFrame(page, panel, original, { ...sample.searched, samePanel: true });

      if (sample.restored) {
        await expect(page.locator('#choice-search-one')).toHaveCount(0);
        await page.locator('#restore-choice-popup').evaluate((node: HTMLButtonElement) => node.click());
        await expectFrame(page, panel, original, { ...sample.restored, samePanel: true });
        await expect(page.locator('[data-choice-search-host] .choice-search-panel')).toHaveCount(0);
      }

      await editor.press('Escape');
      await expect(panel).toHaveCount(0);
      if (sample.dismissed) await expect(editor).toBeFocused();
      else await expect(editor).not.toBeFocused();
    }
    finally {
      await original.panel.dispose();
      await original.editor.dispose();
    }
  });
}
