import { test, expect } from '../test';
import reference from '../fixtures/ant-design-grid-style-reference.json' with { type: 'json' };

/** Reads the declarations that the browser accepted for each measured element. */
function readDeclarations(measurements: typeof reference.measurements) {
  return Object.fromEntries(Object.entries(measurements).map(([slot, { selector, keys }]) => {
    const node = document.querySelector<HTMLElement>(selector);
    if (!node) return [slot, null];

    const values = keys.map(key => [key, node.style.getPropertyValue(key)]);
    return [slot, Object.fromEntries(values.filter(([, value]) => value !== ''))];
  }));
}

test.use({ viewport: reference.reference.viewport, reducedMotion: 'reduce' });

test('Grid and Form columns apply, clear and restore source CSS objects', async ({ page }) => {
  await page.goto('/?fixture=grid-style');
  const phase = page.getByLabel('Grid style phase', { exact: true });
  const editor = page.getByLabel('Grid column editor', { exact: true });
  const wrapper = page.locator(reference.measurements.formWrapper.selector);
  await editor.fill(reference.settings.draft);
  await editor.evaluate((input: HTMLInputElement, [start, end]) => {
    input.setSelectionRange(start, end);
  }, reference.settings.selection);
  const original = await editor.elementHandle();

  for (const [index, frame] of reference.frames.entries()) {
    if (index > 0) await phase.selectOption(String(index));

    await expect.poll(() => page.evaluate(readDeclarations, reference.measurements))
      .toEqual(frame.declarations);
    await expect(wrapper).toHaveCSS('display', 'flex');
    const editorState = await editor.evaluate((input: HTMLInputElement, before) => ({
      value: input.value,
      focused: input.ownerDocument.activeElement === input,
      selection: [input.selectionStart, input.selectionEnd],
      sameNode: input === before
    }), original);
    expect(editorState).toEqual(frame.editor);
  }
  await original?.dispose();
});
