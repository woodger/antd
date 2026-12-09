import type { ElementHandle, Locator, Page } from '@playwright/test';
import observation from '../../reference/ant-design-choice-selection-container-observation.json'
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
type ChoiceFrame = ChoiceCase['frames'][number]['initial' | 'before' | 'changed'];

/** Проверяет размещение и публичное состояние редактора после действия в списке. */
async function expectFrame(page: Page, panel: Locator, nodes: ChoiceNodes, expected: ChoiceFrame) {
  await expect(panel).toHaveCount(1);
  await expect.poll(() => page.evaluate(previous => {
    const popup = document.querySelector('.choice-selection-panel:popover-open');
    const field = document.getElementById('choice-selection-field');
    const editor = field?.querySelector<HTMLInputElement>('input[role="combobox"]');
    const tags = Array.from(field?.querySelectorAll('.ant-select-selection-item-content') ?? [],
      tag => tag.textContent.trim());
    const changes = document.getElementById('choice-selection-events')?.textContent;

    return {
      host: popup?.closest('[data-choice-selection-host]')?.id ?? null,
      samePanel: popup === previous.panel,
      sameEditor: editor === previous.editor,
      focused: editor === document.activeElement,
      query: editor?.value,
      tags,
      changes: JSON.parse(changes ?? 'null')
    };
  }, nodes)).toEqual(expected);
}

/** Меняет маркер хоста через DOM, оставляя props и поисковый запрос прежними. */
async function switchTarget(page: Page, index: number) {
  await page.evaluate(async next => {
    const first = document.getElementById('choice-selection-one');
    const second = document.getElementById('choice-selection-two');
    first?.toggleAttribute('data-choice-selection-target', next === 1);
    second?.toggleAttribute('data-choice-selection-target', next === 0);
    for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
  }, index);
}

const profiles = observation.cases.flatMap(sample => {
  const original = { sample, fixedValue: false };
  if (sample.family === 'Select' && sample.flow !== 'round-trip') {
    return [original, { sample, fixedValue: true }];
  }

  return [original];
});

for (const { sample, fixedValue } of profiles) {
  const { family, variant, mode, host, flow } = sample;
  const ownership = fixedValue ? ' and fixed value prop' : '';
  const name = `${family} ${variant ?? 'default'} ${flow} with its ${mode} container and ${host} host${ownership}`;
  test(name, async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'choice-selection-container', family, mode, host, flow });
    if (variant) query.set('variant', variant);
    if (fixedValue) query.set('fixedValue', '');
    await page.goto('/?' + query);

    const editor = page.getByRole('combobox');
    await editor.click();
    const panel = page.locator('.choice-selection-panel:popover-open');
    const option = panel.getByText('Alpha', { exact: true }).filter({ visible: true }).last();
    await expect(option).toBeVisible();
    await editor.fill('a');

    for (const [index, frame] of sample.frames.entries()) {
      await option.hover();
      const nodes = { panel: await panel.elementHandle(), editor: await editor.elementHandle() };
      try {
        await expectFrame(page, panel, nodes, frame.initial);
        if (host === 'existing') await switchTarget(page, index);
        await expectFrame(page, panel, nodes, frame.before);

        await option.click();
        // При переносе Svelte сохраняет живой список.
        await expectFrame(page, panel, nodes, { ...frame.changed, samePanel: true });
        if (host === 'replaced') {
          const previous = index === 0 ? '#choice-selection-one' : '#choice-selection-two';
          await expect(page.locator(previous)).toHaveCount(0);
        }
      }
      finally {
        await nodes.panel.dispose();
        await nodes.editor.dispose();
      }
    }

    await editor.press('Escape');
    await expect(panel).toHaveCount(0);
    if (sample.dismissed) await expect(editor).toBeFocused();
    else await expect(editor).not.toBeFocused();
  });
}
