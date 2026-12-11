import type { Page } from '@playwright/test';

export const tabsBarProducerViewport = { width: 950, height: 760 };
export const tabsBarProducerItems = Array.from({ length: 6 }, (_, index) => ({
  key: String(index + 1), label: `Tab ${index + 1}`
}));

/** Reads the effective navigation props, active panel, and owner event order. */
async function frame(page: Page, open = false) {
  const state = await page.locator('#tabs-bar-producer-fixture').evaluate(root => {
    const tabs = root.querySelector('#producer-tabs');
    const nav = tabs?.querySelector('.computed-default-bar');
    const panel = tabs?.querySelector('[role="tabpanel"][aria-hidden="false"]');
    const current = nav?.querySelector('[role="tab"][aria-selected="true"]');
    const directText = Array.from(tabs?.childNodes ?? [])
      .filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent).join('');
    return {
      headerText: directText.trim(),
      meta: tabs?.querySelector('[data-bar-props]')?.textContent ?? null,
      nav: nav ? {
        selected: current?.textContent?.trim() ?? null,
        nodes: Array.from(nav.querySelectorAll('[data-produced-tab]'),
          node => node.getAttribute('data-produced-tab')),
        padding: getComputedStyle(nav).paddingTop,
        background: getComputedStyle(nav).backgroundColor,
        draft: tabs?.querySelector<HTMLInputElement>('[aria-label="Header draft"]')?.value ?? null
      } : null,
      panel: panel?.querySelector('input')?.getAttribute('aria-label') ?? null,
      draft: panel?.querySelector('input')?.value ?? null,
      events: JSON.parse(root.querySelector('[data-bar-events]')?.textContent ?? '[]') as unknown[]
    };
  });
  const more = open ? await page.locator('.ant-tabs-dropdown [role="option"]')
    .allTextContents() : null;

  return { ...state, more: more?.map(text => text.trim()) ?? null };
}

/** Changes the produced bar while exercising the original More list and the active panel. */
export async function observeTabsBarProducer(page: Page) {
  const root = page.locator('#tabs-bar-producer-fixture');
  const nav = root.locator('.computed-default-bar');
  const popup = page.locator('.ant-tabs-dropdown');
  await root.getByRole('textbox', { name: 'Header draft' }).fill('Retained header draft');
  const frames = [await frame(page)];

  await root.getByRole('button', { name: 'Update bar', exact: true }).dispatchEvent('click');
  frames.push(await frame(page));

  await nav.locator('.ant-tabs-nav-more').click();
  await popup.waitFor();
  frames.push(await frame(page, true));

  await popup.getByText('Tab 6', { exact: true }).click();
  await popup.waitFor({ state: 'hidden' });
  await root.getByRole('textbox', { name: 'Panel six draft' }).fill('Retained panel draft');
  frames.push(await frame(page));

  for (const name of ['Replace with zero', 'Replace with empty', 'Restore bar']) {
    await root.getByRole('button', { name, exact: true }).dispatchEvent('click');
    frames.push(await frame(page));
  }

  return frames;
}
