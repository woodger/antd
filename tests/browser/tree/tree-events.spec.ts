import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../../reference/ant-design-tree-events-reference.json' with { type: 'json' };

interface Frame {
  tabIndex: string | null;
  focused: boolean;
  active: string | null;
  selected: string[];
  events: unknown[][];
}

/** Reads selection and active identity from the tree, with events since the previous action. */
function frames(tree: Locator) {
  let handledEvents = 0;
  return async (expected: Frame) => {
    const { events, ...state } = await tree.evaluate(element => {
      const document = element.ownerDocument;
      const activeId = element.getAttribute('aria-activedescendant');
      const active = activeId ? document.getElementById(activeId) : null;
      const log = document.getElementById('tree-events-log')?.textContent ?? '[]';
      return {
        tabIndex: element.getAttribute('tabindex'),
        focused: element === document.activeElement,
        active: active?.querySelector('.ant-tree-title')?.textContent ?? null,
        selected: [...element.querySelectorAll('[aria-selected="true"] .ant-tree-title')]
          .map(node => node.textContent),
        events: JSON.parse(log) as unknown[][]
      };
    });
    expect({ ...state, events: events.slice(handledEvents) }).toEqual(expected);
    handledEvents = events.length;
  };
}

/** Positions a fresh tree at the requested state with focus on the outside button. */
async function sample(page: Page, value: string, kind = 'Tree') {
  await page.goto('/?fixture=tree-events');
  await page.getByRole('combobox', { name: 'Tree variant', exact: true }).selectOption(kind);
  await page.getByRole('combobox', { name: 'Tree event sample', exact: true }).selectOption(value);
  const outside = page.getByRole('button', { name: 'Outside', exact: true });
  await outside.focus();
  return { tree: page.getByRole('tree', { name: 'Subject', exact: true }), outside };
}

for (const kind of ['Tree', 'DirectoryTree'] as const) {
  test(kind + ' forwards selector callbacks in the pinned order', async ({ page }) => {
    const { tree, outside } = await sample(page, 'positive', kind);
    const source = reference.cases[kind];
    const check = frames(tree);
    await check(source.initial);

    await page.getByRole('checkbox', { name: 'Disable all components', exact: true })
      .press('Shift+Tab');
    await check(source.tab);
    await tree.press('ArrowDown');
    await check(source.arrow);
    await tree.press('Enter');
    await check(source.enter);

    await outside.focus();
    // Native keyboard navigation resumes from its active row after an outside action.
    const blurEvents = source.blur.events.filter(([name, key]) => name !== 'active' || key !== null);
    await check({ ...source.blur, active: source.enter.active, events: blurEvents });

    const beta = tree.getByRole('button', { name: 'Beta', exact: true });
    await beta.click();
    await check({ ...source.pointer, active: source.enter.active });
    await beta.click({ button: 'right' });
    await check({ ...source.context, active: source.enter.active });
  });
}

for (const variant of ['negative', 'unfocusable', 'disabled', 'canceled'] as const) {
  test('Tree matches selector events and tab order for ' + variant, async ({ page }) => {
    const { tree, outside } = await sample(page, variant);
    const check = frames(tree);
    if (variant === 'negative') {
      await check(reference.cases.negative);
      await tree.focus();
      await check(reference.cases.negativeFocus);
      return;
    }
    if (variant === 'canceled') {
      await tree.getByRole('button', { name: 'Beta', exact: true }).click();
      await expect(outside).toBeFocused();
    }
    if (variant === 'disabled') {
      await tree.dispatchEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
      await tree.dispatchEvent('mousedown', { button: 0, bubbles: true, cancelable: true });
    }
    await check(reference.cases[variant]);
  });
}

test('Tree retains native attribute precedence and native event receivers', async ({ page }) => {
  const { tree } = await sample(page, 'positive');
  const element = await tree.elementHandle();
  await expect(tree).toHaveAttribute('tabindex', '4');

  await page.getByLabel('Use native tab index', { exact: true }).check();
  await page.getByLabel('Report native selector events', { exact: true }).check();

  await expect(tree).toHaveAttribute('tabindex', '-2');
  expect(await tree.evaluate((node, original) => node === original, element)).toBe(true);

  await tree.focus();
  await tree.press('ArrowDown');
  await tree.getByRole('button', { name: 'Beta', exact: true }).click({ button: 'right' });

  await expect(page.locator('#tree-events-log')).toHaveText(JSON.stringify([
    ['active', 'alpha'], ['focus', 'tree', false, null],
    ['active', 'beta'], ['native-key', 'tree', true, 'ArrowDown'], ['key', 'tree', true, 'ArrowDown'],
    ['down', 'tree', false, 2], ['native-down', true, true, 2], ['right', 'beta', true],
    ['native-context', true, true], ['context', 'tree', true, 2]
  ]));
});
