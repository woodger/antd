import reference from '../../reference/ant-design-breadcrumb-menu-reference.json' with {
  type: 'json'
};
import triggers from '../../reference/ant-design-breadcrumb-trigger-reference.json' with {
  type: 'json'
};
import { expect, test } from '../test';

test('Breadcrumb delegates nested menu selection, decorations and links to Dropdown', async ({
  page
}) => {
  await page.goto('/?fixture=breadcrumb-menu');

  await page.getByRole('link', { name: 'Parent', exact: true }).click();

  const menu = page.getByRole('menu', { name: 'Sibling pages', exact: true });
  const direct = menu.locator('[data-command=direct]');
  const expected = reference.initial;
  await expect(menu).toBeVisible();
  await expect(direct.locator('.ant-dropdown-menu-item-label')).toHaveText(expected.label);
  await expect(direct).toHaveAttribute('href', expected.href);
  await expect(direct.locator('[data-sibling-extra]')).toHaveText(expected.extra);
  await expect.poll(() => direct.locator('[data-sibling-icon]').isVisible()).toBe(expected.icon);
  expect(await direct.evaluate(item => item.classList.contains('direct-command')))
    .toBe(expected.customClass);
  const selected = /\bant-dropdown-menu-item-selected\b/;
  expect(await direct.evaluate(item => item.classList.contains('ant-dropdown-menu-item-selected')))
    .toBe(expected.selected);
  expect(await menu.getByText('Pages', { exact: true }).isVisible()).toBe(reference.shape.group);
  await expect(menu.getByRole('separator')).toHaveCount(reference.shape.separator);
  expect(await menu.getByRole('menuitem', { name: 'Locked' }).isDisabled())
    .toBe(reference.shape.locked);

  await direct.click();

  await expect(direct).not.toHaveClass(selected);
  expect(await menu.isVisible()).toBe(reference.retainedAfterDeselect);

  await menu.locator('.ant-dropdown-menu-submenu-title').filter({ hasText: 'More' }).click();
  const child = page.locator('[data-command=child]').filter({ visible: true });
  await child.click();

  await expect(child).toHaveClass(selected);
  expect(await menu.isVisible()).toBe(reference.retainedAfterSelect);
  await expect(page.getByLabel('Breadcrumb menu events')).toHaveText(
    JSON.stringify(reference.events)
  );
});

for (const [profile, frames] of Object.entries(triggers.cases)) {
  test(`Breadcrumb separates arrow clicks from the title for ${profile}`, async ({ page }) => {
    await page.goto(`/?fixture=breadcrumb-menu&trigger=${profile}`);

    const title = page.locator('[data-trail-title="parent"]');
    const arrow = page.locator(profile === 'custom' ? '[data-trail-arrow]' : '.breadcrumb-arrow');
    const trigger = page.locator('.ant-breadcrumb-overlay-link');
    const menu = page.getByRole('menu', { name: 'Sibling pages', exact: true });
    const events = page.getByLabel('Breadcrumb menu events');
    const targets = [arrow, arrow, title];
    await expect(title).toHaveAttribute('aria-haspopup', 'menu');
    await expect.poll(() => arrow.evaluate(icon => {
      const bounds = icon.getBoundingClientRect();
      const trigger = icon.closest('[data-ant-dropdown-trigger]')?.getBoundingClientRect();
      return Boolean(trigger && bounds.top >= trigger.top && bounds.bottom <= trigger.bottom);
    })).toBe(true);

    for (const [index, frame] of frames.entries()) {
      await targets[index].click();

      await expect(menu).toBeVisible({ visible: frame.open });
      await expect(events).toHaveText(JSON.stringify(frame.events));
      const url = new URL(page.url());
      expect(url.hash).toBe(frame.hash);
      if (frame.centered !== null) {
        await expect.poll(async () => {
          const group = await trigger.boundingBox();
          const panel = await menu.boundingBox();
          return group !== null && panel !== null
            && Math.abs(panel.x + panel.width / 2 - group.x - group.width / 2) < 1;
        }).toBe(frame.centered);
      }
    }

    const command = menu.locator('[data-command=direct]');
    await command.focus();
    await command.press('Escape');

    await expect(title).toBeFocused();
    await expect(title).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toBeHidden();
  });
}

test('Breadcrumb can open its menu when the title cancels navigation', async ({ page }) => {
  await page.goto('/?fixture=breadcrumb-menu&trigger=cancel');

  const title = page.locator('[data-trail-title="parent"]');
  const menu = page.getByRole('menu', { name: 'Sibling pages', exact: true });
  const events = page.getByLabel('Breadcrumb menu events');
  const start = page.url();
  await title.click();

  await expect(menu).toBeHidden();
  await expect(events).toHaveText('["title"]');
  await expect(page).toHaveURL(start);

  await page.locator('.breadcrumb-arrow').click();

  await expect(menu).toBeVisible();
  await expect(events).toHaveText('["title","open:true:trigger"]');
  await expect(page).toHaveURL(start);
});
