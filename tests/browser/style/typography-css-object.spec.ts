import source from '../fixtures/ant-design-typography-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

test('Typography updates root, action and editor styles in place and retains the draft', async ({
  page
}) => {
  await page.goto('/select-components-hydration.html?fixture=typography-styles');
  await page.addScriptTag({ type: 'module', url: '/typography-css-object.client.ts' });
  const editor = page.locator('.probe-edit textarea');
  const clamped = page.locator('.probe-clamp');
  await editor.fill('Edited draft');
  await editor.evaluate(node => {
    if (node instanceof HTMLTextAreaElement) {
      node.setSelectionRange(1, 4);
    }
  });
  await expect.poll(() => clamped.evaluate(node => node.style.webkitLineClamp)).toBe('2');
  const readStyles = await observeStyles(page, source.settings.parts);

  for (const [phase, frame] of source.frames.entries()) {
    await setStylePhase(page, phase);
    const state = await editor.evaluate(node => {
      if (!(node instanceof HTMLTextAreaElement)) {
        throw new Error('Typography editor has no textarea');
      }

      return {
        focused: node === document.activeElement,
        draft: node.value,
        selection: [node.selectionStart, node.selectionEnd],
        events: JSON.parse(document.querySelector('#probe-events')?.textContent ?? 'null')
      };
    });

    expect(state, 'Typography state at phase ' + phase).toEqual(frame.state);
    expect(await readStyles(), 'Typography CSS at phase ' + phase).toEqual(frame.slots);
  }

  await editor.press('Escape');
  await expect(editor).toHaveCount(0);
  await expect(page.locator('#probe-events')).toHaveText(JSON.stringify(source.afterCancel));
});
