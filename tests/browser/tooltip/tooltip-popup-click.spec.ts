import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-tooltip-popup-click.json' with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

/** Reads the callback trace without consulting private component state. */
function readEvents(page: Page) {
  return page.locator('#probe-events').evaluate(node => JSON.parse(node.textContent ?? '[]'));
}

for (const { profile, observed } of reference.cases) {
  test(`popup click follows the source surface for ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256,
      repeat: 2
    });
    await page.goto(`/select-components-hydration.html?tooltip-popup-click=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: '/tooltip-popup-click.client.ts' });

    const activeRange = profile.slider === 'active-range';
    const value = activeRange ? 75 : profile.slider ? 25 : 'text';
    const action = page.getByRole('button', {
      name: `normal ${value}`, exact: true, includeHidden: true
    });

    /** Gives each active-range click its own focus session and lets mouseup settle. */
    async function click(name: string, target = value) {
      const button = page.getByRole('button', { name: `${name} ${target}`, exact: true });
      const handle = activeRange ? page.getByRole('slider').last() : undefined;
      await handle?.focus();
      await button.click();
      if (handle) {
        await page.mouse.move(12, viewport.height - 12);
        await handle.blur();
        await expect(button).toBeHidden();
        await page.evaluate(() => new Promise(resolve => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)));
        }));
      }
    }

    if (profile.kind === 'tooltip' || profile.kind === 'popover') {
      await page.getByRole('button', { name: 'Delegated trigger', exact: true }).click();
      expect(await readEvents(page)).toEqual([]);
    }
    await click('normal');
    await click('prevent');
    await click('stop');
    if (profile.id === 'tooltip') {
      await action.press('Enter');
    }
    if (profile.slider === 'pinned-range') {
      await click('normal', 75);
    }
    const popup = await action.evaluateHandle(node => node.closest('.delegation-probe-popup'));

    await page.getByRole('button', { name: 'Replace popup listener' }).dispatchEvent('click');
    await click('normal');

    const events = [...observed.events];
    if (observed.sharedSurface) {
      // A Svelte-owned Snippet keeps its live content handler on the shared panel.
      expect(events.at(-1)).toEqual(['content', 'first', 'normal', value, false]);
      events[events.length - 1] = ['content', 'updated', 'normal', value, false];
    }
    await expect.poll(() => readEvents(page)).toEqual(events);
    expect(await action.evaluate((node, before) => {
      const surface = node.closest('.delegation-probe-popup');
      return {
        retained: surface === before,
        customizedContainer: Boolean(surface?.closest('#probe-portal')),
        sharedSurface: Boolean(surface?.matches('[class*="-unique-controlled"]'))
      };
    }, popup)).toEqual({
      retained: true,
      customizedContainer: observed.customizedContainer,
      sharedSurface: observed.sharedSurface
    });
  });
}
