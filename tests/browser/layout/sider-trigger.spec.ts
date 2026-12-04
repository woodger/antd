import reference from '../../reference/ant-design-sider-trigger.json' with { type: 'json' };
import { expect, test } from '../test';

const modes = ['true', 'emptyList', 'empty', 'false', 'zero', 'text', 'nested'] as const;

for (const collapsedWidth of ['80', '0'] as const) {
  test(`Sider keeps focus and draft when trigger content changes at ${collapsedWidth}px`,
    async ({ page }) => {
      await page.goto('/?fixture=layout');
      await page.getByRole('textbox', { name: 'Collapsed sider width', exact: true })
        .fill(collapsedWidth);
      await page.getByRole('checkbox', { name: 'Custom sider trigger', exact: true }).check();

      const sider = page.locator('#fixture-sider');
      const trigger = sider.locator('button[aria-controls]');
      const draft = sider.getByRole('textbox', { name: 'Sidebar draft' });
      const control = page.getByRole('combobox', { name: 'Sider trigger content' });
      const changes = page.getByRole('status', { name: 'Layout changes' });
      const initialTrigger = await trigger.elementHandle();
      const initialDraft = await draft.elementHandle();
      await draft.fill('Retained draft');
      await trigger.focus();

      for (const mode of modes) {
        const { icon, content } = reference.results[collapsedWidth][mode];
        await control.evaluate((node: HTMLSelectElement, value) => {
          const change = new Event('change', { bubbles: true });
          node.value = value;
          node.dispatchEvent(change);
        }, mode);

        if (icon === null) {
          await expect(trigger.locator('svg[data-icon]')).toHaveCount(0);
        }
        else {
          await expect(trigger.locator('svg[data-icon]')).toHaveAttribute('data-icon', icon);
        }
        if (content !== null) {
          await expect.poll(async () => {
            const markup = await trigger.innerHTML();
            return markup.replace(/<!--[\s\S]*?-->/g, '').trim();
          }).toBe(content);
        }
        const sameTrigger = await trigger.evaluate((node, initial) => node === initial, initialTrigger);
        expect(sameTrigger).toBe(true);
        await expect(trigger).toBeFocused();
        await expect(draft).toHaveValue('Retained draft');
        await expect(changes).toHaveText('[]');
      }

      await trigger.press('Enter');
      await expect(trigger).toHaveAttribute('aria-expanded', 'false');
      await expect(sider).toHaveCSS('width', `${collapsedWidth}px`);
      await trigger.press('Space');

      await expect(trigger).toHaveAttribute('aria-expanded', 'true');
      await expect(trigger).toBeFocused();
      expect(await draft.evaluate((node, initial) => node === initial, initialDraft)).toBe(true);
      await expect(draft).toHaveValue('Retained draft');
      await expect(changes).toHaveText(
        '[{"collapsed":true,"type":"clickTrigger"},{"collapsed":false,"type":"clickTrigger"}]'
      );
    });
}
