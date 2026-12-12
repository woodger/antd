import { physicalSelectOption } from '../select-physical';
import { test, expect } from '../test';
import reference from '../fixtures/ant-design-select-open-reference.json' with { type: 'json' };

test.beforeEach(async ({ page }) => {
  await page.goto('/?fixture=select-open');
});

for (const entry of reference.cases) {
  test(`Select popup visibility matches source for ${entry.sample.id}`, async ({ page }) => {
    await page.getByRole('combobox', { name: 'Open sample', exact: true })
      .selectOption(entry.sample.id);
    const input = page.getByRole('combobox', { name: 'Open choice', exact: true });
    const snapshot = () => input.evaluate(node => {
      const active = node.getAttribute('aria-activedescendant');
      const activeOption = active ? document.getElementById(active) : null;
      return {
        expanded: node.getAttribute('aria-expanded'),
        popup: Boolean(document.querySelector('.ant-select-dropdown')),
        activeLabel: activeOption?.getAttribute('aria-label') ?? activeOption?.textContent?.trim() ?? null,
        focused: node === document.activeElement,
        events: JSON.parse(document.getElementById('select-open-events')!.textContent!)
      };
    });
    const initial = structuredClone(entry.initial);
    if (entry.sample.id === 'default-zero-empty') {
      initial.expanded = 'true';
      initial.popup = true;
    }
    await expect.poll(snapshot).toEqual(initial);
    if (entry.sample.id === 'default-zero-empty' || entry.sample.id === 'default-array-zero') {
      await expect(page.locator('.ant-select-item-empty')).toHaveText('0');
    }
    if ('action' in entry.sample) {
      if (entry.sample.action === 'click') {
        await input.click();
      }
      else {
        await input.focus();
        await input.press('Escape');
      }
    }
    if ('update' in entry.sample) {
      await page.getByRole('button', { name: 'Update open sample', exact: true })
        .dispatchEvent('click');
    }
    for (const phase of entry.phases) {
      if (phase.phase === 'enable') {
        await page.getByRole('button', { name: 'Enable open sample', exact: true })
          .dispatchEvent('click');
      }
      await expect.poll(snapshot).toEqual(phase.result);
    }
  });
}

for (const strategy of ['bound', 'accepted']) {
  test(`Select ${strategy} open preserves ArrowUp selection and event order`,
    async ({ page }) => {
      await page.getByRole('combobox', { name: 'Open sample', exact: true }).selectOption(strategy);
      const input = page.getByRole('combobox', { name: 'Open choice', exact: true });
      await input.focus();
      await input.press('ArrowUp');

      await expect(input).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('#select-open-owner')).toHaveText('true');
      await expect(page.locator('.ant-select-item-option-active')).toHaveText('Gamma');
      await input.press('Enter');

      await expect(input).toHaveValue('Gamma');
      await expect(input).toHaveAttribute('aria-expanded', 'false');
      await expect(page.locator('#select-open-owner')).toHaveText('false');
      await expect(page.locator('#select-open-events')).toHaveText('[true,false]');
      await expect(page.locator('#select-open-changes')).toHaveText('"g"');
    });
}

test('Select binds defaultOpen after mount without a synthetic open callback or focus transfer',
  async ({ page }) => {
    const chooser = page.getByRole('combobox', { name: 'Open sample', exact: true });
    await chooser.focus();
    await chooser.selectOption('bound-default');

    await expect(page.locator('#select-open-owner')).toHaveText('true');
    await expect(page.locator('#select-open-events')).toHaveText('[]');
    await expect(chooser).toBeFocused();
    await page.getByRole('button', { name: 'Toggle owner open', exact: true })
      .dispatchEvent('click');

    await expect(page.getByRole('combobox', { name: 'Open choice', exact: true }))
      .toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#select-open-events')).toHaveText('[]');
  });

