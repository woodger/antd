import source from '../fixtures/ant-design-input-number-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

test('InputNumber matches source styles without disturbing an incomplete decimal', async ({ page }) => {
  await page.goto('/select-components-hydration.html?fixture=input-number');
  await page.addScriptTag({ type: 'module', url: '/input-number-css-object.client.ts' });
  const input = page.getByRole('spinbutton', { name: 'amount' });
  await input.press('ArrowUp');
  await input.fill('13.');
  await expect(input).toHaveValue('13.');
  await input.evaluate((node: HTMLInputElement) => node.setSelectionRange(0, 2));
  const readStyles = await observeStyles(page, source.settings.parts);

  for (const [phase, frame] of source.frames.entries()) {
    await setStylePhase(page, phase);

    const state = await input.evaluate((node: HTMLInputElement) => ({
      value: node.value,
      selected: [node.selectionStart, node.selectionEnd],
      focused: node === document.activeElement,
      events: JSON.parse(document.querySelector('#probe-events')?.textContent ?? 'null')
    }));
    expect(state, 'InputNumber state at phase ' + phase).toEqual(frame.state);
    expect(await readStyles(), 'InputNumber CSS at phase ' + phase).toEqual(frame.slots);
  }
});
