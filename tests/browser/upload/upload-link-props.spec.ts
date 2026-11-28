import { test, expect } from '../test';
import reference from '../fixtures/ant-design-upload-link-props-reference.json' with { type: 'json' };
import { snapshotUploadLinkProps } from '../upload-link-props-metrics';

for (const [index, entry] of reference.cases.entries()) {
  test(`Upload linkProps preserves Source attributes and click order for ${entry.sample.id}`,
    async ({ page }) => {
      await page.goto('/?fixture=upload-link-props');
      await page.getByRole('combobox', { name: 'Upload link sample', exact: true })
        .selectOption(String(index));

      await expect.poll(() => page.evaluate(snapshotUploadLinkProps)).toEqual(entry.result);
      const name = page.locator(
        '[data-upload-link-host] .ant-upload-list-item-name, [data-upload-link-host] [data-file-link]'
      );
      const prevented = await name.evaluate(node => {
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        node.dispatchEvent(event);
        return event.defaultPrevented;
      });

      expect(prevented).toBe(entry.click.prevented);
      await expect(page.getByLabel('Link props events', { exact: true }))
        .toHaveText(JSON.stringify(entry.click.events));
    });
}

test('Upload filters filename metadata and preserves the default opener isolation',
  async ({ page }) => {
    await page.goto('/?fixture=upload-link-props');
    await page.getByRole('combobox', { name: 'Upload link sample', exact: true })
      .selectOption({ label: 'filtered-metadata' });
    const link = page.locator('[data-file-link="filtered"]');

    await expect(link).toHaveAttribute('href', '#original-file');
    await expect(link).toHaveAttribute('rel', 'external noopener');
    await expect(link).not.toHaveAttribute('ping');
    await expect(link).not.toHaveAttribute('onfocus');
    await expect(link).not.toHaveAttribute('onclick');

    await link.click();

    await expect(page.getByLabel('Link props events', { exact: true }))
      .toHaveText('["preview:one"]');
  });

test('Upload blocks unsupported navigation and retains the explicit preview callback',
  async ({ page }) => {
    await page.goto('/?fixture=upload-link-props');
    await page.getByRole('combobox', { name: 'Upload link sample', exact: true })
      .selectOption({ label: 'restricted-url' });
    const host = page.locator('[data-upload-link-host]');

    await expect(host.locator('a[href]')).toHaveCount(0);
    await page.evaluate(() => {
      document.body.dataset.openCalls = '0';
      window.open = () => {
        const count = Number(document.body.dataset.openCalls);
        document.body.dataset.openCalls = String(count + 1);
        return null;
      };
    });
    await host.getByRole('button', { name: 'Download file', exact: true }).click();
    const preview = host.getByRole('button', { name: 'Preview file', exact: true });
    await preview.focus();
    await preview.press('Enter');

    await expect(page.locator('body')).toHaveAttribute('data-open-calls', '0');
    await expect(page.getByLabel('Link props events', { exact: true }))
      .toHaveText('["preview:one"]');
  });

test('Upload linkProps updates preserve the filename, file input and outside editor selection',
  async ({ page }) => {
    await page.goto('/?fixture=upload-link-props');
    await page.getByRole('checkbox', { name: 'Live Upload link props', exact: true }).check();
    const item = page.locator('.ant-upload-list-item');
    const name = item.locator('a');
    const input = page.locator('input[type=file]');
    const editor = page.getByRole('textbox', { name: 'Upload link editor', exact: true });
    const oldItem = await item.elementHandle();
    const oldName = await name.elementHandle();
    const oldInput = await input.elementHandle();
    await editor.fill('Retained draft');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 5, 'backward'));

    for (const step of reference.transitions) {
      await page.getByRole('combobox', { name: 'Live Upload link mode', exact: true })
        .evaluate((node: HTMLSelectElement, value) => {
          node.value = value;
          node.dispatchEvent(new Event('change', { bubbles: true }));
        }, step.mode);

      await expect.poll(() => page.evaluate(snapshotUploadLinkProps)).toEqual(step.result);
      expect(await item.evaluate((node, old) => node === old, oldItem)).toBe(true);
      expect(await name.evaluate((node, old) => node === old, oldName)).toBe(true);
      expect(await input.evaluate((node, old) => node === old, oldInput)).toBe(true);
      await expect(editor).toBeFocused();
      await expect(editor).toHaveValue('Retained draft');
      expect(await editor.evaluate((node: HTMLInputElement) =>
        [node.selectionStart, node.selectionEnd, node.selectionDirection])).toEqual([1, 5, 'backward']);
    }
    await page.getByRole('checkbox', { name: 'Mount Upload link props', exact: true }).uncheck();

    await expect(item).toHaveCount(0);
  });
