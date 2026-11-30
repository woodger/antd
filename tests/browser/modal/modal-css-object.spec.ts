import reference from '../fixtures/ant-design-modal-css-object-reference.json' with { type: 'json' };
import { expect, test } from '../test';

for (const [mode, frames] of Object.entries(reference.frames)) {
  test(`preserves CSS object layers in ${mode} Modal updates`, async ({ page }) => {
    await page.goto(`/modal-semantics.html?id=css-object-${mode}`);
    if (mode !== 'direct') {
      await page.locator('#probe-open').click();
    }

    const dialog = page.locator('dialog.probe-root[open]');
    const panel = dialog.locator('[data-ant-modal-panel]');
    const bodyOwner = mode === 'direct' ? '[data-ant-modal-body]' : '.ant-modal-confirm-content';
    const editor = dialog.getByRole('textbox', { name: 'Draft' });
    await expect(dialog).toHaveClass(/\bprobe-wrapper\b/);
    await expect(dialog.locator(bodyOwner)).toHaveClass(/\bprobe-body\b/);
    await editor.fill('Edited');
    await editor.evaluate(node => (node as HTMLInputElement).setSelectionRange(1, 4));
    const original = await editor.elementHandle();

    for (const [phase, frame] of frames.entries()) {
      if (phase > 0) {
        await page.locator('#probe-update').dispatchEvent('click');
      }

      await expect(panel).toHaveCSS('--probe-phase', String(phase));
      const slots = await dialog.evaluate((shell, properties) => Object.fromEntries(
        Object.entries(properties).map(([slot, keys]) => {
          const node = slot === 'root' || slot === 'wrapper' ? shell
            : shell.querySelector<HTMLElement>(slot === 'direct'
              ? '[data-ant-modal-panel]' : `.probe-${slot}`);
          const values = node && Object.fromEntries(keys.map(key => [
            key, node.style.getPropertyValue(key)
          ]));
          return [slot, values];
        })
      ), reference.settings.properties);

      // Svelte renders the confirmation title once, inside its content.
      const expected = mode === 'direct'
        ? frame.slots : { ...frame.slots, header: null, title: null };
      expect(slots).toEqual(expected);
      const state = await editor.evaluate((node, before) => {
        const input = node as HTMLInputElement;
        return {
          same: input === before,
          focus: input === document.activeElement,
          value: input.value,
          selection: [input.selectionStart, input.selectionEnd]
        };
      }, original);
      expect(state).toEqual(frame.editor);
    }
  });
}
