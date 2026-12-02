import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-picker-header-locale-reference.json'
  with { type: 'json' };

const surface = '[data-picker-popup]:not([hidden]):not([inert])';
const headers = surface + ' .ant-picker-header-view';
const fields = '#picker-header-fixture .ant-picker-input input';
const clock = new Date(source.reference.clock);
test.use({ viewport: source.reference.viewport, timezoneId: 'UTC', locale: 'en-US' });

/** Compares heading text, semantic classes, button order and names, and value publications. */
function snapshot(page: Page) {
  return page.evaluate(({ headers, fields }) => ({
    headers: [...document.querySelectorAll(headers)].map(node => ({
      text: node.textContent?.trim(),
      buttons: [...node.querySelectorAll('button')].map(button => ({
        className: [...button.classList].filter(name => name.startsWith('ant-picker-')).join(' '),
        name: button.getAttribute('aria-label'),
        text: button.textContent.trim()
      }))
    })),
    fields: [...document.querySelectorAll<HTMLInputElement>(fields)].map(input => input.value),
    changes: JSON.parse(document.querySelector('#picker-header-changes')?.textContent ?? '[]')
  }), { headers, fields });
}

for (const { profile, frames, errors } of source.cases) {
  test('Calendar header follows Ant Design for ' + profile.id, async ({ page }) => {
    await page.clock.setFixedTime(clock);
    const query = new URLSearchParams({
      fixture: 'picker-header-locale', profile: JSON.stringify(profile)
    });
    await page.goto('/?' + query);
    await expect(page.locator(headers).first()).toBeVisible();
    expect(errors).toEqual([]);

    const editor = page.locator(fields).first();
    const popup = page.locator(surface);
    const buttons = page.locator(headers + ' button');
    const originalEditor = await editor.elementHandle();
    const originalSurface = await popup.elementHandle();
    const originalButtons = await buttons.elementHandles();
    let editing = false;

    for (const frame of frames) {
      if (frame.action === 'update') {
        if (!editing) {
          await editor.focus();
          await editor.evaluate(input => (input as HTMLInputElement)
            .setSelectionRange(1, 4, 'backward'));
          editing = true;
        }
        await page.getByRole('button', { name: 'Change header locale' }).dispatchEvent('click');
      }
      else if (frame.action !== 'open') {
        await page.locator(`${headers} .ant-picker-${frame.action}-btn`).click();
      }

      await expect.poll(() => snapshot(page)).toEqual(frame.state);
      if ('identity' in frame && frame.identity) {
        const identity = {
          editor: await editor.evaluate((node, before) => node === before, originalEditor),
          surface: await popup.evaluate((node, before) => node === before, originalSurface),
          buttons: await buttons.evaluateAll((nodes, before) => before.length === nodes.length
            && before.every(previous => nodes.some(node => node === previous)), originalButtons),
          focus: await editor.evaluate(node => document.activeElement === node),
          selection: await editor.evaluate((node: HTMLInputElement) => [
            node.selectionStart, node.selectionEnd, node.selectionDirection
          ])
        };
        expect(identity).toEqual(frame.identity);
      }
    }
  });
}
