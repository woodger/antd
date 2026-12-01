import type { Locator, Page } from '@playwright/test';
import reference from '../../reference/ant-design-transfer-compound-reference.json' with {
  type: 'json'
};
import { expect, test } from '../test';

async function readEvents(page: Page): Promise<string[]> {
  const output = page.getByLabel('Compound events');
  const text = await output.innerText();

  return JSON.parse(text);
}

async function readList(section: Locator) {
  return section.evaluate(element => {
    const query = element.querySelector<HTMLInputElement>('input[type=text]');
    const count = element.querySelector('.ant-transfer-list-header-selected');
    const title = element.querySelector('.ant-transfer-list-header-title');
    const listItems = element.querySelectorAll<HTMLLIElement>('.ant-transfer-list-content-item');
    const rows = [...listItems].map(row => {
      const checkbox = row.querySelector<HTMLInputElement>('input[type=checkbox]');
      if (!checkbox) {
        throw new Error('Transfer row has no checkbox');
      }

      return { text: row.title, checked: checkbox.checked, disabled: checkbox.disabled };
    });

    return {
      query: query?.value,
      rows,
      count: count?.textContent,
      title: title?.textContent,
      width: element.style.width
    };
  });
}

async function readOperation(operation: Locator) {
  return operation.evaluate(element => {
    const buttons = [...element.querySelectorAll('button')];
    const path = buttons[1]?.querySelector('.ant-btn-icon path');
    let leftActionIcon = null;
    if (path instanceof SVGPathElement) {
      const start = path.getPointAtLength(0);
      const tip = path.getPointAtLength(path.getTotalLength() / 2);
      leftActionIcon = start.x > tip.x ? 'left' : 'right';
    }

    return {
      disabled: buttons.map(button => button.disabled),
      labels: buttons.map(button => button.textContent.trim()),
      leftActionIcon,
      extraText: element.querySelector('[data-extra]')?.textContent,
      marginTop: element.style.marginTop
    };
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?fixture=transfer-compound');

  await expect(page.locator('#transfer-compound-fixture')).toBeVisible();
});

test('Transfer.Search keeps the controlled query, handles clearing and restores focus', async ({
  page
}) => {
  const field = page.getByPlaceholder(reference.ssr.search.placeholder, { exact: true });
  const form = page.locator('#transfer-compound-fixture');
  const clear = page.locator('#transfer-compound-search .ant-input-clear-icon');
  const accept = form.getByRole('button', { name: 'Accept edits', exact: true });
  const expected = reference.browser.search;

  await expect(field).toHaveValue(reference.ssr.search.value);
  await expect(form.locator('.standalone-search')).toBeVisible();
  await field.fill('Edited');
  await form.evaluate(element => {
    if (element instanceof HTMLFormElement) element.reset();
  });

  await expect(field).toHaveValue(expected.afterReset);
  await accept.click();
  await field.fill('Rejected');
  await expect(field).toHaveValue(expected.afterRejectedEdit);
  await clear.click();
  await expect(field).toHaveValue(expected.afterRejectedClear);

  await accept.click();
  await clear.click();

  await expect(field).toHaveValue(expected.valueAfterClear);
  expect(await field.evaluate(input => input === document.activeElement))
    .toBe(expected.clearRestoresFocus);

  await form.getByRole('button', { name: 'Release value', exact: true }).click();
  await field.fill('Local edit');

  await expect(field).toHaveValue(expected.afterRelease);
  expect(await readEvents(page)).toEqual(expected.events);
});

test('Transfer.List filters rows and selects only enabled records', async ({ page }) => {
  const section = page.locator('.standalone-list');
  const expected = reference.browser.list;

  expect(await readList(section)).toEqual(reference.ssr.list);

  await section.getByRole('checkbox', { name: 'Alpha', exact: true }).press('Space');
  await section.getByPlaceholder('Find record').fill('Be');

  expect(await readList(section)).toEqual(expected.filtered);

  await section.getByText('Beta', { exact: true }).click();
  await section.locator('.ant-input-clear-icon').click();

  expect(await readList(section)).toEqual(expected.cleared);

  await section.getByRole('checkbox', { name: 'Select all records', exact: true }).click();

  expect(await readList(section)).toEqual(expected.selectedAll);
  expect(await readEvents(page)).toEqual(expected.events);
});

test('Transfer.Operation preserves action order, RTL and disabled states', async ({ page }) => {
  const form = page.locator('#transfer-compound-fixture');
  const operation = form.locator('.standalone-operation');
  const controls = (name: string) => form.getByRole('button', { name, exact: true });
  const expected = reference.browser.operation;

  expect(await readOperation(operation)).toEqual(reference.ssr.operation);

  await controls('Forward').click();
  await controls('Enable left').click();
  await controls('Back').click();

  expect(await readEvents(page)).toEqual(expected.events);

  await controls('RTL').click();

  expect((await readOperation(operation)).leftActionIcon).toBe(expected.rtlIcon);

  await controls('Disabled').click();

  expect((await readOperation(operation)).disabled).toEqual(expected.disabled);
  expect(await page.getByPlaceholder('Find text').isDisabled()).toBe(expected.searchDisabled);

  await controls('Disabled').click();
  await controls('Block custom').click();

  expect((await readOperation(operation)).disabled).toEqual(expected.customDisabled);

  await controls('One way').click();

  expect(await readOperation(operation)).toEqual(expected.oneWay);
  expect(await operation.getByText('Back', { exact: false }).isVisible())
    .toBe(expected.oneWayKeepsSecondAction);
  expect(await readEvents(page)).toEqual(expected.events);
});