test('Select external open preserves input and focus and clears single search', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Open sample', exact: true })
    .selectOption('controlled-open');
  const input = page.getByRole('combobox', { name: 'Open choice', exact: true });
  await input.fill('Al');
  const original = await input.elementHandle();
  await input.evaluate((node: HTMLInputElement) => { node.setSelectionRange(0, 1); });
  await page.getByRole('button', { name: 'Toggle owner open', exact: true }).dispatchEvent('click');

  await expect(input).toHaveAttribute('aria-expanded', 'false');
  await expect(input).toHaveValue('');
  await page.getByRole('button', { name: 'Toggle owner open', exact: true }).dispatchEvent('click');

  expect(await input.evaluate((node, old) => node === old, original)).toBe(true);
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute('aria-expanded', 'true');
  await expect(input).toHaveValue('');
  await expect(page.locator('#select-open-changes')).toHaveText('');
  await expect(page.locator('#select-open-events')).toHaveText('[]');
});

test('a suppressed multiple list keeps bind:open when Tab clears the query', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Open sample', exact: true })
    .selectOption('bound-suppressed');
  const input = page.getByRole('combobox', { name: 'Open choice', exact: true });
  const owner = page.locator('#select-open-owner');
  const requests = page.locator('#select-open-events');

  await input.fill('missing');
  await expect(owner).toHaveText('true');
  await expect(requests).toHaveText('[true]');
  await expect(input).toHaveValue('missing');
  await expect(input).toHaveAttribute('aria-expanded', 'false');

  await input.press('Tab');
  await expect(page.getByRole('button', { name: 'Reset open choice' })).toBeFocused();
  await expect(owner).toHaveText('true');
  await expect(requests).toHaveText('[true]');
  await expect(input).toHaveValue('');
  await expect(input).toHaveAttribute('aria-expanded', 'true');
  await expect(physicalSelectOption(page, { name: 'Alpha', exact: true })).toBeVisible();
});

test('bound multiple Select restores a hidden query until the editor blurs', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Open sample', exact: true })
    .selectOption('bound-multiple');
  const input = page.getByRole('combobox', { name: 'Open choice', exact: true });
  const owner = page.locator('#select-open-owner');
  await input.click();
  await input.fill('Al');

  await input.press('Escape');
  await expect(owner).toHaveText('false');
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();

  await input.press('ArrowDown');
  await expect(owner).toHaveText('true');
  await expect(input).toHaveValue('Al');
  await expect(physicalSelectOption(page, { name: 'Alpha', exact: true })).toBeVisible();
  await expect(physicalSelectOption(page, { name: 'Gamma', exact: true })).toHaveCount(0);

  await input.blur();
  await expect(owner).toHaveText('false');
  await input.click();
  await expect(input).toHaveValue('');
  await expect(physicalSelectOption(page, { name: 'Gamma', exact: true })).toBeVisible();
  await expect(page.locator('#select-open-events')).toHaveText('[true,false,true,false,true]');
  await expect(page.locator('#select-open-changes')).toHaveText('');
});

test('Select native reset closes bound multiple open without callbacks and clears FormData',
  async ({ page }) => {
    await page.getByRole('combobox', { name: 'Open sample', exact: true })
      .selectOption('bound-multiple');
    const input = page.getByRole('combobox', { name: 'Open choice', exact: true });
    await input.click();
    await physicalSelectOption(page, { name: 'Alpha', exact: true }).click();

    await expect(page.locator('#select-open-events')).toHaveText('[true]');
    await page.locator('form').evaluate((node: HTMLFormElement) => node.reset());

    await expect(input).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#select-open-owner')).toHaveText('false');
    await expect(page.locator('#select-open-events')).toHaveText('[true]');
    await expect(page.locator('#select-open-changes')).toHaveText('["a"]');
    expect(await page.locator('form').evaluate((node: HTMLFormElement) =>
      new FormData(node).getAll('choice'))).toEqual([]);
  });
