import source from '../fixtures/ant-design-color-picker-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

test('ColorPicker matches root and popup CSS objects while keeping the open hex editor', async ({
  page
}) => {
  await page.goto('/select-components-hydration.html?fixture=color-picker-styles');
  await page.addScriptTag({ type: 'module', url: '/color-picker-css-object.client.ts' });
  await page.locator('.probe-root').click();
  const popup = page.locator('.probe-popup');
  await expect(popup).toBeVisible();
  const editor = popup.getByRole('textbox', { name: 'Hex color' });
  await editor.fill('2');
  await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(0, 1));
  const readStyles = await observeStyles(page, source.settings.parts);

  for (const [phase, frame] of source.frames.entries()) {
    await setStylePhase(page, phase);

    const state = await editor.evaluate((node: HTMLInputElement) => {
      const popup = node.closest('.probe-popup');
      const color = document.querySelector('.probe-description');
      return {
        value: node.value,
        selected: [node.selectionStart, node.selectionEnd],
        focused: node === document.activeElement,
        open: (popup?.getBoundingClientRect().height ?? 0) > 0,
        color: color?.textContent?.trim(),
        events: JSON.parse(document.querySelector('#probe-events')?.textContent ?? 'null')
      };
    });
    expect(state, 'ColorPicker state at phase ' + phase).toEqual(frame.state);
    expect(await readStyles(), 'ColorPicker CSS at phase ' + phase).toEqual(frame.slots);
  }
});
