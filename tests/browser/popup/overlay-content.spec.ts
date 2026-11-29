import type { ElementHandle, Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-overlay-content-reference.json'
  with { type: 'json' };
import type { OverlayContentProfile } from '../fixtures/overlay-content.types';

/** Selects the solo or shared surface that owns the current sections. */
function panel(page: Page, sample: OverlayContentProfile) {
  if (sample.unique) {
    return page.locator('[data-ant-tooltip-unique].ant-popover');
  }
  return page.locator(sample.family === 'tooltip' ? '[data-ant-tooltip]' : '[data-ant-popover]');
}

/** Reads the actual section markup and the draft without depending on renderer comments. */
async function snapshot(page: Page, sample: OverlayContentProfile, editor?: ElementHandle) {
  return panel(page, sample).evaluate((popup, { family, unique, before }) => {
    const heading = family === 'tooltip' ? '.ant-tooltip-container'
      : family === 'popconfirm' ? '.ant-popconfirm-title' : '.ant-popover-title';
    const content = family === 'popconfirm' ? '.ant-popconfirm-description' : '.ant-popover-content';

    function read(selector: string) {
      const section = popup.querySelector(selector);
      if (!section) {
        return null;
      }
      return {
        text: section.textContent,
        marks: [...section.querySelectorAll('[data-content-mark]')].map(node => [
          node.localName, node.getAttribute('data-content-mark'), node.textContent
        ])
      };
    }

    const field = popup.querySelector<HTMLInputElement>('[aria-label="Overlay draft"]');
    return {
      visible: popup.matches(':popover-open') && popup.getClientRects().length > 0,
      title: read(heading),
      content: family === 'tooltip' ? null : read(content),
      draft: field?.value ?? null,
      sameEditor: before && field ? before === field : null,
      ...(unique ? { shared: popup.hasAttribute('data-ant-tooltip-unique') } : {})
    };
  }, { family: sample.family, unique: sample.unique, before: editor });
}

/** Uses the owner controls without moving focus out of the panel. */
async function invoke(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true })
    .evaluate((button: HTMLButtonElement) => button.click());
}

/** Mounts a single reference profile from the public package. */
async function openProfile(page: Page, sample: string, destroyOnHidden = false) {
  const search = new URLSearchParams({ fixture: 'overlay-content', sample });
  if (destroyOnHidden) search.set('destroy', 'true');
  await page.goto(`/?${search}`);
}

for (const entry of reference.cases) {
  if (entry.mutate) {
    continue;
  }
  const sample = entry as OverlayContentProfile;
  test(`structured content follows the pinned ${entry.name} profile`, async ({ page }) => {
    await openProfile(page, entry.name);
    const draft = page.getByLabel('Overlay draft', { exact: true });
    let original: ElementHandle | undefined;

    for (const { frame, ...expected } of entry.frames) {
      if (frame === 'draft') {
        await draft.fill('Owner draft');
        original = await draft.elementHandle();
      }
      else if (frame === 'close' || frame === 'reopen' || frame === 'open') {
        await invoke(page, 'Toggle content panel');
      }
      else if (frame === 'edit-hidden' || frame === 'edit-after-close') {
        await invoke(page, 'Update content array');
      }

      await expect.poll(() => snapshot(page, sample, original)).toEqual(expected);
    }

    const popup = panel(page, sample);
    if (sample.variant === 'mixed') {
      await expect(popup).toHaveAccessibleName('Review 0 [Nested]');
      if (sample.family === 'popconfirm') {
        await expect(popup).toHaveAccessibleDescription('Summary step 2 finish');
        await expect(popup.getByRole('button', { name: 'Подтвердить', exact: true })).toBeVisible();
      }
    }
    else if (sample.variant === 'body-only') {
      await expect(popup).toHaveAccessibleName('Body only');
    }
  });
}

test('reactive array edits preserve focused draft and the closed Popover snapshot', async ({ page }) => {
  await openProfile(page, 'popover-mutation');
  const popup = page.locator('[data-ant-popover]');
  const heading = popup.locator('.ant-popover-title');
  const draft = page.getByLabel('Overlay draft', { exact: true });
  await draft.fill('Retained draft');
  await draft.evaluate((field: HTMLInputElement) => field.setSelectionRange(2, 7));
  const original = await draft.elementHandle();

  await invoke(page, 'Update content array');

  await expect(heading).toHaveText('Title 3 Nested');
  await expect(draft).toBeFocused();
  expect(await draft.evaluate((field: HTMLInputElement) =>
    [field.selectionStart, field.selectionEnd])).toEqual([2, 7]);

  await invoke(page, 'Toggle content panel');
  await expect(popup).toBeHidden();
  await invoke(page, 'Update content array');
  await invoke(page, 'Update Snippet capture');

  await expect(heading).toHaveText('Title 3 Nested live');
  await invoke(page, 'Toggle content panel');
  await expect(popup).toBeVisible();
  await expect(heading).toHaveText('Title 5 Nested live');
  await expect(draft).toHaveValue('Retained draft');
  expect(await draft.evaluate((node, before) => node === before, original)).toBe(true);
});

for (const family of ['popover', 'popconfirm', 'avatar-group']) {
  test(`${family} remounts the nested array with current values after destruction`, async ({ page }) => {
    await openProfile(page, `${family}-retained`, true);
    const draft = page.getByLabel('Overlay draft', { exact: true });
    await draft.fill('Removed draft');
    const original = await draft.elementHandle();

    await draft.press('Escape');

    await expect(draft).toHaveCount(0);
    const trigger = family === 'avatar-group' ? '.ant-avatar-group-more' : '[data-content-trigger]';
    await expect(page.locator(trigger)).toBeFocused();
    await invoke(page, 'Update content array');
    await invoke(page, 'Toggle content panel');

    const popup = page.locator('[data-ant-popover]:popover-open');
    await expect(popup).toBeVisible();
    await expect(popup).toHaveAccessibleName('Title 3 Nested');
    await expect(draft).toHaveValue('Initial draft');
    expect(await draft.evaluate((node, before) => node === before, original)).toBe(false);
  });
}
