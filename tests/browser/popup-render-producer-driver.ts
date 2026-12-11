import type { Locator, Page } from '@playwright/test';

export const popupProducerProfiles = ['dropdown', 'menu', 'tabs'] as const;
export type PopupProducerProfile = typeof popupProducerProfiles[number];
export const popupProducerViewport = { width: 950, height: 720 };
export const popupProducerTabs = Array.from({ length: 7 }, (_, index) => ({
  key: String(index + 1), label: `Tab ${index + 1}`
}));
export const popupProducerPanelClass = 'computed-popup-panel';
export const popupProducerNestedClass = 'computed-popup-nested';

/** Reads authored content and commands with the same selectors in both implementations. */
async function frame(page: Page, panel?: Locator, nested?: Locator) {
  const content = panel ? await panel.evaluate(node => {
    const meta = node.querySelector('[data-popup-meta]')?.textContent ?? null;
    return {
      meta,
      text: meta === null ? node.textContent?.trim() ?? null : null,
      commands: Array.from(node.querySelectorAll('[role="menuitem"], [role="option"]'),
        command => command.textContent?.trim()),
      draft: node.querySelector('input')?.value ?? null
    };
  }) : null;
  const nestedContent = nested ? await nested.evaluate(node => {
    const { width, height } = node.getBoundingClientRect();
    return {
      text: node.textContent?.trim(),
      visible: width > 0 && height > 0 && getComputedStyle(node).visibility === 'visible'
    };
  }) : null;
  const events = await page.locator('[data-popup-events]').textContent();
  return { content, nested: nestedContent, events: JSON.parse(events ?? '[]') as unknown[] };
}

/** Records menu selection, retained content, and an empty or scalar replacement. */
async function dropdownFrames(page: Page) {
  const trigger = page.getByRole('button', { name: 'Open dropdown' });
  const popup = page.locator(`.${popupProducerPanelClass}`);
  const frames = [await frame(page)];

  await trigger.click();
  await popup.getByRole('textbox', { name: 'Popup draft' }).fill('Retained draft');
  frames.push(await frame(page, popup));

  await popup.getByText('Run command', { exact: true }).click();
  await popup.waitFor({ state: 'hidden' });
  frames.push(await frame(page));

  await trigger.click();
  await popup.getByRole('textbox', { name: 'Popup draft' }).waitFor();
  frames.push(await frame(page, popup));

  for (const name of ['Show zero', 'Show empty', 'Remove menu']) {
    await page.getByRole('button', { name, exact: true }).dispatchEvent('click');
    await popup.waitFor({ state: name === 'Show empty' ? 'attached' : 'visible' });
    frames.push(await frame(page, popup));
  }

  return frames;
}

/** Checks the top-level renderer and a nested branch with its own replacement. */
async function menuFrames(page: Page) {
  const popup = page.locator(`.${popupProducerPanelClass}`);
  const nested = page.locator(`.${popupProducerNestedClass}`);
  await page.locator('#popup-producer-fixture').getByText('Branch', { exact: true }).click();
  await popup.waitFor();
  const frames = [await frame(page, popup)];

  await popup.getByText('Nested', { exact: true }).click();
  await nested.waitFor({ state: 'attached' });
  frames.push(await frame(page, popup, nested));

  await popup.getByText('Branch action', { exact: true }).click();
  await popup.waitFor({ state: 'hidden' });
  frames.push(await frame(page));

  return frames;
}

/** Uses the provided close action, reopens the same panel, and selects an original tab. */
async function tabsFrames(page: Page) {
  const popup = page.locator('.ant-tabs-dropdown');
  const button = page.locator('.ant-tabs-nav-more');
  await button.click();
  await popup.getByRole('textbox', { name: 'Popup draft' }).fill('Retained draft');
  const frames = [await frame(page, popup)];

  await popup.getByRole('button', { name: 'Close tabs list' }).click();
  await popup.waitFor({ state: 'hidden' });
  frames.push(await frame(page));

  await button.click();
  await popup.getByRole('textbox', { name: 'Popup draft' }).waitFor();
  frames.push(await frame(page, popup));

  await popup.getByText('Tab 7', { exact: true }).click();
  await popup.waitFor({ state: 'hidden' });
  frames.push(await frame(page));

  return frames;
}

/** Exercises one popup at a time so ownership and dismissal are observable. */
export function observePopupProducer(page: Page, profile: PopupProducerProfile) {
  switch (profile) {
    case 'dropdown': return dropdownFrames(page);
    case 'menu': return menuFrames(page);
    case 'tabs': return tabsFrames(page);
  }
}
