import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-card-tab-owner-reference.json'
  with { type: 'json' };
import topReference from '../../reference/ant-design-card-top-tab-owner-reference.json'
  with { type: 'json' };
import sizeReference from '../../reference/ant-design-card-tab-size-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { cardTabSizeCases } from '../fixtures/card-tab-size-cases';

test.use({ viewport: reference.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

test('Card keeps the nested owner choice until it changes or releases its key', async ({ page }) => {
  await page.goto('/card-tab-owner.html');
  const events = page.locator('#card-tab-events');
  const active = page.getByRole('tab', { selected: true });

  for (const frame of reference.react.frames) {
    const target = frame.target;
    if (target?.startsWith('#')) {
      await page.locator(target).dispatchEvent('click');
    }
    else if (target) {
      const tab = page.getByRole('tab', { name: target, exact: true });
      await tab.click();
      await expect(tab).toBeFocused();
    }

    await expect(active, frame.action).toHaveText(frame.selected);
    await expect(events, frame.action).toHaveText(JSON.stringify(frame.events));
  }
});

test('Card updates its top-level binding before notifying onTabChange', async ({ page }) => {
  await page.goto('/card-tab-owner.html?binding');
  const selected = page.getByRole('tab', { selected: true });
  await expect(selected).toHaveText('Alpha');

  await page.getByRole('tab', { name: 'Beta', exact: true }).click();

  await expect(selected).toHaveText('Beta');
  await expect(page.locator('#card-tab-events')).toHaveText(JSON.stringify([
    ['click', 'beta'], ['change', 'beta', 'beta']
  ]));
});

test('Card reads the tab default on remount after removing the nested owner', async ({ page }) => {
  await page.goto('/card-tab-owner.html');
  const tabs = page.getByRole('tab');
  const selected = page.getByRole('tab', { selected: true });
  const toggle = page.locator('#owner-toggle');
  await expect(selected).toHaveText('Alpha');

  await toggle.dispatchEvent('click');
  await expect(tabs).toHaveCount(0);
  await page.locator('#owner-release').dispatchEvent('click');
  await toggle.dispatchEvent('click');

  await expect(selected).toHaveText('Gamma');
  await expect(page.locator('#card-tab-events')).toHaveText('[]');
});

test('Card applies live tab size overrides while keeping the selected tab and focus', async ({ page }) => {
  await page.goto('/card-tab-owner.html?tab-size');
  const tabs = page.locator('.ant-card-head-tabs');
  const size = page.getByLabel('Card tab size', { exact: true });
  const beta = page.getByRole('tab', { name: 'Beta', exact: true });
  await beta.click();
  const originalTab = await beta.elementHandle();

  for (const { id } of cardTabSizeCases) {
    await size.evaluate((element, value) => {
      const select = element as HTMLSelectElement;
      select.value = value;
      const change = new Event('change', { bubbles: true });
      select.dispatchEvent(change);
    }, id);

    await expect.poll(() => tabs.evaluate(node => [...node.classList]
      .find(name => /^ant-tabs-(small|large)$/.test(name)) ?? null), id)
      .toBe(sizeReference.cases[id]);
    await expect(beta).toHaveAttribute('aria-selected', 'true');
    await expect(beta).toBeFocused();
    expect(await beta.evaluate((node, original) => node === original, originalTab)).toBe(true);
  }
});

const controls = new Map(Object.entries(topReference.controls));

/** Observes selection, Card content and the key supplied to its semantic callback. */
function snapshot(page: Page) {
  return page.evaluate(() => {
    const card = document.querySelector('#card-owner-root');
    const selected = card?.querySelector('[role="tab"][aria-selected="true"]');
    const ownerClass = card && [...card.classList].find(name => name.startsWith('owner-top-'));
    const report = document.querySelector('#card-tab-events');

    return {
      selected: selected?.textContent.trim() ?? null,
      top: ownerClass?.slice('owner-top-'.length) ?? null,
      body: Boolean(document.querySelector('#card-owner-body')),
      events: JSON.parse(report?.textContent ?? '[]')
    };
  });
}

for (const { scenario, initial, frames, errors } of topReference.profiles) {
  test('Card honors top-level tab ownership during ' + scenario.id, async ({ page }) => {
    expect(errors).toEqual([]);
    await page.goto('/card-tab-owner.html?profile=' + scenario.id);
    await expect.poll(() => snapshot(page)).toEqual(initial);

    const events: unknown[] = [...initial.events];
    const binding: unknown[][] = [];
    for (const { action, events: next, ...state } of frames) {
      const control = controls.get(action);
      if (control) {
        await page.locator(control).dispatchEvent('click');
      }
      else {
        await page.getByRole('tab', { name: action, exact: true }).click();
      }
      events.push(...next);

      await expect.poll(() => snapshot(page)).toEqual({ ...state, events });
      if (scenario.binding) {
        for (const entry of next) {
          if (entry[0] === 'change') {
            const key = entry[2];
            binding.push(['write', key], ['read', scenario.accept ? key : scenario.top]);
          }
        }
        await expect(page.locator('#card-tab-binding')).toHaveText(JSON.stringify(binding));
      }
    }
  });
}
