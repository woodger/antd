import type { Page } from '@playwright/test';

export const iconPrefixProfiles = [
  { id: 'default-component-prefix', componentPrefix: undefined },
  { id: 'custom-component-prefix', componentPrefix: 'suite' }
] as const;

export const selectionIconOptions = [
  { value: 'alpha', label: 'Alpha' }, { value: 'beta', label: 'Beta' }
];

export const selectionIconHierarchy = [{
  value: 'alpha', label: 'Alpha', title: 'Alpha',
  children: [{ value: 'leaf', label: 'Leaf', title: 'Leaf' }]
}];

/** Records the class and computed style of an icon without measuring its animated transform. */
export function readSelectionIcons(page: Page) {
  return page.evaluate(() => {
    const sections = [...document.querySelectorAll<HTMLElement>('[data-selection-icon-field]')];
    return Object.fromEntries(sections.map(section => [section.id,
      [...section.querySelectorAll('svg')].map(svg => {
        const icon = svg.closest('[data-ant-icon-name], [role="img"]') ?? svg;
        const style = getComputedStyle(icon);
        return {
          name: svg.dataset.icon ?? icon.getAttribute('data-ant-icon-name'),
          element: icon.tagName.toLowerCase(),
          classes: [...icon.classList].sort(),
          display: style.display,
          verticalAlign: style.verticalAlign,
          animation: style.animationName,
          duration: style.animationDuration
        };
      })]));
  });
}

/** Opens a real popup and then changes the icon prefix while its input keeps focus. */
export async function observeSelectionIcons(page: Page, componentPrefix = 'ant') {
  const input = page.locator('#select input');
  const option = page.locator('#selection-icon-portal')
    .locator(`[class~="${componentPrefix}-select-item-option"]`).filter({ hasText: /^Alpha$/ });
  await input.waitFor();
  const initial = await readSelectionIcons(page);

  await input.press('ArrowDown');
  const originalOption = await option.elementHandle();
  await option.waitFor();
  const opened = await readSelectionIcons(page);

  await page.locator('#selection-icon-rename').dispatchEvent('click');
  await option.waitFor();
  const updated = await readSelectionIcons(page);

  return { initial, opened, updated,
    focusKept: await input.evaluate(element => element === document.activeElement),
    optionKept: await option.evaluate((element, previous) => element === previous, originalOption) };
}
