import source from '../fixtures/ant-design-border-beam-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

test('BorderBeam keeps both layers and its host when authored styles change', async ({ page }) => {
  const { frames } = source.cases[0];
  await page.goto('/select-components-hydration.html?fixture=border-beam-style');
  await page.addScriptTag({ type: 'module', url: '/border-beam-css-object.client.ts' });
  const editor = page.getByRole('textbox', { name: 'Beam draft' });
  await expect(page.locator('.probe-host > .probe-beam')).toHaveCount(source.settings.count);
  await editor.fill('Draft text');
  await editor.evaluate(node => {
    if (node instanceof HTMLInputElement) node.setSelectionRange(0, 5, 'forward');
  });
  const readStyles = await observeStyles(page, source.settings.parts);

  for (const [phase, frame] of frames.entries()) {
    await setStylePhase(page, phase);
    expect(await readStyles(), 'BorderBeam styles at phase ' + phase).toEqual(frame.slots);

    const state = await editor.evaluate(node => {
      if (!(node instanceof HTMLInputElement)) {
        throw new Error('BorderBeam fixture is missing its host input');
      }

      return {
        focused: node === document.activeElement,
        value: node.value,
        selection: [node.selectionStart, node.selectionEnd, node.selectionDirection],
        ariaHidden: [...document.querySelectorAll('.probe-beam')]
          .map(layer => layer.getAttribute('aria-hidden'))
      };
    });
    expect(state, 'BorderBeam host at phase ' + phase).toEqual(frame.state);
  }
});
