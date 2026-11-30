import messageCase from '../fixtures/ant-design-message-css-object-reference.json' with { type: 'json' };
import notificationCase from '../fixtures/ant-design-notification-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

for (const [kind, source] of Object.entries({ message: messageCase, notification: notificationCase })) {
  test(`${kind} CSS object layers update on the same portaled notice`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?${kind}`);
    await page.addScriptTag({ type: 'module', url: '/notice-css-object.client.ts' });
    const surface = page.locator('#notice-portal [popover="manual"]');
    const card = surface.locator('.probe-root');
    const editor = card.getByRole('textbox', { name: 'Draft' });
    await editor.fill('Edited');
    await editor.evaluate(node => (node as HTMLInputElement).setSelectionRange(1, 4));
    const original = await editor.elementHandle();

    for (const [phase, frame] of source.frames.entries()) {
      if (phase > 0) {
        await page.locator('#probe-update').dispatchEvent('click');
      }

      await expect(card).toHaveCSS('--probe-phase', String(phase));
      await expect(surface).toHaveCSS('--probe-surface-phase', String(phase));
      const slots = await surface.evaluate((root, properties) => Object.fromEntries(
        Object.entries(properties).map(([slot, keys]) => {
          const selector = `.probe-${slot}`;
          const node = root.matches(selector) ? root : root.querySelector<HTMLElement>(selector);
          const values = node && Object.fromEntries(keys.map(key => [
            key, node.style.getPropertyValue(key)
          ]));
          return [slot, values];
        })
      ), source.settings.properties);
      expect(slots).toEqual(frame.slots);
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
