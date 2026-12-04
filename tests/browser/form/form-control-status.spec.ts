import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-control-status.json' with { type: 'json' };
import registry from '../../porting-registry';
import { directControlStatusClasses } from '../form-status-metrics';
import { expect, test } from '../test';

/** Opens the public controls independently of the form validation demonstration. */
async function mountControls(page: Page) {
  await page.goto('/?fixture=form-status');
  await page.getByRole('button', { name: 'Show status controls', exact: true }).click();
  return {
    formStatus: page.getByRole('combobox', { name: 'Control visual status', exact: true }),
    controlStatus: page.getByRole('combobox', { name: 'Direct control status', exact: true })
  };
}

test('direct and inherited status classes match the pinned controls on update', async ({ page }) => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    repeat: 2
  });
  const { formStatus, controlStatus } = await mountControls(page);

  for (const { profile, classes } of reference.cases) {
    await formStatus.selectOption(profile.context ?? 'automatic');
    await controlStatus.selectOption(profile.status ?? 'inherit');

    await expect.poll(() => page.evaluate(directControlStatusClasses, reference.controlPrefixes), {
      message: profile.id
    }).toEqual(classes);
  }
});

test('picker status updates keep the active draft and accessible FormItem errors', async ({ page }) => {
  const { formStatus, controlStatus } = await mountControls(page);
  await page.getByRole('button', { name: 'Seed control errors', exact: true }).click();
  await formStatus.selectOption('error');
  const field = page.locator('.status-control-date');
  const editor = field.locator('input');
  const draft = '2026-06';
  await editor.fill(draft);
  await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 5));
  const original = await editor.elementHandle();

  for (const [local, resolved] of [['success', 'success'], ['validating', 'validating'], ['', 'error']]) {
    await controlStatus.evaluate((node: HTMLSelectElement, status) => {
      node.value = status;
      node.dispatchEvent(new Event('change', { bubbles: true }));
    }, local);

    await expect.poll(() => page.evaluate(directControlStatusClasses, { date: 'ant-picker' }))
      .toEqual({ date: [`ant-picker-status-${resolved}`] });
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue(draft);
    await expect(editor).toHaveAttribute('aria-invalid', 'true');
    await expect(field.locator('.ant-form-item-explain-error')).toHaveText('Stored error');
    expect(await editor.evaluate((node, previous) => node === previous, original)).toBe(true);
    expect(await editor.evaluate((node: HTMLInputElement) => [node.selectionStart, node.selectionEnd]))
      .toEqual([2, 5]);
  }
});
