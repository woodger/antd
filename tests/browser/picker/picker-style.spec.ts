import { test, expect } from '../test';
import reference from '../fixtures/ant-design-picker-style-reference.json' with { type: 'json' };

/** Reads the inline declarations on the editor and current popup slots. */
function readPickerStyles(keys: typeof reference.keys) {
  return Object.fromEntries(Object.entries(keys).map(([slot, properties]) => {
    const node = document.querySelector<HTMLElement>('.probe-' + slot);
    if (!node) return [slot, null];

    const entries = properties.map(key => [key, node.style.getPropertyValue(key)]);
    return [slot, Object.fromEntries(entries.filter(([, value]) => value !== ''))];
  }));
}

test.use({ viewport: reference.reference.viewport, reducedMotion: 'reduce', timezoneId: 'UTC' });

for (const [owner, frames] of Object.entries(reference.frames)) {
  test(`${owner} CSS objects follow source style precedence`, async ({ page }) => {
    await page.goto('/?fixture=picker-style&owner=' + owner);
    const editor = page.locator('input.probe-input').first();
    const phase = page.getByLabel('Picker style phase', { exact: true });

    await editor.focus();
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 3));
    const original = await editor.elementHandle();
    const text = await editor.inputValue();

    for (const [index, frame] of frames.entries()) {
      if (index > 0) await phase.selectOption(String(index));

      await expect.poll(() => page.evaluate(readPickerStyles, reference.keys)).toEqual(frame);
      await expect(editor).toBeFocused();
      await expect(editor).toHaveValue(text);
      expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);
      const selection = await editor.evaluate((node: HTMLInputElement) => [
        node.selectionStart, node.selectionEnd
      ]);
      expect(selection).toEqual([1, 3]);
    }

    await original?.dispose();
  });
}
