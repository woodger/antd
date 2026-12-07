import source from '../../reference/ant-design-steps-inline-tooltip.json' with { type: 'json' };
import { expect, test } from '../test';

test('Inline Steps recreates the tooltip field while keeping the original row', async ({ page }) => {
  await page.goto('/steps-content.html?profile=inline');
  await page.addScriptTag({ type: 'module', url: '/steps-content.client.ts' });
  const trigger = page.locator('.ant-steps-item-header');
  const rowField = page.locator('.ant-steps-item-content [data-step-tooltip-draft]');
  const tooltipField = page.locator('[role="tooltip"] [data-step-tooltip-draft]');
  const outside = page.getByRole('button', { name: 'Outside step', exact: true });
  const rowOriginal = await rowField.elementHandle();
  const beforeOpen = await tooltipField.count();

  await trigger.hover();
  await expect(tooltipField).toBeVisible();
  const first = await tooltipField.elementHandle();
  const firstDraft = await tooltipField.inputValue();
  await tooltipField.fill('edited tooltip draft');

  await outside.focus();
  await outside.hover();
  await expect(tooltipField).toBeHidden();
  const afterClose = await tooltipField.count();
  await expect(outside).toBeFocused();

  await trigger.hover();
  await expect(tooltipField).toBeVisible();
  const reopenedDraft = await tooltipField.inputValue();
  const recreated = await tooltipField.evaluate((node, previous) => node !== previous, first);
  const retainedRow = await rowField.evaluate((node, previous) => node === previous, rowOriginal);

  expect({ beforeOpen, firstDraft, afterClose, reopenedDraft, recreated, retainedRow })
    .toEqual(source.states);
  await first?.dispose();
  await rowOriginal?.dispose();
});
