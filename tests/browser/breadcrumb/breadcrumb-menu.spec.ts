import reference from '../../reference/ant-design-breadcrumb-menu-reference.json' with {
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
