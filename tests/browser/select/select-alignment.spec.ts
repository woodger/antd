import reference from '../../reference/ant-design-select-alignment-reference.json' with { type: 'json' };
import {
  selectAlignmentCases, selectAlignmentDefaultViewport
} from '../fixtures/select-alignment-cases';
import { actSelectAlignment, readSelectAlignment, settleSelectAlignment } from '../select-alignment-probe';
import { expect, test } from '../test';

type AlignmentFrame = typeof reference.cases[number]['initial'];

for (const sample of selectAlignmentCases) {
  test(`Select family panel matches pinned alignment for ${sample.name}`, async ({ page }) => {
    const expected = reference.cases.find(entry => entry.name === sample.name);
    if (!expected) {
      throw Error(`Missing alignment capture for ${sample.name}`);
    }

    await page.setViewportSize(sample.viewport ?? selectAlignmentDefaultViewport);
    await page.goto(`/?fixture=select-alignment&alignment=${sample.name}`);
    const editor = page.getByRole('combobox', { name: 'Popup alignment' });
    const popup = page.locator('.select-alignment-popup');
    await editor.fill('Ci');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(0, 1));
    await expect(popup).toBeVisible();
    const initialEditor = await editor.elementHandle();
    const initialPopup = await popup.elementHandle();

    /** Compares viewport geometry while keeping the native top-layer and DOM owner contract. */
    async function compareFrame(frame: AlignmentFrame, label: string) {
      await page.evaluate(settleSelectAlignment);
      const observation = await page.evaluate(readSelectAlignment);
      const { surface, sameEditor, samePopup, ...layout } = frame;
      expect(observation, label).toMatchObject(layout);
      expect(observation?.surface, label).toMatchObject({
        position: 'fixed',
        parent: sample.container ? surface.parent : 'fixture'
      });
      expect(await editor.evaluate((node, before) => node === before, initialEditor), label)
        .toBe(sameEditor);
      expect(await popup.evaluate((node, before) => node === before, initialPopup), label)
        .toBe(samePopup);
    }

    await compareFrame(expected.initial, 'after opening');
    const actions = sample.steps ?? [];
    expect(expected.steps).toHaveLength(actions.length);
    for (const [index, action] of actions.entries()) {
      await actSelectAlignment(page, action);
      await expect(page.locator('#select-alignment-fixture'))
        .toHaveAttribute('data-alignment-step', String(index + 1));
      await compareFrame(expected.steps[index], `step ${index + 1} ${action.type}`);
    }
  });
}
